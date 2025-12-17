// File: src/controllers/promotionController.js

const db = require("../models");
const asyncHandler = require("express-async-handler");
const { Op } = require("sequelize");
const { getAllDescendantIds } = require("./categoryController");
const logger = require("../config/logger");

// Import validation schemas
const {
  createPromotionSchema,
  updatePromotionSchema,
} = require("../validation/promotionValidation");

// ===============================================
// HÀM HỖ TRỢ (Đã "Anh hóa" 100%)
// ===============================================

/**
 * Tìm KM tốt nhất cho 1 sản phẩm
 */
const getBestPromotionForProduct = async (product) => {
  if (!product) return null;
  const now = new Date();

  const promotions = await db.Promotion.findAll({
    // db.Promotion
    where: {
      isActive: true,
      start_date: { [Op.lte]: now }, // start_date, end_date
      end_date: { [Op.gte]: now },
    },
    include: [
      { model: db.Product, as: "products", attributes: ["id"] }, // as 'products'
      { model: db.Category, as: "categories", attributes: ["id"] }, // as 'categories'
      { model: db.Brand, as: "brands", attributes: ["id"] },
    ],
  });

  // Lọc theo ưu tiên
  let bestPromotion = promotions.find(
    (p) => p.type === "product" && p.products.some((sp) => sp.id == product.id)
  );
  if (!bestPromotion) {
    bestPromotion = promotions.find(
      (p) =>
        p.type === "category" &&
        p.categories.some((c) => c.id == product.category_id)
    );
  }
  if (!bestPromotion) {
    bestPromotion = promotions.find(
      (p) =>
        p.type === "brand" && p.brands.some((b) => b.id == product.brand_id)
    );
  }
  if (!bestPromotion) {
    bestPromotion = promotions.find((p) => p.type === "all");
  }

  return bestPromotion || null;
};

/**
 * Tính giá giảm
 */
const calculateDiscountedPrice = (originalPrice, promotion) => {
  if (!promotion) return originalPrice;
  let discountedPrice = originalPrice;
  if (promotion.discount_type === "percentage") {
    discountedPrice =
      originalPrice - (originalPrice * promotion.discount_value) / 100;
  } else {
    discountedPrice = originalPrice - promotion.discount_value;
  }
  return Math.round(Math.max(0, discountedPrice));
};

// ===============================================
// CONTROLLERS (Đã "Anh hóa" 100%)
// ===============================================

// @desc    Lấy tất cả khuyến mãi đang hoạt động
// @route   GET /api/promotions/active
// @access  Public
exports.getActivePromotions = asyncHandler(async (req, res) => {
  const now = new Date();
  const promotions = await db.Promotion.findAll({
    where: {
      isActive: true, // (Đã map field trong Model)
      start_date: { [Op.lte]: now },
      end_date: { [Op.gte]: now },
    },
    include: [
      {
        model: db.Product,
        as: "products",
        attributes: ["name", "slug"],
        through: { attributes: [] }, // <--- QUAN TRỌNG: Bỏ qua bảng trung gian
      },
      {
        model: db.Category,
        as: "categories",
        attributes: ["name", "slug"],
        through: { attributes: [] }, // <--- QUAN TRỌNG
      },
      {
        model: db.Brand,
        as: "brands",
        attributes: ["name", "slug"],
        through: { attributes: [] }, // <--- QUAN TRỌNG
      },
    ],
    order: [["end_date", "ASC"]],
  });
  res.json({ success: true, count: promotions.length, data: promotions });
});

// @desc    Lấy khuyến mãi cho sản phẩm cụ thể
// @route   GET /api/promotions/product/:productId
// @access  Public
exports.getPromotionForProduct = asyncHandler(async (req, res) => {
  const product = await db.Product.findByPk(req.params.productId);
  if (!product) {
    return res.status(404).json({ message: "Không tìm thấy sản phẩm" });
  }

  const promotion = await getBestPromotionForProduct(product);

  if (!promotion) {
    return res.json({
      success: true,
      data: null,
      message: "Không có khuyến mãi",
    });
  }

  const originalPrice = product.display_price;
  const discountedPrice = calculateDiscountedPrice(originalPrice, promotion);

  res.json({
    success: true,
    data: {
      promotion: {
        id: promotion.id,
        name: promotion.name,
        description: promotion.description,
        discountType: promotion.discount_type,
        discountValue: promotion.discount_value,
      },
      originalPrice,
      discountedPrice,
      discountAmount: originalPrice - discountedPrice,
      savePercent:
        originalPrice > 0
          ? Math.round(
              ((originalPrice - discountedPrice) / originalPrice) * 100
            )
          : 0,
    },
  });
});

// @desc    Lấy sản phẩm đang khuyến mãi
// @route   GET /api/promotions/products
// @access  Public
exports.getPromotionProducts = asyncHandler(async (req, res) => {
  const { page = 1, limit = 12 } = req.query;
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;
  const now = new Date();

  // 1. Lấy các khuyến mãi đang chạy
  const activePromotions = await db.Promotion.findAll({
    where: {
      isActive: true, // Đã map field 'is_active' trong Model
      start_date: { [Op.lte]: now },
      end_date: { [Op.gte]: now },
    },
    include: [
      {
        model: db.Product,
        as: "products",
        attributes: ["id"],
        through: { attributes: [] }, // <--- QUAN TRỌNG: Bỏ qua bảng trung gian để tránh lỗi SQL
      },
      {
        model: db.Category,
        as: "categories",
        attributes: ["id"],
        through: { attributes: [] }, // <--- QUAN TRỌNG
      },
      {
        model: db.Brand,
        as: "brands",
        attributes: ["id"],
        through: { attributes: [] }, // <--- QUAN TRỌNG
      },
    ],
  });

  if (activePromotions.length === 0) {
    return res.json({ success: true, data: [], pagination: { total: 0 } });
  }

  // 2. Lọc ra danh sách ID sản phẩm/Category/Brand được giảm giá
  let productWhere = { [Op.or]: [], is_active: true };
  let categoryIds = [];
  let brandIds = [];
  let productIds = [];
  let hasAllPromo = false; // Cờ đánh dấu có khuyến mãi "Toàn shop"

  activePromotions.forEach((promo) => {
    if (promo.type === "all") hasAllPromo = true;

    // Kiểm tra null/undefined trước khi map
    if (promo.type === "product" && promo.products) {
      productIds.push(...promo.products.map((p) => p.id));
    }
    if (promo.type === "category" && promo.categories) {
      categoryIds.push(...promo.categories.map((c) => c.id));
    }
    if (promo.type === "brand" && promo.brands) {
      brandIds.push(...promo.brands.map((b) => b.id));
    }
  });

  // 3. Xây dựng điều kiện WHERE cho bảng Product
  if (hasAllPromo) {
    // Nếu có KM toàn shop, lấy tất cả sản phẩm active
    productWhere = { is_active: true };
  } else {
    // Nếu không, chỉ lấy sản phẩm khớp điều kiện
    if (productIds.length > 0) {
      productWhere[Op.or].push({ id: { [Op.in]: productIds } });
    }
    if (brandIds.length > 0) {
      productWhere[Op.or].push({ brand_id: { [Op.in]: brandIds } });
    }

    if (categoryIds.length > 0) {
      // Tìm cả các danh mục con (đệ quy)
      let allCategoryIds = [...categoryIds];
      // Lưu ý: Đảm bảo hàm getAllDescendantIds đã được import ở đầu file
      for (const catId of categoryIds) {
        const descendantIds = await getAllDescendantIds(catId);
        allCategoryIds.push(...descendantIds);
      }
      // Loại bỏ trùng lặp
      productWhere[Op.or].push({
        category_id: { [Op.in]: [...new Set(allCategoryIds)] },
      });
    }

    // Nếu không có điều kiện nào hợp lệ -> Trả về rỗng
    if (productWhere[Op.or].length === 0) {
      return res.json({ success: true, data: [], pagination: { total: 0 } });
    }
  }

  // 4. Query Database lấy sản phẩm thật
  const { count, rows } = await db.Product.findAndCountAll({
    where: productWhere,
    include: [
      { model: db.Brand, as: "brand" },
      { model: db.ProductImage, as: "images" },
    ],
    offset: offset,
    limit: limitNum,
    distinct: true, // Quan trọng để đếm đúng khi include 1-N
  });

  // 5. Tính giá sau giảm cho từng sản phẩm
  const productsWithPromo = [];
  for (let product of rows) {
    // Tìm KM tốt nhất cho sản phẩm này
    const promotion = await getBestPromotionForProduct(product);

    // Tính giá
    const discountedPrice = calculateDiscountedPrice(
      product.display_price,
      promotion
    );

    const productData = product.toJSON();

    // Nếu có KM, gắn thêm object 'promotion' vào để Frontend hiển thị
    if (promotion) {
      productData.promotion = {
        id: promotion.id,
        name: promotion.name,
        originalPrice: product.display_price,
        discountedPrice: discountedPrice,
        savePercent:
          product.display_price > 0
            ? Math.round(
                ((product.display_price - discountedPrice) /
                  product.display_price) *
                  100
              )
            : 0,
      };
    }
    productsWithPromo.push(productData);
  }

  res.json({
    success: true,
    data: productsWithPromo,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total: count,
      totalPages: Math.ceil(count / limitNum),
    },
  });
});

// ============ ADMIN ROUTES ============

// @desc    Tạo khuyến mãi mới (Admin)
// @route   POST /api/promotions
// @access  Private/Admin
exports.createPromotion = asyncHandler(async (req, res) => {
  // 1. Xác thực bằng Joi
  const { error, value } = createPromotionSchema.validate(req.body);
  if (error) {
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message });
  }

  const {
    // Lấy dữ liệu đã được Joi xác thực và làm sạch
    name,
    description,
    image_url,
    start_date,
    end_date,
    discount_type,
    discount_value,
    type,
    isActive,
    productIds,
    categoryIds,
    brandIds,
  } = value;

  const t = await db.sequelize.transaction();
  try {
    const promotion = await db.Promotion.create(
      {
        name,
        description,
        image_url,
        start_date,
        end_date,
        discount_type,
        discount_value,
        type,
        isActive,
      },
      { transaction: t }
    );

    // Dùng hàm set (Tiếng Anh)
    if (type === "product" && productIds)
      await promotion.setProducts(productIds, { transaction: t });
    if (type === "category" && categoryIds)
      await promotion.setCategories(categoryIds, { transaction: t });
    if (type === "brand" && brandIds)
      await promotion.setBrands(brandIds, { transaction: t });

    await t.commit();
    res.status(201).json({ success: true, data: promotion });
  } catch (error) {
    await t.rollback();
    logger.error("Lỗi tạo promotion:", error);
    res.status(400).json({ success: false, message: "Lỗi khi tạo khuyến mãi" });
  }
});

// @desc    Lấy tất cả khuyến mãi (Admin)
// @route   GET /api/promotions
// @access  Private/Admin
exports.getAllPromotions = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, isActive } = req.query;
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;
  let whereClause = {};
  if (isActive !== undefined) {
    whereClause.isActive = isActive === "true";
  }

  const { count, rows } = await db.Promotion.findAndCountAll({
    where: whereClause,
    include: [
      { model: db.Product, as: "products", attributes: ["id", "name"] },
      { model: db.Category, as: "categories", attributes: ["id", "name"] },
      { model: db.Brand, as: "brands", attributes: ["id", "name"] },
    ],
    order: [["start_date", "DESC"]],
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

// @desc    Lấy chi tiết khuyến mãi (Admin)
// @route   GET /api/promotions/:id
// @access  Private/Admin
exports.getPromotion = asyncHandler(async (req, res) => {
  const promotion = await db.Promotion.findByPk(req.params.id, {
    include: [
      { model: db.Product, as: "products", attributes: ["id", "name"] },
      { model: db.Category, as: "categories", attributes: ["id", "name"] },
      { model: db.Brand, as: "brands", attributes: ["id", "name"] },
    ],
  });
  if (!promotion) {
    return res.status(404).json({ message: "Không tìm thấy khuyến mãi" });
  }
  res.json({ success: true, data: promotion });
});

// @desc    Cập nhật khuyến mãi (Admin)
// @route   PUT /api/promotions/:id
// @access  Private/Admin
exports.updatePromotion = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // 1. Xác thực bằng Joi
  const { error, value } = updatePromotionSchema.validate(req.body);
  if (error) {
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message });
  }

  const {
    // Lấy dữ liệu đã được Joi xác thực và làm sạch
    name,
    description,
    image_url,
    start_date,
    end_date,
    discount_type,
    discount_value,
    type,
    isActive,
    productIds,
    categoryIds,
    brandIds,
  } = value;

  const t = await db.sequelize.transaction();
  try {
    const promotion = await db.Promotion.findByPk(id);
    if (!promotion) {
      await t.rollback();
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy" });
    }

    await promotion.update(
      value, // Joi value chứa tất cả các trường hợp lệ để cập nhật
      { transaction: t }
    );

    if (type === "product" && productIds)
      await promotion.setProducts(productIds, { transaction: t });
    if (type === "category" && categoryIds)
      await promotion.setCategories(categoryIds, { transaction: t });
    if (type === "brand" && brandIds)
      await promotion.setBrands(brandIds, { transaction: t });

    if (type !== "product") await promotion.setProducts([], { transaction: t });
    if (type !== "category")
      await promotion.setCategories([], { transaction: t });
    if (type !== "brand") await promotion.setBrands([], { transaction: t });

    await t.commit();
    res.json({ success: true, data: promotion });
  } catch (error) {
    await t.rollback();
    logger.error("Lỗi cập nhật promotion:", error);
    res.status(400).json({ success: false, message: "Lỗi khi cập nhật" });
  }
});

// @desc    Xóa khuyến mãi (Admin)
// @route   DELETE /api/promotions/:id
// @access  Private/Admin
exports.deletePromotion = asyncHandler(async (req, res) => {
  // Soft delete
  const [rowsUpdated] = await db.Promotion.update(
    { isActive: false },
    { where: { id: req.params.id } }
  );

  if (rowsUpdated === 0) {
    return res.status(404).json({ message: "Không tìm thấy khuyến mãi" });
  }
  res.json({ success: true, message: "Đã vô hiệu hóa khuyến mãi" });
});
