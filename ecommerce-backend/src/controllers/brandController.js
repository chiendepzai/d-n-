// File: src/controllers/brandController.js

const db = require("../models");
const asyncHandler = require("express-async-handler");
const { Op } = require("sequelize");
const logger = require("../config/logger");

// Import Joi validation (Tên Tiếng Anh, Lỗi Tiếng Việt)
const {
  brandSchema,
  updateBrandSchema,
} = require("../validation/brandValidation");

// @desc    Lấy tất cả thương hiệu
// @route   GET /api/brands
// @access  Public
exports.getAllBrands = asyncHandler(async (req, res) => {
  const { isActive } = req.query;
  let whereClause = {};
  if (isActive !== undefined) {
    whereClause.isActive = isActive === "true";
  }

  const brands = await db.Brand.findAll({
    where: whereClause,
    attributes: {
      include: [
        [
          db.sequelize.fn("COUNT", db.sequelize.col("products.id")), // 'products' (as)
          "productCount",
        ],
      ],
    },
    include: [
      {
        model: db.Product, // db.Product
        as: "products", // as 'products'
        attributes: [],
        where: { is_active: true }, // is_active
        required: false,
      },
    ],
    group: ["Brand.id"], // 'Brand' (tên Model)
    order: [
      ["order", "ASC"],
      ["name", "ASC"],
    ],
  });

  res.json({
    success: true,
    count: brands.length,
    data: brands,
  });
});

// @desc    Lấy chi tiết thương hiệu
// @route   GET /api/brands/:id
// @access  Public
exports.getBrand = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const brand = await db.Brand.findOne({
    where: {
      [Op.or]: [{ id: id }, { slug: id }],
      isActive: true,
    },
    attributes: {
      include: [
        [
          db.sequelize.fn("COUNT", db.sequelize.col("products.id")), // 'products' (as)
          "productCount",
        ],
      ],
    },
    include: [
      {
        model: db.Product, // db.Product
        as: "products", // as 'products'
        attributes: [],
        where: { is_active: true }, // is_active
        required: false,
      },
    ],
    group: ["Brand.id"],
  });

  if (!brand) {
    return res.status(404).json({ message: "Không tìm thấy thương hiệu" });
  }
  res.json({ success: true, data: brand });
});

// @desc    Tạo thương hiệu mới (Admin)
// @route   POST /api/brands
// @access  Private/Admin
exports.createBrand = asyncHandler(async (req, res) => {
  // 1. Xác thực Joi
  const { error, value } = brandSchema.validate(req.body);
  if (error) {
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message });
  }

  const { slug } = value;

  // 2. Kiểm tra logic
  if (slug) {
    const existingSlug = await db.Brand.findOne({ where: { slug: slug } });
    if (existingSlug) {
      return res.status(400).json({ message: "Slug đã tồn tại" });
    }
  }

  // 3. Tạo
  const brand = await db.Brand.create(value); // 'value' đã 100% Tiếng Anh
  res.status(201).json({
    success: true,
    data: brand,
    message: "Tạo thương hiệu thành công",
  });
});

// @desc    Cập nhật thương hiệu (Admin)
// @route   PUT /api/brands/:id
// @access  Private/Admin
exports.updateBrand = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // 1. Xác thực Joi
  const { error, value } = updateBrandSchema.validate(req.body);
  if (error) {
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message });
  }

  const { slug } = value;

  // 2. Kiểm tra logic
  if (slug) {
    const existingSlug = await db.Brand.findOne({
      where: {
        slug: slug,
        id: { [Op.ne]: id },
      },
    });
    if (existingSlug) {
      return res.status(400).json({ message: "Slug đã tồn tại" });
    }
  }

  // 3. Cập nhật
  const [rowsUpdated, [updatedBrand]] = await db.Brand.update(value, {
    where: { id: id },
    returning: true,
  });

  if (rowsUpdated === 0) {
    return res.status(404).json({ message: "Không tìm thấy thương hiệu" });
  }

  res.json({
    success: true,
    data: updatedBrand,
    message: "Cập nhật thương hiệu thành công",
  });
});

// @desc    Xóa thương hiệu (Admin)
// @route   DELETE /api/brands/:id
// @access  Private/Admin
exports.deleteBrand = asyncHandler(async (req, res) => {
  // Kiểm tra sản phẩm (dùng db.Product)
  const hasProducts = await db.Product.findOne({
    where: {
      brand_id: req.params.id, // brand_id
      is_active: true, // is_active
    },
  });
  if (hasProducts) {
    return res.status(400).json({
      success: false,
      message:
        "Không thể xóa thương hiệu có sản phẩm. Vui lòng di chuyển sản phẩm trước.",
    });
  }

  // Soft delete (cập nhật isActive)
  const [rowsUpdated] = await db.Brand.update(
    { isActive: false },
    { where: { id: req.params.id } }
  );

  if (rowsUpdated === 0) {
    return res.status(404).json({ message: "Không tìm thấy thương hiệu" });
  }

  res.json({
    success: true,
    message: "Xóa (ẩn) thương hiệu thành công",
  });
});
