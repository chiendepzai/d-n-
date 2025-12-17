// File: src/controllers/voucherController.js

const db = require("../models");
const asyncHandler = require("express-async-handler");
const { Op } = require("sequelize");

// --- BƯỚC 1: Import Service ---
const VoucherService = require("../services/voucherService");
// ------------------------------

// (XÓA 2 HÀM HELPER 'checkVoucherIsValid' và 'calculateDiscount' KHỎI FILE NÀY)

// ===============================================
// CONTROLLERS
// ===============================================

// @desc    Kiểm tra và áp dụng voucher
// @route   POST /api/vouchers/apply
// @access  Private
exports.applyVoucher = asyncHandler(async (req, res) => {
  const { code, orderTotal } = req.body;
  const userId = req.user.id;

  if (!code || orderTotal === undefined) {
    return res.status(400).json({ message: "Thiếu mã voucher hoặc tổng tiền" });
  }

  try {
    // --- BƯỚC 2: Gọi Service ---
    const validation = await VoucherService.checkVoucherIsValid(
      code.toUpperCase(),
      userId,
      orderTotal
    );

    if (!validation.valid) {
      return res.status(400).json({ message: validation.message });
    }

    const voucher = validation.voucher; // Lấy voucher từ kết quả validation

    // Tính giá trị giảm
    const discountAmount = VoucherService.calculateDiscount(
      voucher,
      orderTotal
    );
    const finalTotal = orderTotal - discountAmount;
    // -------------------------

    res.json({
      success: true,
      data: {
        voucher: {
          id: voucher.id,
          code: voucher.code,
          description: voucher.description,
          discountType: voucher.discount_type,
          discountValue: voucher.discount_value,
        },
        orderTotal,
        discountAmount,
        finalTotal,
      },
    });
  } catch (error) {
    // Bắt lỗi chung (nếu service có lỗi)
    res.status(500).json({ message: "Lỗi hệ thống khi kiểm tra voucher" });
  }
});

// @desc    Lấy danh sách voucher khả dụng
// @route   GET /api/vouchers/available
// @access  Private
exports.getAvailableVouchers = asyncHandler(async (req, res) => {
  // (Logic này vẫn giữ ở controller vì nó khá đơn giản)
  const now = new Date();
  const userId = req.user.id;

  const allVouchers = await db.Voucher.findAll({
    where: {
      is_active: true,
      startDate: { [Op.lte]: now },
      endDate: { [Op.gte]: now },
      [Op.or]: [
        { usage_limit: null },
        { used_count: { [Op.lt]: db.sequelize.col("usage_limit") } },
      ],
    },
    attributes: { exclude: ["createdBy"] },
    order: [["endDate", "ASC"]],
  });

  const userUsage = await db.VoucherUsers.findAll({
    where: { id_user: userId },
    attributes: ["id_ma_giam_gia", [db.sequelize.fn("COUNT", "id"), "count"]],
    group: ["id_ma_giam_gia"],
  });

  const userUsageMap = userUsage.reduce((acc, usage) => {
    acc[usage.id_ma_giam_gia] = usage.get("count");
    return acc;
  }, {});

  const availableVouchers = allVouchers.filter((voucher) => {
    const usageCount = userUsageMap[voucher.id] || 0;
    return usageCount < voucher.usage_per_user;
  });

  res.json({
    success: true,
    data: availableVouchers,
  });
});

// ============ ADMIN ROUTES ============
// (Tất cả các hàm Admin đều giữ nguyên)
exports.createVoucher = asyncHandler(async (req, res) => {
  const voucher = await db.Voucher.create({
    ...req.body,
    createdBy: req.user.id,
    is_active: req.body.is_active !== undefined ? req.body.is_active : true,
    used_count: 0,
  });
  res.status(201).json({ success: true, data: voucher });
});

exports.getAllVouchers = asyncHandler(async (req, res) => {
  // ... (giữ nguyên logic)
  const { page = 1, limit = 20, isActive } = req.query;
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;
  let whereClause = {};
  if (isActive !== undefined) {
    whereClause.is_active = isActive === "true";
  }
  const { count, rows } = await db.Voucher.findAndCountAll({
    where: whereClause,
    include: [
      {
        model: db.User,
        as: "usersDaSuDung",
        attributes: ["id", "name"],
        through: { attributes: [] },
      },
    ],
    order: [["startDate", "DESC"]],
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

exports.getVoucher = asyncHandler(async (req, res) => {
  // ... (giữ nguyên logic)
  const voucher = await db.Voucher.findByPk(req.params.id, {
    include: [
      {
        model: db.User,
        as: "usersDaSuDung",
        attributes: ["id", "name", "email"],
        through: { attributes: ["usedAt", "id_don_hang"] },
      },
    ],
  });
  if (!voucher) {
    return res.status(404).json({ message: "Không tìm thấy voucher" });
  }
  res.json({ success: true, data: voucher });
});

exports.updateVoucher = asyncHandler(async (req, res) => {
  // ... (giữ nguyên logic)
  const [rowsUpdated, [updatedVoucher]] = await db.Voucher.update(req.body, {
    where: { id: req.params.id },
    returning: true,
  });
  if (rowsUpdated === 0) {
    return res.status(404).json({ success: false, message: "Không tìm thấy" });
  }
  res.json({
    success: true,
    data: updatedVoucher,
    message: "Cập nhật thành công",
  });
});

exports.deleteVoucher = asyncHandler(async (req, res) => {
  // ... (giữ nguyên logic)
  const [rowsUpdated] = await db.Voucher.update(
    { is_active: false },
    { where: { id: req.params.id } }
  );
  if (rowsUpdated === 0) {
    return res.status(404).json({ success: false, message: "Không tìm thấy" });
  }
  res.json({ success: true, message: "Đã vô hiệu hóa voucher" });
});

exports.getVoucherStats = asyncHandler(async (req, res) => {
  // ... (giữ nguyên logic)
  const now = new Date();
  const stats = {
    total: await db.Voucher.count(),
    active: await db.Voucher.count({
      where: {
        is_active: true,
        startDate: { [Op.lte]: now },
        endDate: { [Op.gte]: now },
      },
    }),
    expired: await db.Voucher.count({ where: { endDate: { [Op.lt]: now } } }),
    upcoming: await db.Voucher.count({
      where: { startDate: { [Op.gt]: now } },
    }),
  };
  const topVouchers = await db.Voucher.findAll({
    order: [["used_count", "DESC"]],
    limit: 5,
    attributes: ["code", "mo_ta", "used_count", "usage_limit"],
  });
  res.json({ success: true, data: { stats, topVouchers } });
});
