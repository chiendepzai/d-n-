// File: src/controllers/adminController.js
const db = require("../models");
const { Op } = require("sequelize");
const sequelize = db.sequelize;

exports.getDashboardStats = async (req, res) => {
  try {
    // === HELPER FUNCTIONS ===
    const getStartOfDay = (daysAgo = 0) => {
      const date = new Date();
      date.setDate(date.getDate() - daysAgo);
      date.setHours(0, 0, 0, 0);
      return date;
    };

    const today = getStartOfDay(0);
    const yesterday = getStartOfDay(1);
    const last7Days = getStartOfDay(7);
    const last30Days = getStartOfDay(30);

    // === 1. TOP METRICS (Có so sánh % thay đổi) ===

    // Doanh thu hôm nay vs hôm qua
    const [revenueToday, revenueYesterday] = await Promise.all([
      db.Order.sum("total_amount", {
        where: {
          created_at: { [Op.gte]: today },
          status: { [Op.notIn]: ["cancelled"] },
        },
      }),
      db.Order.sum("total_amount", {
        where: {
          created_at: { [Op.between]: [yesterday, today] },
          status: { [Op.notIn]: ["cancelled"] },
        },
      }),
    ]);

    const revenueChange = revenueYesterday
      ? (
          (((revenueToday || 0) - revenueYesterday) / revenueYesterday) *
          100
        ).toFixed(1)
      : 0;

    // Tổng đơn hàng (tất cả thời gian)
    const totalOrders = await db.Order.count();

    // Đơn chờ xử lý (cần action ngay)
    const pendingOrders = await db.Order.count({
      where: { status: "pending" },
    });

    // Khách hàng mới hôm nay vs hôm qua
    const [newCustomersToday, newCustomersYesterday] = await Promise.all([
      db.User.count({
        where: { createdAt: { [Op.gte]: today }, role: "user" },
      }),
      db.User.count({
        where: {
          createdAt: { [Op.between]: [yesterday, today] },
          role: "user",
        },
      }),
    ]);

    const customersChange = newCustomersYesterday
      ? (
          ((newCustomersToday - newCustomersYesterday) /
            newCustomersYesterday) *
          100
        ).toFixed(1)
      : 0;

    // Tỷ lệ chuyển đổi (Conversion Rate) - Đơn giao thành công / Tổng đơn
    const deliveredOrders = await db.Order.count({
      where: { status: "delivered" },
    });
    const conversionRate =
      totalOrders > 0 ? ((deliveredOrders / totalOrders) * 100).toFixed(1) : 0;

    // === 2. BIỂU ĐỒ DOANH THU (30 ngày, nhóm theo ngày) ===
    const revenueChart = await sequelize.query(
      `SELECT 
        DATE(created_at) as date, 
        SUM(total_amount) as revenue,
        COUNT(*) as orders
       FROM orders 
       WHERE status != 'cancelled' 
         AND created_at >= :startDate
       GROUP BY DATE(created_at)
       ORDER BY date ASC`,
      {
        replacements: { startDate: last30Days },
        type: sequelize.QueryTypes.SELECT,
      }
    );

    // === 3. BIỂU ĐỒ TRẠNG THÁI ĐƠN HÀNG (Pie Chart) ===
    const orderStatusChart = await db.Order.findAll({
      attributes: [
        "status",
        [sequelize.fn("COUNT", sequelize.col("id")), "count"],
        [sequelize.fn("SUM", sequelize.col("total_amount")), "revenue"],
      ],
      group: ["status"],
      raw: true,
    });

    // === 4. TOP 5 SẢN PHẨM BÁN CHẠY (7 ngày qua) ===
    const topSellingProducts = await sequelize.query(
      `SELECT 
        p.id,
        p.name,
        p.thumbnail,
        p.display_price,
        SUM(oi.quantity) as sold_quantity,
        SUM(oi.quantity * oi.price) as revenue
       FROM order_items oi
       INNER JOIN products p ON oi.product_id = p.id
       INNER JOIN orders o ON oi.order_id = o.id
       WHERE o.created_at >= :startDate
         AND o.status != 'cancelled'
       GROUP BY p.id
       ORDER BY sold_quantity DESC
       LIMIT 5`,
      {
        replacements: { startDate: last7Days },
        type: sequelize.QueryTypes.SELECT,
      }
    );

    // === 5. SẢN PHẨM SẮP HẾT HÀNG (Cảnh báo tồn kho) ===
    const lowStockProducts = await db.Variant.findAll({
      where: { stock_quantity: { [Op.lt]: 10 } },
      include: [
        {
          model: db.Product,
          as: "product",
          attributes: ["id", "name", "thumbnail"],
          where: { is_active: true },
        },
        { model: db.Size, as: "size", attributes: ["name"] },
        { model: db.Color, as: "color", attributes: ["name"] },
      ],
      attributes: ["id", "stock_quantity", "price"],
      order: [["stock_quantity", "ASC"]],
      limit: 10,
    });

    // === 6. ĐỌN HÀNG MỚI NHẤT (Cần xử lý) ===
    const recentOrders = await db.Order.findAll({
      where: {
        status: { [Op.in]: ["pending", "confirmed"] }, // Chỉ lấy đơn cần xử lý
      },
      limit: 8,
      order: [["created_at", "DESC"]],
      include: [
        {
          model: db.User,
          as: "user",
          attributes: ["id", "name", "email", "phone"],
        },
        {
          model: db.PaymentMethod,
          as: "paymentMethod",
          attributes: ["name"],
        },
      ],
      attributes: [
        "id",
        "created_at",
        "total_amount",
        "status",
        "payment_status",
      ],
    });

    // === 7. KHÁCH HÀNG MỚI (7 ngày qua) ===
    const recentCustomers = await db.User.findAll({
      where: {
        role: "user",
        createdAt: { [Op.gte]: last7Days },
      },
      attributes: ["id", "name", "email", "createdAt"],
      order: [["createdAt", "DESC"]],
      limit: 8,
    });

    // === 8. THỐNG KÊ THEO DANH MỤC (Revenue by Category) ===
    const categoryRevenue = await sequelize.query(
      `SELECT 
        c.id,
        c.name,
        COUNT(DISTINCT oi.order_id) as order_count,
        SUM(oi.quantity) as items_sold,
        SUM(oi.quantity * oi.price) as revenue
       FROM order_items oi
       INNER JOIN products p ON oi.product_id = p.id
       INNER JOIN categories c ON p.category_id = c.id
       INNER JOIN orders o ON oi.order_id = o.id
       WHERE o.created_at >= :startDate
         AND o.status != 'cancelled'
       GROUP BY c.id
       ORDER BY revenue DESC
       LIMIT 6`,
      {
        replacements: { startDate: last30Days },
        type: sequelize.QueryTypes.SELECT,
      }
    );

    // === 9. HOẠT ĐỘNG GẦN ĐÂY (Activity Feed) ===
    // Tổng hợp từ nhiều nguồn: Đơn hàng mới, Đánh giá mới, Sản phẩm mới
    const recentActivities = [];

    // Đơn hàng mới (5 đơn)
    const newOrders = await db.Order.findAll({
      limit: 5,
      order: [["created_at", "DESC"]],
      include: [{ model: db.User, as: "user", attributes: ["name"] }],
      attributes: ["id", "created_at", "total_amount"],
    });

    newOrders.forEach((order) => {
      recentActivities.push({
        type: "order",
        icon: "bi-cart-check",
        message: `${order.user?.name || "Khách"} đã đặt đơn hàng #${order.id}`,
        time: order.created_at,
        amount: order.total_amount,
      });
    });

    // Đánh giá mới (3 đánh giá)
    const newReviews = await db.Review.findAll({
      limit: 3,
      order: [["created_at", "DESC"]],
      include: [
        { model: db.User, as: "user", attributes: ["name"] },
        { model: db.Product, as: "product", attributes: ["name"] },
      ],
      attributes: ["id", "created_at", "rating"],
    });

    newReviews.forEach((review) => {
      recentActivities.push({
        type: "review",
        icon: "bi-star-fill",
        message: `${review.user?.name || "Khách"} đánh giá ${
          review.rating
        }⭐ cho "${review.product?.name}"`,
        time: review.created_at,
      });
    });

    // Sản phẩm mới (2 sản phẩm)
    const newProducts = await db.Product.findAll({
      limit: 2,
      order: [["created_at", "DESC"]],
      attributes: ["id", "name", "created_at"],
    });

    newProducts.forEach((product) => {
      recentActivities.push({
        type: "product",
        icon: "bi-box-seam",
        message: `Sản phẩm mới "${product.name}" đã được thêm`,
        time: product.created_at,
      });
    });

    // Sắp xếp lại theo thời gian
    recentActivities.sort((a, b) => new Date(b.time) - new Date(a.time));

    // === 10. CẢNH BÁO QUAN TRỌNG (Notifications) ===
    const notifications = [];

    // Đơn chờ xử lý
    if (pendingOrders > 0) {
      notifications.push({
        type: "warning",
        icon: "bi-exclamation-triangle",
        message: `Có ${pendingOrders} đơn hàng chờ xác nhận`,
        action: "/admin/orders?status=pending",
      });
    }

    // Sản phẩm sắp hết hàng
    if (lowStockProducts.length > 0) {
      notifications.push({
        type: "danger",
        icon: "bi-box-arrow-down",
        message: `${lowStockProducts.length} sản phẩm sắp hết hàng`,
        action: "/admin/products?filter=low-stock",
      });
    }

    // Đánh giá chưa xử lý (1 sao)
    const badReviews = await db.Review.count({
      where: { rating: { [Op.lte]: 2 }, is_visible: true },
    });
    if (badReviews > 0) {
      notifications.push({
        type: "info",
        icon: "bi-chat-dots",
        message: `${badReviews} đánh giá dưới 3 sao cần chú ý`,
        action: "/admin/reviews?rating=low",
      });
    }

    // === RESPONSE ===
    res.json({
      success: true,
      data: {
        // Metrics chính
        metrics: {
          revenue: {
            today: revenueToday || 0,
            change: parseFloat(revenueChange),
          },
          orders: {
            total: totalOrders,
            pending: pendingOrders,
          },
          customers: {
            new: newCustomersToday,
            change: parseFloat(customersChange),
          },
          conversionRate: parseFloat(conversionRate),
        },

        // Biểu đồ
        charts: {
          revenue: revenueChart,
          orderStatus: orderStatusChart,
          categoryRevenue: categoryRevenue,
        },

        // Danh sách
        lists: {
          topProducts: topSellingProducts,
          lowStock: lowStockProducts,
          recentOrders: recentOrders,
          recentCustomers: recentCustomers,
        },

        // Hoạt động & Thông báo
        activities: recentActivities.slice(0, 10), // Giới hạn 10 items
        notifications: notifications,
      },
    });
  } catch (error) {
    console.error("Dashboard Stats Error:", error);
    res.status(500).json({
      success: false,
      message: "Lỗi lấy thống kê dashboard",
      error: error.message,
    });
  }
};

// === THÊM API LẤY THỐNG KÊ CHI TIẾT ===

/**
 * @desc    Lấy thống kê theo khoảng thời gian tùy chỉnh
 * @route   GET /api/admin/stats/custom
 * @access  Private/Admin
 */
exports.getCustomStats = async (req, res) => {
  try {
    const { startDate, endDate, groupBy = "day" } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({
        success: false,
        message: "Vui lòng cung cấp startDate và endDate",
      });
    }

    // Format GROUP BY theo yêu cầu
    const groupByFormat = {
      day: "DATE(created_at)",
      week: "YEARWEEK(created_at)",
      month: "DATE_FORMAT(created_at, '%Y-%m')",
    };

    const selectedGroup = groupByFormat[groupBy] || groupByFormat.day;

    const stats = await sequelize.query(
      `SELECT 
        ${selectedGroup} as period,
        COUNT(*) as orders,
        SUM(total_amount) as revenue,
        AVG(total_amount) as avg_order_value
       FROM orders
       WHERE created_at BETWEEN :startDate AND :endDate
         AND status != 'cancelled'
       GROUP BY period
       ORDER BY period ASC`,
      {
        replacements: { startDate, endDate },
        type: sequelize.QueryTypes.SELECT,
      }
    );

    res.json({ success: true, data: stats });
  } catch (error) {
    console.error("Custom Stats Error:", error);
    res.status(500).json({
      success: false,
      message: "Lỗi lấy thống kê tùy chỉnh",
    });
  }
};
