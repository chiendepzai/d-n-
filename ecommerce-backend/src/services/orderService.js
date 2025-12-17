// File: src/services/orderService.js
const db = require("../models");
const { Op } = require("sequelize");
const logger = require("../config/logger"); // Import logger

// Import service (Tên Tiếng Anh)
const VoucherService = require("./voucherService");

/**
 * LOGIC NGHIỆP VỤ: Tạo đơn hàng mới
 */
/**
 * Tạo đơn hàng từ danh sách items
 * @param {number} userId - ID người mua
 * @param {object} orderData - Chứa info thanh toán, voucher và SNAPSHOT giao hàng
 * @param {array} itemsToBuy - Danh sách hàng [{variant_id, quantity}, ...]
 * @param {object} t - Transaction từ Controller gửi sang
 */
const createOrderFromItems = async (userId, orderData, itemsToBuy, t) => {
  // 1. Bóc tách dữ liệu từ Controller
  const {
    address_id,
    payment_method_id,
    voucherCode,
    customer_note,
    // Các trường Snapshot bắt buộc
    shipping_name,
    shipping_phone,
    shipping_address,
    shipping_city,
  } = orderData;

  // Validate phòng hờ
  if (!shipping_name || !shipping_city) {
    throw new Error(
      "Dữ liệu giao hàng không đầy đủ (Thiếu Tên hoặc Thành phố)"
    );
  }

  // 2. Tính toán tiền hàng & Kiểm tra kho
  let subTotal = 0;
  let orderItemsData = [];

  for (const item of itemsToBuy) {
    // Lấy thông tin Variant + Product từ DB
    const variant = await db.Variant.findByPk(item.variant_id, {
      transaction: t,
      include: [{ model: db.Product, as: "product" }],
    });

    if (!variant)
      throw new Error(`Biến thể (ID: ${item.variant_id}) không tồn tại`);

    if (variant.stock_quantity < item.quantity) {
      throw new Error(
        `Sản phẩm "${variant.product?.name}" không đủ số lượng. Còn lại: ${variant.stock_quantity}`
      );
    }

    const price = parseFloat(variant.price); // Lấy giá từ DB

    orderItemsData.push({
      product_id: variant.product_id,
      variant_id: variant.id,
      quantity: item.quantity,
      price: price, // Snapshot giá
    });

    subTotal += price * item.quantity;
  }

  // 3. Xử lý Voucher (nếu có logic VoucherService)
  let discountAmount = 0;
  let voucherId = null;
  let voucher = null;

  if (voucherCode && VoucherService) {
    // Giả định VoucherService có hàm này
    const validation = await VoucherService.checkVoucherIsValid(
      voucherCode,
      userId,
      subTotal
    );

    if (validation) {
      voucher = validation;
      discountAmount = VoucherService.calculateDiscount(voucher, subTotal);
      voucherId = voucher.id;
    }
  }

  // Đảm bảo tổng tiền không âm
  const totalAmount = Math.max(0, subTotal - discountAmount);

  // 4. TẠO ORDER (LƯU CỨNG SNAPSHOT)
  const newOrder = await db.Order.create(
    {
      user_id: userId,
      address_id: address_id,
      payment_method_id: payment_method_id || 1, // Mặc định COD
      voucher_id: voucherId,
      payment_status: orderData.payment_status, // <--- Nhớ dòng này
      total_amount: totalAmount,
      discount_amount: discountAmount,
      status: "pending",
      note: customer_note || "",

      // --- SNAPSHOT DATA ---
      shipping_name: shipping_name,
      shipping_phone: shipping_phone,
      shipping_address: shipping_address,
      shipping_city: shipping_city,
      // ---------------------
    },
    { transaction: t }
  );

  // 5. Cập nhật Voucher (nếu dùng)
  if (voucher) {
    await voucher.increment("used_count", { by: 1, transaction: t });
    await db.VoucherUse.create(
      {
        user_id: userId,
        voucher_id: voucher.id,
        order_id: newOrder.id,
      },
      { transaction: t }
    );
  }

  // 6. Lưu Order Items
  const orderItems = orderItemsData.map((item) => ({
    ...item,
    order_id: newOrder.id,
  }));
  await db.OrderItem.bulkCreate(orderItems, { transaction: t });

  // 7. Trừ kho & Tăng lượt bán
  for (const item of orderItemsData) {
    // Trừ kho
    await db.Variant.decrement("stock_quantity", {
      by: item.quantity,
      where: { id: item.variant_id },
      transaction: t,
    });

    // Tăng lượt bán cho Variant
    await db.Variant.increment("sold_count", {
      by: item.quantity,
      where: { id: item.variant_id },
      transaction: t,
    });

    // Tăng lượt bán cho Product cha
    await db.Product.increment("sold_count", {
      by: item.quantity,
      where: { id: item.product_id },
      transaction: t,
    });
  }

  return newOrder;
};

/**
 * LOGIC NGHIỆP VỤ: Hủy đơn hàng
 */
const cancelExistingOrder = async (orderId, userId, userRole) => {
  const t = await db.sequelize.transaction();
  try {
    const order = await db.Order.findByPk(orderId, { transaction: t });
    if (!order) throw new Error("Không tìm thấy đơn hàng");
    if (order.user_id !== userId && userRole !== "admin") {
      throw new Error("Bạn không có quyền hủy đơn hàng này");
    }
    if (!["pending", "confirmed"].includes(order.status)) {
      throw new Error("Không thể hủy đơn hàng đang giao hoặc đã hoàn thành");
    }

    // 1. Hoàn trả tồn kho và Giảm sold_count
    const items = await db.OrderItem.findAll({
      where: { order_id: order.id },
      include: [{ model: db.Variant, as: "variant" }],
      transaction: t,
    });

    for (const item of items) {
      await db.Variant.increment("stock_quantity", {
        by: item.quantity,
        where: { id: item.variant_id },
        transaction: t,
      });
      await db.Variant.decrement("sold_count", {
        by: item.quantity,
        where: { id: item.variant_id },
        transaction: t,
      });
      if (item.variant) {
        await db.Product.decrement("sold_count", {
          by: item.quantity,
          where: { id: item.variant.product_id },
          transaction: t,
        });
      }
    }

    // 2. Hoàn trả Voucher
    if (order.voucher_id) {
      await db.Voucher.decrement("used_count", {
        by: 1,
        where: { id: order.voucher_id },
        transaction: t,
      });
      await db.VoucherUse.destroy({
        where: { order_id: order.id, user_id: order.user_id },
        transaction: t,
      });
    }

    // 3. Cập nhật trạng thái
    order.status = "cancelled";
    await order.save({ transaction: t });

    await t.commit();
    return;
  } catch (error) {
    await t.rollback();
    logger.error(`Lỗi khi hủy đơn hàng ID ${orderId}:`, error); // Ghi log lỗi
    throw new Error(error.message || "Lỗi khi hủy đơn");
  }
};

module.exports = {
  createOrderFromItems,
  cancelExistingOrder,
};
