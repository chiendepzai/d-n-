// File: src/controllers/orderController.js

const db = require("../models");
const { Op } = require("sequelize");
const asyncHandler = require("express-async-handler");
const logger = require("../config/logger");

// Import Service (Tên Tiếng Anh)
const OrderService = require("../services/orderService");
const { createVnpayUrl } = require("../services/paymentService");
// (Nên tạo Joi validation cho 'createOrder' và 'updateOrderStatus')
const Joi = require("joi");

const createOrderSchema = Joi.object({
  // Allow address_id to be provided
  address_id: Joi.number().integer().optional(),
  payment_status: Joi.string()
    .valid("unpaid", "pending_verification", "paid")
    .optional(),
  // Allow shipping_info to be provided
  shipping_info: Joi.object({
    full_name: Joi.string().required(),
    phone: Joi.string().required(),
    street_address: Joi.string().required(),
    city: Joi.string().optional().allow(""),
  }).optional(),

  payment_method_id: Joi.number().integer().required(),

  items: Joi.array()
    .items(
      Joi.object({
        variant_id: Joi.number().integer().required(),
        quantity: Joi.number().integer().min(1).required(),
      })
    )
    .min(1)
    .required(),

  voucherCode: Joi.string().allow(null, ""),
  customer_note: Joi.string().allow(null, ""),
  fromCart: Joi.boolean().default(false),
})
  // This line enforces that AT LEAST ONE of 'address_id' or 'shipping_info' must be present
  .or("address_id", "shipping_info");

const updateStatusSchema = Joi.object({
  status: Joi.string()
    .valid("pending", "confirmed", "shipping", "delivered", "cancelled")
    .required()
    .messages({
      "any.required": "Trạng thái là bắt buộc",
      "any.only": "Trạng thái không hợp lệ",
    }),
});

// ===============================================
// HÀM GỌI SERVICE (Logic phức tạp)
// ===============================================

// @desc    Tạo đơn hàng mới
// @route   POST /api/orders
// @access  Private
exports.createOrder = asyncHandler(async (req, res) => {
  // 1. Validate Input
  const { error, value } = createOrderSchema.validate(req.body);
  if (error) {
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message });
  }

  const {
    address_id,
    shipping_info,
    payment_method_id,
    items,
    voucherCode,
    customer_note,
    fromCart,
    payment_status, // <--- THÊM MỚI: Lấy trạng thái từ Frontend gửi lên
  } = value;

  const userId = req.user.id;
  const t = await db.sequelize.transaction(); // Bắt đầu Transaction

  try {
    // --- BƯỚC 1: CHUẨN BỊ DỮ LIỆU GIAO HÀNG (SNAPSHOT) --- (Giữ nguyên logic cũ)
    let snapshotData = {};

    if (address_id) {
      // TRƯỜNG HỢP A: Khách chọn địa chỉ cũ
      const existingAddr = await db.Address.findOne({
        where: { id: address_id, user_id: userId },
        transaction: t,
      });

      if (!existingAddr) {
        throw new Error("Địa chỉ đã chọn không tồn tại.");
      }

      snapshotData = {
        shipping_name: existingAddr.full_name,
        shipping_phone: existingAddr.phone,
        shipping_address: existingAddr.street_address,
        shipping_city: existingAddr.city,
        address_id: existingAddr.id,
      };
    } else if (shipping_info) {
      // TRƯỜNG HỢP B: Khách nhập địa chỉ mới
      const newAddress = await db.Address.create(
        {
          user_id: userId,
          full_name: shipping_info.full_name,
          phone: shipping_info.phone,
          street_address: shipping_info.street_address,
          city: shipping_info.city,
          is_active: true,
        },
        { transaction: t }
      );

      snapshotData = {
        shipping_name: shipping_info.full_name,
        shipping_phone: shipping_info.phone,
        shipping_address: shipping_info.street_address,
        shipping_city: shipping_info.city,
        address_id: newAddress.id,
      };
    } else {
      throw new Error("Vui lòng cung cấp thông tin giao hàng.");
    }

    // --- BƯỚC 2: GỌI SERVICE ĐỂ TẠO ĐƠN ---
    const newOrder = await OrderService.createOrderFromItems(
      userId,
      {
        payment_method_id,
        voucherCode,
        customer_note,
        // 👇 CẬP NHẬT: Truyền status xuống Service (Mặc định 'unpaid' nếu không có)
        payment_status: payment_status || "unpaid",
        ...snapshotData,
      },
      items,
      t // Truyền transaction xuống
    );

    // --- BƯỚC 3: DỌN DẸP GIỎ HÀNG (Giữ nguyên) ---
    if (fromCart && items.length > 0) {
      const variantIds = items.map((i) => i.variant_id);
      await db.CartItem.destroy({
        where: {
          user_id: userId,
          variant_id: { [db.Sequelize.Op.in]: variantIds }, // Đảm bảo dùng đúng Op của Sequelize
        },
        transaction: t,
      });
    }

    // --- BƯỚC 4: HOÀN TẤT ---
    await t.commit();

    // --- BƯỚC 5: TẠO URL THANH TOÁN (NẾU CÓ) ---
    let paymentUrl = null;
    // Giả sử payment_method_id = 2 là VNPAY
    if (payment_method_id === 2) {
      const ipAddr = req.headers['x-forwarded-for'] ||
        req.connection.remoteAddress ||
        req.socket.remoteAddress ||
        req.connection.socket.remoteAddress;
      
      paymentUrl = createVnpayUrl(ipAddr, newOrder.id, newOrder.total_amount, `Thanh toan don hang ${newOrder.id}`);
    }

    res.status(201).json({
      success: true,
      message: "Đặt hàng thành công",
      data: {
        order_id: newOrder.id,
        payment_status: newOrder.payment_status,
        payment_url: paymentUrl, // Trả về để Frontend biết
      },
    });
  } catch (error) {
    await t.rollback();
    // logger.error("Create Order Error:", error); // Uncomment nếu có logger
    console.error("Create Order Error:", error);
    res.status(400).json({
      success: false,
      message: error.message || "Lỗi khi tạo đơn hàng",
    });
  }
});

// @desc    Hủy đơn hàng
// @route   PUT /api/orders/:id/cancel
// @access  Private
exports.cancelOrder = asyncHandler(async (req, res) => {
  try {
    // Giao logic cho service
    await OrderService.cancelExistingOrder(
      req.params.id,
      req.user.id,
      req.user.role
    );
    res.json({ success: true, message: "Đã hủy đơn hàng" });
  } catch (error) {
    logger.error(`Lỗi cancelOrder (ID: ${req.params.id}):`, error.message);
    res.status(400).json({ success: false, message: error.message });
  }
});

// ===============================================
// HÀM TẠI CONTROLLER (Logic truy vấn đơn giản)
// ===============================================

// @desc    Lấy đơn hàng của tôi
// @route   GET /api/orders/my
// @access  Private
exports.getMyOrders = asyncHandler(async (req, res) => {
  const { status, page = 1, limit = 10 } = req.query;
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;

  let whereClause = { user_id: req.user.id }; // user_id
  if (status) {
    whereClause.status = status; // status
  }

  const { count, rows } = await db.Order.findAndCountAll({
    // db.Order
    where: whereClause,
    include: [
      { model: db.Address, as: "shippingAddress" }, // db.Address, as 'shippingAddress'
      { model: db.PaymentMethod, as: "paymentMethod" }, // db.PaymentMethod, as 'paymentMethod'
      {
        model: db.OrderItem, // db.OrderItem
        as: "items", // as 'items'
        include: [
          {
            model: db.Product,
            as: "product",
              attributes: ["name", "slug", "thumbnail"],
          },
          { model: db.Variant, as: "variant", include: ["color", "size"] },
        ],
      },
    ],
    order: [["created_at", "DESC"]], // created_at
    offset: offset,
    limit: limitNum,
  });

  res.json({
    success: true,
    data: rows,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total: count,
      totalPages: Math.ceil(count / limitNum),
    },
  });
});

// @desc    Lấy chi tiết đơn hàng (User & Admin)
// @route   GET /api/orders/:id
// @access  Private
exports.getOrderById = asyncHandler(async (req, res) => {
  const order = await db.Order.findOne({
    where: { id: req.params.id },
    include: [
      { model: db.User, as: "user", attributes: ["name", "email"] },
      { model: db.Address, as: "shippingAddress" },
      { model: db.Voucher, as: "voucher" }, // as 'voucher' (cần định nghĩa trong index.js)
      { model: db.PaymentMethod, as: "paymentMethod" },
      {
        model: db.OrderItem,
        as: "items",
        include: [
          { model: db.Product, as: "product", attributes: ["name", "slug"] },
          { model: db.Variant, as: "variant", include: ["color", "size"] },
        ],
      },
    ],
  });

  if (!order) {
    return res.status(404).json({ message: "Không tìm thấy đơn hàng" });
  }

  // Kiểm tra quyền
  if (order.user_id !== req.user.id && req.user.role !== "admin") {
    return res.status(403).json({ message: "Không có quyền xem đơn hàng này" });
  }

  res.json({ success: true, data: order });
});

// ===============================================
// ADMIN ROUTES (Đã "Anh hóa")
// ===============================================

// @desc    Lấy tất cả đơn hàng (Admin)
// @route   GET /api/orders/admin/all
// @access  Private/Admin
exports.getAllOrders = asyncHandler(async (req, res) => {
  const { status, page = 1, limit = 10 } = req.query;
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;

  let whereClause = {};
  if (status) {
    whereClause.status = status;
  }

  const { count, rows } = await db.Order.findAndCountAll({
    where: whereClause,
    include: [
      { model: db.User, as: "user", attributes: ["name", "email"] },
      { model: db.Address, as: "shippingAddress" },
      
    ],
    order: [["created_at", "DESC"]],
    offset: offset,
    limit: limitNum,
  });

  res.json({
    success: true,
    data: rows,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total: count,
      totalPages: Math.ceil(count / limitNum),
    },
  });
});

// @desc    Cập nhật trạng thái đơn hàng (Admin)
// @route   PUT /api/orders/:id/status
// @access  Private/Admin
exports.updateOrderStatus = asyncHandler(async (req, res) => {
  // 1. Xác thực Joi
  const { error, value } = updateStatusSchema.validate(req.body);
  if (error) {
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message });
  }
  const { status } = value;

  // 2. Cập nhật
  const [rowsUpdated, [updatedOrder]] = await db.Order.update(
    { status: status }, // Cột 'status'
    { where: { id: req.params.id }, returning: true }
  );

  if (rowsUpdated === 0) {
    return res.status(404).json({ message: "Không tìm thấy đơn hàng" });
  }

  // (Nâng cao: Nếu status là 'cancelled', bạn nên gọi OrderService.cancelExistingOrder)
  if (status === "cancelled") {
    try {
      // Lấy user ID của đơn hàng để hủy
      const order = await db.Order.findByPk(req.params.id, {
        attributes: ["user_id"],
      });
      await OrderService.cancelExistingOrder(
        req.params.id,
        order.user_id,
        "admin"
      );
      logger.info(
        `Đơn hàng ${req.params.id} đã được Admin hủy thành công (hoàn kho/voucher).`
      );
    } catch (cancelError) {
      logger.error(
        `Lỗi khi auto-cancel đơn hàng ${req.params.id} bởi Admin:`,
        cancelError
      );
      // Không return lỗi, vì việc update status đã thành công
    }
  }

  res.json({
    success: true,
    data: updatedOrder,
    message: "Cập nhật trạng thái thành công",
  });
});

// @desc    Thống kê đơn hàng (Admin)
// @route   GET /api/orders/admin/stats
// @access  Private/Admin
exports.getOrderStats = asyncHandler(async (req, res) => {
  const stats = await db.Order.findAll({
    attributes: [
      "status", // Cột 'status'
      [db.sequelize.fn("COUNT", db.sequelize.col("status")), "count"],
      [
        db.sequelize.fn("SUM", db.sequelize.col("total_amount")),
        "totalRevenue",
      ],
    ],
    group: ["status"],
  });

  const totalRevenue = await db.Order.sum("total_amount", {
    where: { status: "delivered" },
  });

  res.json({ success: true, data: { stats, totalRevenue } });
});
