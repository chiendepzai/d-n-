// File: src/services/voucherService.js
const db = require("../models");
const { Op } = require("sequelize");
const logger = require("../config/logger"); // Import logger

/**
 * LOGIC NGHIỆP VỤ: Kiểm tra xem voucher có hợp lệ không
 * Cải tiến: Ném lỗi (throw Error) thay vì trả về object, và tối ưu hóa truy vấn.
 */
const checkVoucherIsValid = async (voucherCode, userId, orderTotal) => {
  const now = new Date();

  // Tối ưu: Lấy thông tin voucher và số lần user đã dùng trong cùng 1 truy vấn
  const voucher = await db.Voucher.findOne({
    where: { code: voucherCode.toUpperCase().trim() }, // Thêm trim() để loại bỏ khoảng trắng
    include: {
      model: db.VoucherUse,
      as: "voucherUses",
      where: { user_id: userId },
      required: false, // LEFT JOIN để vẫn lấy được voucher dù user chưa dùng
    },
  });

  if (!voucher) {
    logger.warn(
      `Thử voucher không tồn tại: code=${voucherCode}, user=${userId}`
    );
    throw new Error("Mã voucher không tồn tại");
  }

  // 2. Kiểm tra cơ bản
  if (!voucher.is_active) throw new Error("Voucher không khả dụng");
  if (now < voucher.start_date) throw new Error("Voucher chưa có hiệu lực");
  if (now > voucher.end_date) throw new Error("Voucher đã hết hạn");

  // 3. Kiểm tra số lần sử dụng (Tổng)
  if (voucher.usage_limit && voucher.used_count >= voucher.usage_limit) {
    throw new Error("Voucher đã hết lượt sử dụng");
  }

  // 4. Kiểm tra số lần user đã dùng (lấy từ include đã tối ưu)
  const userUsageCount = voucher.voucherUses ? voucher.voucherUses.length : 0;
  if (userUsageCount >= voucher.usage_per_user) {
    throw new Error("Bạn đã sử dụng hết lượt voucher này");
  }

  // 5. Kiểm tra giá trị đơn hàng tối thiểu
  if (orderTotal < voucher.min_order_value) {
    throw new Error(
      `Đơn hàng phải có giá trị tối thiểu ${voucher.min_order_value.toLocaleString(
        "vi-VN"
      )}đ để áp dụng voucher này`
    );
  }

  // Nếu mọi thứ hợp lệ, trả về voucher
  return voucher;
};

/**
 * LOGIC NGHIỆP VỤ: Tính toán giá trị giảm giá
 */
const calculateDiscount = (voucher, orderTotal) => {
  let discountAmount = 0;
  if (voucher.discount_type === "percentage") {
    discountAmount = (orderTotal * voucher.discount_value) / 100;
    if (voucher.max_discount > 0 && discountAmount > voucher.max_discount) {
      discountAmount = voucher.max_discount;
    }
  } else {
    // 'fixed'
    discountAmount = voucher.discount_value;
  }
  return Math.round(Math.min(discountAmount, orderTotal));
};

module.exports = {
  checkVoucherIsValid,
  calculateDiscount,
};
