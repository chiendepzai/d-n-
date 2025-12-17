// File: src/controllers/productController.js

const db = require("../models"); // Import db (đã 100% Tiếng Anh)
const asyncHandler = require("express-async-handler");
const { Op } = require("sequelize");

// Import hàm helper từ categoryController (Tiếng Anh)
// (Đảm bảo file categoryController.js export hàm này)
let getAllDescendantIds;
try {
  getAllDescendantIds = require("./categoryController").getAllDescendantIds;
} catch (e) {
  getAllDescendantIds = async (id) => [id]; // Hàm dự phòng nếu import lỗi
  console.error(
    "Không thể import 'getAllDescendantIds' từ categoryController."
  );
}

// Import Logger (Điểm 6)
const logger = require("../config/logger");

// Import Joi validation (Điểm 3)
const {
  createProductSchema,
  updateProductSchema,
  addReviewSchema,
  createVariantSchema,
  updateVariantSchema,
  bulkUpdateProductsSchema,
} = require("../validation/productValidation");

// ===============================================
// HÀM HỖ TRỢ (ĐÃ CẬP NHẬT LOGIC GIÁ)
// ===============================================
/**
 * Tự động tìm giá bán (price) thấp nhất của các biến thể
 * và cập nhật 'display_price' (giá hiển thị)
 * và 'original_price' (giá gốc) của sản phẩm cha.
 */
const updateProductDisplayPrice = async (productId) => {
  try {
    // 1. Tìm biến thể có giá bán (price) thấp nhất
    const cheapestVariant = await db.Variant.findOne({
      where: { product_id: productId },
      order: [["price", "ASC"]], // Tìm giá rẻ nhất
      limit: 1,
    });

    let newDisplayPrice = 0;
    let newOriginalPrice = null;

    if (cheapestVariant) {
      newDisplayPrice = cheapestVariant.price;
      // Lấy giá gốc của biến thể rẻ nhất đó
      newOriginalPrice = cheapestVariant.original_price || null;
    }

    // 2. Cập nhật bảng Product cha
    await db.Product.update(
      {
        display_price: newDisplayPrice,
        original_price: newOriginalPrice, // Cập nhật cả giá gốc
      },
      { where: { id: productId } }
    );
  } catch (error) {
    logger.error(`Lỗi khi cập nhật display_price cho SP ${productId}:`, error);
  }
};
// Export hàm này để services/controllers khác (nếu có) có thể dùng
exports.updateProductDisplayPrice = updateProductDisplayPrice;

// ===============================================
// CONTROLLERS (100% Tiếng Anh, Lỗi Tiếng Việt)
// ===============================================

/**
 * @desc    Lấy tất cả sản phẩm (có filter, sort, pagination)
 * @route   GET /api/products
 * @access  Public
 */
exports.getProducts = asyncHandler(async (req, res) => {
  const {
    category,
    minPrice,
    maxPrice,
    sizes,
    colors,
    search,
    sort = "newest",
    page = 1,
    limit = 12,
    isFeatured,
    brands,
  } = req.query;

  let whereClause = { is_active: true };
  let includeClause = [
    { model: db.Category, as: "category" },
    { model: db.Brand, as: "brand" },
    { model: db.ProductImage, as: "images" },
  ];
  // Include 'variants' để lọc theo size/color
  let variantInclude = {
    model: db.Variant,
    as: "variants",
    required: false,
    include: [],
  };

  // Filter theo category (bao gồm cả danh mục con)
  if (category) {
    let categoryDoc;
    // Tìm bằng ID (nếu là số) hoặc Slug (nếu là chữ)
    if (!isNaN(category)) {
      categoryDoc = await db.Category.findByPk(category);
    } else {
      categoryDoc = await db.Category.findOne({ where: { slug: category } });
    }
    if (categoryDoc) {
      const descendants = await getAllDescendantIds(categoryDoc.id);
      whereClause.category_id = { [Op.in]: [categoryDoc.id, ...descendants] };
    }
  }

  // Filter theo giá (dùng 'display_price' đã tối ưu)
  if (minPrice || maxPrice) {
    whereClause.display_price = {};
    if (minPrice) whereClause.display_price[Op.gte] = Number(minPrice);
    if (maxPrice) whereClause.display_price[Op.lte] = Number(maxPrice);
  }

  // Filter theo size (phải JOIN bảng 'variants' và 'sizes')
  if (sizes) {
    const sizeArray = Array.isArray(sizes) ? sizes : [sizes];
    variantInclude.include.push({
      model: db.Size,
      as: "size",
      where: { name: { [Op.in]: sizeArray } },
      required: true,
    });
    variantInclude.required = true; // INNER JOIN
  }

  // Filter theo color
  if (colors) {
    const colorArray = Array.isArray(colors) ? colors : [colors];
    variantInclude.include.push({
      model: db.Color,
      as: "color",
      where: { name: { [Op.in]: colorArray } },
      required: true,
    });
    variantInclude.required = true; // INNER JOIN
  }

  includeClause.push(variantInclude);

  // Filter theo brand
  if (brands) {
    const brandArray = Array.isArray(brands) ? brands : [brands];
    whereClause.brand_id = { [Op.in]: brandArray };
  }

  // Filter theo 'is_featured'
  if (isFeatured === "true") {
    whereClause.is_featured = true;
  }

  // Filter theo 'search'
  if (search) {
    whereClause[Op.or] = [
      { name: { [Op.like]: `%${search}%` } },
      { description_short: { [Op.like]: `%${search}%` } },
    ];
  }

  // Sorting (Sử dụng các cột "Anh hóa" mới)
  let sortOption = [];
  switch (sort) {
    case "price-asc":
      sortOption = [["display_price", "ASC"]];
      break;
    case "price-desc":
      sortOption = [["display_price", "DESC"]];
      break;
    case "popular":
      sortOption = [["sold_count", "DESC"]];
      break;
    case "newest":
    default:
      sortOption = [["created_at", "DESC"]];
      break;
  }

  // Pagination
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const offset = (pageNum - 1) * limitNum;

  // Execute query
  const { count, rows } = await db.Product.findAndCountAll({
    where: whereClause,
    include: includeClause,
    order: sortOption,
    offset: offset,
    limit: limitNum,
    distinct: true, // Quan trọng khi dùng include 'required: true'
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

/**
 * @desc    Lấy chi tiết sản phẩm
 * @route   GET /api/products/:id
 * @access  Public
 */
exports.getProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const product = await db.Product.findOne({
    where: {
      [Op.or]: [{ id: id }, { slug: id }],
      is_active: true,
    },
    include: [
      { model: db.Category, as: "category" },
      { model: db.Brand, as: "brand" },
      { model: db.ProductImage, as: "images", order: [["is_default", "DESC"]] },
      {
        model: db.Variant,
        as: "variants",
        include: [
          { model: db.Color, as: "color" },
          { model: db.Size, as: "size" },
        ],
      },
      {
        model: db.Review,
        as: "reviews",
        include: [
          { model: db.User, as: "user", attributes: ["name", "email"] },
        ],
      },
    ],
  });

  if (!product) {
    return res.status(404).json({ message: "Không tìm thấy sản phẩm" });
  }

  const productData = product.toJSON();
  if (product.category) {
    try {
      productData.categoryBreadcrumb = await getBreadcrumbRecursive(
        product.category.id
      );
    } catch (e) {
      logger.warn(
        `Không thể tạo breadcrumb cho category ID ${product.category.id}`,
        e.message
      );
      productData.categoryBreadcrumb = [];
    }
  }

  res.json({ success: true, data: productData });
});

/**
 * @desc    Tạo sản phẩm mới (Kèm xử lý ảnh)
 * @route   POST /api/products
 * @access  Private/Admin
 */
exports.createProduct = asyncHandler(async (req, res) => {
  const t = await db.sequelize.transaction();

  try {
    // Helper tạo đường dẫn ảnh
    const getPath = (filename) => `/public/uploads/${filename}`;
    const thumbnailFile =
      req.files && req.files["thumbnail"] ? req.files["thumbnail"][0] : null;
    const galleryFiles =
      req.files && req.files["images"] ? req.files["images"] : [];

    // 1. Lấy dữ liệu Variants từ Form (Gửi dạng JSON string)
    let variantsData = [];
    if (req.body.variants) {
      try {
        variantsData = JSON.parse(req.body.variants);
      } catch (e) {
        console.error("Lỗi parse variants:", e);
      }
    }

    // Lấy các trường thông tin chung
    const {
      name,
      slug,
      description_long,
      description_short,
      category_id,
      brand_id,
      is_active,
      is_featured,
      // Lưu ý: price, original_price, stock_quantity ở đây chỉ dùng cho trường hợp tạo mặc định
    } = req.body;

    // 2. Tạo Product cha (Tạm để giá = 0, sẽ update sau khi có biến thể)
    const product = await db.Product.create(
      {
        name,
        slug,
        description_long,
        description_short,
        category_id,
        brand_id,
        // Xử lý boolean từ formData (đôi khi gửi lên là chuỗi "true"/"false")
        is_active: is_active === "true" || is_active === true,
        is_featured: is_featured === "true" || is_featured === true,
        display_price: 0,
        original_price: 0,
        created_at: new Date(),
        thumbnail: thumbnailFile ? getPath(thumbnailFile.filename) : null,
      },
      { transaction: t }
    );

    // 3. Lưu Gallery ảnh (nếu có)
    if (galleryFiles.length > 0) {
      const imageRecords = galleryFiles.map((file) => ({
        product_id: product.id,
        image_url: getPath(file.filename),
      }));
      await db.ProductImage.bulkCreate(imageRecords, { transaction: t });
    }

    // 4. XỬ LÝ BIẾN THỂ (LOGIC HYBRID)
    if (variantsData.length > 0) {
      // TRƯỜNG HỢP A: Người dùng CÓ nhập danh sách biến thể thủ công
      const variantsToCreate = variantsData.map((v) => ({
        product_id: product.id,
        size_id: v.size_id || null,
        color_id: v.color_id || null,
        price: Number(v.price), // Giá hiển thị của biến thể
        original_price: v.original_price ? Number(v.original_price) : null,
        stock_quantity: v.stock_quantity ? Number(v.stock_quantity) : 0,
        sold_count: 0,
      }));
      await db.Variant.bulkCreate(variantsToCreate, { transaction: t });
    } else {
      // TRƯỜNG HỢP B: Không nhập biến thể -> Tạo mặc định (Fallback)

      // Lấy giá và kho từ body (Ép kiểu Number để đảm bảo an toàn dữ liệu)
      const defaultPrice = Number(req.body.price);
      const defaultOriginal = req.body.original_price
        ? Number(req.body.original_price)
        : null;
      const defaultStock = Number(req.body.stock_quantity);

      // Kiểm tra lại: Nếu số không hợp lệ (NaN) thì gán bằng 0 để không lỗi DB
      const finalPrice = isNaN(defaultPrice) ? 0 : defaultPrice;
      const finalStock = isNaN(defaultStock) ? 0 : defaultStock;

      // Tìm Size/Màu mặc định (Size: M, Màu: White)
      // Nếu không tìm thấy M hoặc White, hệ thống sẽ lấy size/màu đầu tiên tìm thấy để không bị lỗi null
      let defaultSize = await db.Size.findOne({
        where: { name: "M" },
        transaction: t,
      });
      if (!defaultSize) defaultSize = await db.Size.findOne({ transaction: t });

      let defaultColor = await db.Color.findOne({
        where: { name: "White" },
        transaction: t,
      });
      if (!defaultColor)
        defaultColor = await db.Color.findOne({ transaction: t });

      // Tạo biến thể mặc định vào Database
      await db.Variant.create(
        {
          product_id: product.id,
          size_id: defaultSize ? defaultSize.id : null,
          color_id: defaultColor ? defaultColor.id : null,
          price: finalPrice, // <-- Giá bán chuẩn lấy từ form
          original_price: defaultOriginal, // <-- Giá gốc chuẩn lấy từ form
          stock_quantity: finalStock, // <-- Tồn kho chuẩn lấy từ form
          sold_count: 0,
        },
        { transaction: t }
      );
    }

    await t.commit(); // Lưu tất cả vào DB thành công

    // 5. ĐỒNG BỘ GIÁ & SỐ LƯỢNG CHO PRODUCT CHA
    // (Hàm syncProductStats sẽ tự động tìm giá thấp nhất trong các biến thể vừa tạo để update cho Product)
    await exports.updateProductDisplayPrice(product.id);
    // Lưu ý: Đảm bảo hàm updateProductDisplayPrice (hoặc syncProductStats) đã được export và viết đúng logic tìm min price

    res.status(201).json({
      success: true,
      data: product,
      message: "Tạo sản phẩm thành công",
    });
  } catch (error) {
    await t.rollback(); // Nếu lỗi thì hoàn tác, không lưu rác
    console.error("Lỗi tạo sản phẩm:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Lỗi server khi tạo sản phẩm",
    });
  }
});

/**
 * @desc    Cập nhật sản phẩm (Kèm thay đổi ảnh)
 * @route   PUT /api/products/:id
 * @access  Private/Admin
 */
exports.updateProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { error, value } = updateProductSchema.validate(req.body);
  if (error)
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message });

  const product = await db.Product.findByPk(id);
  if (!product)
    return res.status(404).json({ message: "Không tìm thấy sản phẩm" });

  let updateData = { ...value };

  // A. Nếu upload Thumbnail mới -> Update cột thumbnail bảng Products
  if (req.files && req.files["thumbnail"]) {
    const newFile = req.files["thumbnail"][0];
    updateData.thumbnail = `/public/uploads/${newFile.filename}`;
  }

  // B. Nếu upload thêm Gallery -> Insert thêm vào bảng ProductImage
  if (req.files && req.files["images"]) {
    const newGalleryFiles = req.files["images"];
    const imageRecords = newGalleryFiles.map((file) => ({
      product_id: id,
      image_url: `/public/uploads/${file.filename}`,
    }));
    await db.ProductImage.bulkCreate(imageRecords);
  }

  // Cập nhật thông tin text
  await product.update(updateData);

  res.json({ success: true, message: "Cập nhật thành công" });
});

/**
 * @desc    Xóa sản phẩm (soft delete)
 * @route   DELETE /api/products/:id
 * @access  Private/Admin
 */
exports.deleteProduct = asyncHandler(async (req, res) => {
  const [rowsUpdated] = await db.Product.update(
    { is_active: false },
    { where: { id: req.params.id } }
  );
  if (rowsUpdated === 0) {
    return res.status(404).json({ message: "Không tìm thấy sản phẩm" });
  }
  res.json({ success: true, message: "Xóa sản phẩm thành công (đã ẩn)" });
});

exports.deleteProductImage = asyncHandler(async (req, res) => {
  const { imageId } = req.params;

  // 1. Tìm ảnh trong DB
  const image = await db.ProductImage.findByPk(imageId);
  if (!image) {
    return res.status(404).json({ message: "Hình ảnh không tồn tại" });
  }

  // 2. Xóa file vật lý (ĐÃ BẬT TÍNH NĂNG NÀY)
  const fs = require("fs");
  const path = require("path");

  // image.image_url ví dụ: "/public/uploads/abc.jpg"
  // Ta cần chuyển thành đường dẫn tuyệt đối của hệ thống: "C:\Project\src\..\public\uploads\abc.jpg"

  // Lưu ý: path.join(__dirname, '..', '..') để lùi từ 'controllers' ra thư mục gốc
  // Sau đó nối với phần đường dẫn trong DB (bỏ dấu / đầu tiên nếu có)

  const relativePath = image.image_url.startsWith("/")
    ? image.image_url.slice(1)
    : image.image_url;
  const filePath = path.join(__dirname, "../../", relativePath);

  console.log("Đang xóa file tại:", filePath); // Debug để xem đường dẫn đúng chưa

  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath); // Xóa file
    } else {
      console.warn("File không tồn tại trên ổ cứng:", filePath);
    }
  } catch (err) {
    console.error("Lỗi khi xóa file:", err);
    // Vẫn cho phép xóa trong DB dù xóa file lỗi
  }

  // 3. Xóa record trong DB
  await image.destroy();

  res.json({ success: true, message: "Đã xóa hình ảnh vĩnh viễn" });
});

/**
 * @desc    Kiểm tra trùng lặp (Tên sản phẩm & Hình ảnh)
 * @route   POST /api/products/check-existence
 * @access  Private/Admin
 */
exports.checkExistence = asyncHandler(async (req, res) => {
  const { name, imageNames, excludeId } = req.body;
  const result = {
    nameExists: false,
    suggestedName: "",
    imageWarnings: [],
  };

  // 1. Kiểm tra Tên sản phẩm (Giữ nguyên logic cũ)
  if (name) {
    const lowerName = name.toLowerCase().trim();
    const similarProducts = await db.Product.findAll({
      where: {
        ...excludeCondition, // Thêm điều kiện loại trừ
        [Op.and]: [
          db.sequelize.where(
            db.sequelize.fn("LOWER", db.sequelize.col("name")),
            { [Op.like]: `${lowerName}%` }
          ),
        ],
      },
      attributes: ["name"],
    });

    const exactMatch = similarProducts.find(
      (p) => p.name.toLowerCase() === lowerName
    );

    if (exactMatch) {
      result.nameExists = true;
      let counter = 2;
      const existingNamesLower = new Set(
        similarProducts.map((p) => p.name.toLowerCase())
      );
      let nextNameCandidate = `${name.trim()} - ${counter}`;
      while (existingNamesLower.has(nextNameCandidate.toLowerCase())) {
        counter++;
        nextNameCandidate = `${name.trim()} - ${counter}`;
      }
      result.suggestedName = nextNameCandidate;
    }
  }

  // 2. Kiểm tra Hình ảnh (LOGIC MỚI: LÀM SẠCH TÊN FILE TRƯỚC KHI TÌM)
  if (imageNames && imageNames.length > 0) {
    for (const fileName of imageNames) {
      // --- BƯỚC QUAN TRỌNG: Làm sạch tên file giống hệt uploadMiddleware ---
      // 1. Chữ thường
      // 2. Thay khoảng trắng bằng gạch ngang
      // 3. Bỏ ký tự đặc biệt (chỉ giữ lại a-z, 0-9, dấu chấm, gạch ngang)
      const sanitizedFileName = fileName
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-.]/g, "");

      // Xây dựng điều kiện tìm kiếm:
      // Tìm chính xác phần đuôi đã được làm sạch (kèm dấu - phía trước do timestamp)
      const searchCondition = {
        [Op.like]: `%-${sanitizedFileName}`,
      };

      // A. Tìm trong Gallery
      const imageInGallery = await db.ProductImage.findOne({
        where: {
          image_url: searchCondition,
        },
        include: [
          {
            model: db.Product,
            as: "product",
            attributes: ["name"],
            where: excludeId ? { id: { [Op.ne]: excludeId } } : {},
          },
        ],
      });

      if (imageInGallery && imageInGallery.product) {
        result.imageWarnings.push({
          file: fileName, // Trả về tên gốc để frontend dễ hiển thị
          productName: imageInGallery.product.name,
          type: "gallery",
        });
        continue;
      }

      // B. Tìm trong Thumbnail
      const productWithThumb = await db.Product.findOne({
        where: {
          thumbnail: searchCondition,
          ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}), // <--- Loại trừ ở đây
        },
        attributes: ["name"],
      });

      if (productWithThumb) {
        result.imageWarnings.push({
          file: fileName,
          productName: productWithThumb.name,
          type: "thumbnail",
        });
      }
    }
  }

  res.json({ success: true, data: result });
});

/**
 * @desc    Thêm/Cập nhật review
 * @route   POST /api/products/:id/reviews
 * @access  Private
 */
exports.addReview = asyncHandler(async (req, res) => {
  const { error, value } = addReviewSchema.validate(req.body);
  if (error) {
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message });
  }

  const { rating, comment } = value;
  const productId = req.params.id;
  const userId = req.user.id;

  // Kiểm tra xem đã mua hàng chưa
  const purchasedItem = await db.Order.findOne({
    where: { user_id: userId, status: "delivered" },
    include: [
      {
        model: db.OrderItem,
        as: "items",
        where: { product_id: productId },
        required: true,
      },
    ],
  });

  if (!purchasedItem) {
    return res
      .status(403)
      .json({ message: "Bạn chỉ có thể đánh giá sản phẩm đã mua" });
  }

  // Tìm hoặc tạo đánh giá
  const [review, created] = await db.Review.findOrCreate({
    where: { product_id: productId, user_id: userId },
    defaults: {
      rating: rating,
      comment: comment,
      is_visible: true,
      created_at: new Date(),
    },
  });

  if (!created) {
    // Nếu đã review -> Cập nhật
    await review.update({ rating, comment, created_at: new Date() });
  }
  res
    .status(201)
    .json({ success: true, data: review, message: "Gửi đánh giá thành công" });
});

/**
 * @desc    Lấy sản phẩm liên quan
 * @route   GET /api/products/:id/related
 * @access  Public
 */
exports.getRelatedProducts = asyncHandler(async (req, res) => {
  const product = await db.Product.findByPk(req.params.id);
  if (!product) {
    return res
      .status(404)
      .json({ success: false, message: "Không tìm thấy sản phẩm" });
  }

  const relatedProducts = await db.Product.findAll({
    where: {
      [Op.or]: [
        { category_id: product.category_id },
        { brand_id: product.brand_id },
      ],
      id: { [Op.ne]: product.id },
      is_active: true,
    },
    limit: 8,
    include: ["images", "brand"],
  });
  res.json({ success: true, data: relatedProducts });
});

/**
 * @desc    Cập nhật hàng loạt sản phẩm
 * @route   PATCH /api/products/bulk-update
 * @access  Private(Admin)
 */
exports.bulkUpdateProducts = asyncHandler(async (req, res) => {
  const { error, value } = bulkUpdateProductsSchema.validate(req.body);
  if (error) {
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message });
  }

  const { productIds, updates } = value;

  const [rowsUpdated] = await db.Product.update(updates, {
    // 'updates' đã được Joi lọc
    where: { id: { [Op.in]: productIds } },
  });
  res
    .status(200)
    .json({ success: true, message: `Đã cập nhật ${rowsUpdated} sản phẩm.` });
});

/**
 * @desc    Xóa hàng loạt sản phẩm (Soft Delete)
 * @route   DELETE /api/products/bulk-delete
 * @access  Private(Admin)
 */
exports.bulkDeleteProducts = asyncHandler(async (req, res) => {
  const { productIds } = req.body;
  if (!productIds || productIds.length === 0) {
    return res.status(400).json({ message: "Vui lòng cung cấp 'productIds'" });
  }

  const [rowsUpdated] = await db.Product.update(
    { is_active: false }, // Soft delete
    { where: { id: { [Op.in]: productIds } } }
  );
  res
    .status(200)
    .json({ success: true, message: `Đã ẩn ${rowsUpdated} sản phẩm.` });
});

// ===============================================
// === QUẢN LÝ BIẾN THỂ (ĐÃ SỬA) ===
// ===============================================

/**
 * @desc    Tạo biến thể mới
 * @route   POST /api/products/variants
 * @access  Private/Admin
 */
exports.createVariant = asyncHandler(async (req, res) => {
  const { error, value } = createVariantSchema.validate(req.body);
  if (error) {
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message });
  }

  const {
    product_id,
    size_id,
    color_id,
    price,
    original_price,
    stock_quantity,
  } = value;

  const variant = await db.Variant.create({
    product_id,
    size_id,
    color_id,
    price,
    original_price: original_price || null,
    stock_quantity,
  });

  // Cập nhật giá SP cha (Rất quan trọng)
  await updateProductDisplayPrice(product_id);

  res.status(201).json({ success: true, data: variant });
});

/**
 * @desc    Cập nhật biến thể
 * @route   PUT /api/products/variants/:id
 * @access  Private/Admin
 */
exports.updateVariant = asyncHandler(async (req, res) => {
  const { id } = req.params; // ID của biến thể

  const { error, value } = updateVariantSchema.validate(req.body);
  if (error) {
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message });
  }

  const variant = await db.Variant.findByPk(id);
  if (!variant) {
    return res
      .status(404)
      .json({ success: false, message: "Không tìm thấy biến thể" });
  }

  // 'value' đã chứa 'price', 'original_price', 'stock_quantity'
  await variant.update(value);

  // Cập nhật giá SP cha (Rất quan trọng)
  await updateProductDisplayPrice(variant.product_id);

  res.json({
    success: true,
    data: variant,
    message: "Cập nhật biến thể thành công",
  });
});

/**
 * @desc    Xóa biến thể
 * @route   DELETE /api/products/variants/:id
 * @access  Private/Admin
 */
exports.deleteVariant = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const variant = await db.Variant.findByPk(id);
  if (!variant) {
    return res
      .status(404)
      .json({ success: false, message: "Không tìm thấy biến thể" });
  }
  const productId = variant.product_id; // Lấy ID cha trước khi xóa

  await variant.destroy();

  // Cập nhật giá SP cha (Rất quan trọng)
  await updateProductDisplayPrice(productId);

  res.json({ success: true, message: "Đã xóa biến thể" });
});

// ===============================================
// Hàm getBreadcrumbRecursive
// ===============================================

/**
 * Sử dụng Raw SQL với Recursive CTE để lấy toàn bộ cha trong 1 lần query
 * Nhanh gấp N lần so với vòng lặp while
 */
const getBreadcrumbRecursive = async (categoryId) => {
  if (!categoryId) return [];

  try {
    // Câu lệnh SQL đệ quy
    const query = `
      WITH RECURSIVE CategoryTree AS (
        -- 1. Chọn danh mục bắt đầu (con thấp nhất)
        SELECT id, name, slug, parent_id, 0 as level
        FROM Categories
        WHERE id = :startId
        
        UNION ALL
        
        -- 2. Đệ quy tìm cha của nó
        SELECT c.id, c.name, c.slug, c.parent_id, ct.level + 1
        FROM Categories c
        INNER JOIN CategoryTree ct ON c.id = ct.parent_id
      )
      SELECT * FROM CategoryTree ORDER BY level DESC;
    `;

    // Thực thi query thông qua Sequelize
    const breadcrumbs = await db.sequelize.query(query, {
      replacements: { startId: categoryId },
      type: db.sequelize.QueryTypes.SELECT,
    });

    return breadcrumbs;
  } catch (error) {
    console.error("Lỗi lấy breadcrumb:", error);
    // Fallback: Nếu lỗi SQL (do version cũ), trả về rỗng hoặc dùng cách cũ
    return [];
  }
};

// ===============================================
// HÀM HỖ TRỢ ĐỒNG BỘ SỐ LIỆU (MỚI)
// ===============================================
/**
 * Hàm này chạy mỗi khi có đơn hàng thành công hoặc cập nhật biến thể
 * Mục đích: Tính lại tổng đã bán và giá hiển thị cho Product cha
 */
const syncProductStats = async (productId, transaction = null) => {
  try {
    // 1. Tính tổng sold_count
    const totalSold = await db.Variant.sum("sold_count", {
      where: { product_id: productId },
      transaction,
    });

    // 2. Tìm biến thể có giá bán (price) THẤP NHẤT
    const minPriceVariant = await db.Variant.findOne({
      where: { product_id: productId },
      order: [
        ["price", "ASC"], // Ưu tiên giá bán thấp nhất
        ["original_price", "ASC"], // Nếu giá bán bằng nhau, lấy cái nào giá gốc thấp hơn
      ],
      limit: 1,
      transaction,
    });

    // 3. Cập nhật ngược lại vào bảng Product
    // Nếu không có biến thể nào (minPriceVariant = null), set về 0
    await db.Product.update(
      {
        sold_count: totalSold || 0,
        display_price: minPriceVariant ? minPriceVariant.price : 0,
        original_price: minPriceVariant ? minPriceVariant.original_price : null,
      },
      {
        where: { id: productId },
        transaction,
      }
    );
  } catch (error) {
    console.error(`Lỗi đồng bộ số liệu cho Product ${productId}:`, error);
  }
};

exports.createSize = asyncHandler(async (req, res) => {
  const { name } = req.body;
  if (!name)
    return res
      .status(400)
      .json({ success: false, message: "Tên size không được để trống" });

  // Tìm hoặc tạo (để tránh trùng)
  const [size, created] = await db.Size.findOrCreate({
    where: { name: name },
    defaults: { name: name },
  });

  res.status(201).json({
    success: true,
    data: size,
    message: created ? "Đã thêm size mới" : "Size đã tồn tại",
  });
});

exports.createColor = asyncHandler(async (req, res) => {
  const { name, color_code } = req.body;
  if (!name || !color_code)
    return res
      .status(400)
      .json({ success: false, message: "Thiếu tên hoặc mã màu" });

  const [color, created] = await db.Color.findOrCreate({
    where: { name: name },
    defaults: { name, color_code },
  });

  res.status(201).json({
    success: true,
    data: color,
    message: created ? "Đã thêm màu mới" : "Màu đã tồn tại",
  });
});

/**
 * @desc    Lấy danh sách tất cả các Size
 * @route   GET /api/products/attributes/sizes
 * @access  Public (hoặc Private tùy bạn)
 */
exports.getSizes = asyncHandler(async (req, res) => {
  const sizes = await db.Size.findAll({
    order: [["id", "ASC"]], // Sắp xếp theo ID tăng dần
    // Hoặc sắp xếp theo tên: order: [['name', 'ASC']]
  });

  res.json({ success: true, data: sizes });
});

// /**
//  * @desc    Lấy danh sách tất cả các Màu
//  * @route   GET /api/products/attributes/colors
//  * @access  Public (hoặc Private tùy bạn)
//  **/
exports.getColors = asyncHandler(async (req, res) => {
  const colors = await db.Color.findAll({
    order: [["id", "ASC"]],
  });

  res.json({ success: true, data: colors });
});


// --- QUẢN LÝ THÙNG RÁC (TRASH) ---

/**
 * @desc    Lấy danh sách sản phẩm đã bị xóa mềm (ẩn)
 * @route   GET /api/products/trash/all
 */
exports.getTrashedProducts = asyncHandler(async (req, res) => {
  const products = await db.Product.findAll({
    where: { is_active: false },
    include: [
      { model: db.Category, as: "category", attributes: ["name"] },
      { model: db.Brand, as: "brand", attributes: ["name"] },
    ],
    // --- SỬA DÒNG NÀY ---
    // Cũ: order: [["updatedAt", "DESC"]]  <-- Lỗi vì không có cột này
    // Mới: order: [["id", "DESC"]]         <-- Sắp xếp theo ID giảm dần (mới nhất lên đầu)
    order: [["id", "DESC"]],
  });
  res.json({ success: true, data: products });
});

/**
 * @desc    Khôi phục sản phẩm
 * @route   PUT /api/products/:id/restore
 */
exports.restoreProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const [rowsUpdated] = await db.Product.update(
    { is_active: true },
    { where: { id } }
  );
  if (rowsUpdated === 0) {
    return res.status(404).json({ message: "Không tìm thấy sản phẩm" });
  }
  res.json({ success: true, message: "Đã khôi phục sản phẩm thành công" });
});

/**
 * @desc    Xóa vĩnh viễn sản phẩm (Xóa cả DB và Ảnh trong ổ cứng)
 * @route   DELETE /api/products/:id/force
 */
exports.forceDeleteProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const fs = require('fs');
  const path = require('path');

  const t = await db.sequelize.transaction();

  try {
    // 1. Tìm sản phẩm để lấy đường dẫn ảnh
    const product = await db.Product.findByPk(id, {
      include: [{ model: db.ProductImage, as: "images" }]
    });

    if (!product) {
      await t.rollback();
      return res.status(404).json({ message: "Sản phẩm không tồn tại" });
    }

    // 2. Xóa file Thumbnail (nếu có)
    if (product.thumbnail) {
      const thumbPath = path.join(__dirname, '../../', product.thumbnail.replace(/^\//, ''));
      if (fs.existsSync(thumbPath)) fs.unlinkSync(thumbPath);
    }

    // 3. Xóa các file trong Gallery (nếu có)
    if (product.images && product.images.length > 0) {
      product.images.forEach(img => {
        const imgPath = path.join(__dirname, '../../', img.image_url.replace(/^\//, ''));
        if (fs.existsSync(imgPath)) fs.unlinkSync(imgPath);
      });
    }

    // 4. Xóa vĩnh viễn trong Database (Các bảng con Variants/Reviews sẽ tự xóa nếu có set CASCADE, nếu không phải xóa tay)
    // Ở đây ta xóa Product, các ràng buộc DB sẽ lo phần còn lại hoặc ta xóa thủ công:
    await db.ProductImage.destroy({ where: { product_id: id }, transaction: t });
    await db.Variant.destroy({ where: { product_id: id }, transaction: t });
    await db.Product.destroy({ where: { id }, transaction: t });

    await t.commit();
    res.json({ success: true, message: "Đã xóa vĩnh viễn sản phẩm và hình ảnh" });

  } catch (error) {
    await t.rollback();
    console.error("Lỗi xóa vĩnh viễn:", error);
    res.status(500).json({ message: "Lỗi khi xóa vĩnh viễn" });
  }
});