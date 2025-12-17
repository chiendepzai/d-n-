// File: src/controllers/categoryController.js

const db = require("../models"); // Import db (đã 100% Tiếng Anh)
const asyncHandler = require("express-async-handler");
const { Op } = require("sequelize");
const logger = require("../config/logger"); // (Dùng cho Điểm 6)

// Import Joi validation (đã "Anh hóa" tên biến)
const {
  createCategorySchema,
  updateCategorySchema,
} = require("../validation/categoryValidation");

// ===============================================
// HÀM HỖ TRỢ (Đã "Anh hóa" 100%)
// ===============================================

/**
 * Lấy cây danh mục (Đệ quy)
 */
const getCategoryTreeRecursive = async (parentId = null) => {
  // Dùng model 'db.Category' (thay vì DanhMuc)
  const categories = await db.Category.findAll({
    where: { parent_id: parentId }, // Cột 'parent_id'
    order: [
      ["order", "ASC"],
      ["name", "ASC"], // Cột 'name' (thay vì ten_dm)
    ],
    include: [{ model: db.Category, as: "parent" }], // as 'parent'
  });

  const categoryTree = [];
  for (let category of categories) {
    const children = await getCategoryTreeRecursive(category.id);
    const categoryJson = category.toJSON();
    if (children.length > 0) {
      categoryJson.children = children;
    }
    categoryTree.push(categoryJson);
  }
  return categoryTree;
};

/**
 * Lấy TẤT CẢ ID con cháu (Đệ quy)
 */
const getAllDescendantIds = async (categoryId) => {
  let descendants = [];
  const children = await db.Category.findAll({
    // Dùng model 'db.Category'
    where: { parent_id: categoryId },
    attributes: ["id"],
  });

  for (let child of children) {
    descendants.push(child.id);
    const grandChildrenIds = await getAllDescendantIds(child.id);
    if (grandChildrenIds.length > 0) {
      descendants.push(...grandChildrenIds);
    }
  }
  return descendants;
};
// Export hàm này để productController (Tiếng Anh) có thể dùng
exports.getAllDescendantIds = getAllDescendantIds;

/**
 * Lấy Breadcrumb (Đường dẫn) (Đệ quy)
 */
const getBreadcrumbRecursive = async (categoryId, breadcrumb = []) => {
  if (!categoryId) {
    return breadcrumb;
  }
  const category = await db.Category.findByPk(categoryId, {
    // Dùng model 'db.Category'
    attributes: ["id", "name", "slug", "parent_id"], // Cột 'name'
  });
  if (category) {
    breadcrumb.unshift({
      id: category.id,
      name: category.name, // Cột 'name'
      slug: category.slug,
    });
    await getBreadcrumbRecursive(category.parent_id, breadcrumb);
  }
  return breadcrumb;
};

// ===============================================
// CONTROLLERS (Đã "Anh hóa" 100%)
// ===============================================

// @desc    Lấy cây danh mục đầy đủ
// @route   GET /api/categories/tree
// @access  Public
exports.getCategoryTree = asyncHandler(async (req, res) => {
  const tree = await getCategoryTreeRecursive(null);
  res.json({
    success: true,
    data: tree,
  });
});

// @desc    Lấy danh mục gốc (level 0)
// @route   GET /api/categories/root
// @access  Public
exports.getRootCategories = asyncHandler(async (req, res) => {
  const categories = await db.Category.findAll({
    // Dùng model 'db.Category'
    where: { parent_id: null },
    order: [
      ["order", "ASC"],
      ["name", "ASC"], // Cột 'name'
    ],
  });
  res.json({ success: true, data: categories });
});



// @desc    Lấy tất cả danh mục (Dạng phẳng để hiển thị bảng)
// @route   GET /api/categories
exports.getCategories = asyncHandler(async (req, res) => {
  const categories = await db.Category.findAll({
    include: [
      { 
        model: db.Category, 
        as: "parent", 
        attributes: ["name"] // Lấy tên danh mục cha
      },
      {
        model: db.Product,
        as: "products",
        attributes: [] // Chỉ cần đếm số lượng
      }
    ],
    attributes: {
      include: [
        // Đếm số sản phẩm trong danh mục này
        [db.sequelize.fn("COUNT", db.sequelize.col("products.id")), "productCount"]
      ]
    },
    group: ["Category.id", "parent.id"],
    order: [["id", "DESC"]], // Mới nhất lên đầu
  });

  res.json({ success: true, data: categories });
});

// @desc    Xóa danh mục
// @route   DELETE /api/categories/:id
exports.deleteCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // 1. Kiểm tra xem có danh mục con không
  const childrenCount = await db.Category.count({ where: { parent_id: id } });
  if (childrenCount > 0) {
    return res.status(400).json({ 
      message: `Không thể xóa! Danh mục này đang chứa ${childrenCount} danh mục con.` 
    });
  }

  // 2. Kiểm tra xem có sản phẩm không
  const productCount = await db.Product.count({ where: { category_id: id } });
  if (productCount > 0) {
    return res.status(400).json({ 
      message: `Không thể xóa! Đang có ${productCount} sản phẩm thuộc danh mục này.` 
    });
  }

  // 3. Xóa
  const deleted = await db.Category.destroy({ where: { id } });
  if (!deleted) return res.status(404).json({ message: "Không tìm thấy danh mục" });

  res.json({ success: true, message: "Đã xóa danh mục thành công" });
});

// @desc    Lấy chi tiết danh mục
// @route   GET /api/categories/:id
// @access  Public
exports.getCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const category = await db.Category.findOne({
    // Dùng model 'db.Category'
    where: {
      [Op.or]: [{ id: id }, { slug: id }],
    },
    include: [
      { model: db.Category, as: "parent" },
      { model: db.Category, as: "children" },
    ],
  });

  if (!category) {
    return res.status(404).json({
      success: false,
      message: "Không tìm thấy danh mục", // <-- Lỗi Tiếng Việt
    });
  }

  const categoryData = category.toJSON();
  categoryData.breadcrumb = await getBreadcrumbRecursive(category.id);

  const descendants = await getAllDescendantIds(category.id);
  const categoryIds = [category.id, ...descendants];

  // Dùng model 'db.Product'
  categoryData.productCount = await db.Product.count({
    where: {
      category_id: { [Op.in]: categoryIds }, // Cột 'category_id'
      is_active: true, // Cột 'is_active'
    },
  });

  res.json({
    success: true,
    data: categoryData,
  });
});

// @desc    Tạo danh mục mới
// @route   POST /api/categories
// @access  Private/Admin
exports.createCategory = asyncHandler(async (req, res) => {
  // 1. Xác thực bằng Joi
  const { error, value } = createCategorySchema.validate(req.body);
  if (error) {
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message }); // Lỗi Tiếng Việt (từ Joi)
  }

  // 2. Lấy dữ liệu (tên Tiếng Anh)
  const { name, slug, parent_id, description, image, order } = value;

  if (parent_id) {
    const parentCategory = await db.Category.findByPk(parent_id); // db.Category
    if (!parentCategory) {
      return res.status(404).json({ message: "Danh mục cha không tồn tại" });
    }
  }

  if (slug) {
    const existingSlug = await db.Category.findOne({ where: { slug: slug } });
    if (existingSlug) {
      return res.status(400).json({ message: "Slug đã tồn tại" });
    }
  }

  // 3. Tạo (dùng model/cột Tiếng Anh)
  const category = await db.Category.create({
    name, // Cột 'name'
    slug,
    parent_id,
    description,
    image,
    order,
  });

  res.status(201).json({ success: true, data: category });
});

// @desc    Cập nhật danh mục
// @route   PUT /api/categories/:id
// @access  Private/Admin
exports.updateCategory = asyncHandler(async (req, res) => {
  const { id } = req.params;

  // 1. Xác thực bằng Joi
  const { error, value } = updateCategorySchema.validate(req.body);
  if (error) {
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message });
  }

  const { name, slug, parent_id, description, image, order } = value;

  // 2. Kiểm tra logic (Tiếng Anh)
  if (parent_id && parent_id.toString() === id.toString()) {
    return res.status(400).json({
      success: false,
      message: "Danh mục không thể là cha của chính nó",
    });
  }

  if (parent_id) {
    const descendants = await getAllDescendantIds(id);
    if (
      descendants.some((descId) => descId.toString() === parent_id.toString())
    ) {
      return res.status(400).json({
        success: false,
        message: "Không thể set danh mục con làm danh mục cha",
      });
    }
  }

  if (slug) {
    const existingSlug = await db.Category.findOne({
      where: {
        slug: slug,
        id: { [Op.ne]: id },
      },
    });
    if (existingSlug) {
      return res.status(400).json({ message: "Slug đã tồn tại" });
    }
  }

  // 3. Cập nhật (dùng model/cột Tiếng Anh)
  const [rowsUpdated, [updatedCategory]] = await db.Category.update(
    value, // Joi value đã khớp 100% với tên cột
    {
      where: { id: id },
      returning: true,
    }
  );

  if (rowsUpdated === 0) {
    return res.status(404).json({
      success: false,
      message: "Không tìm thấy danh mục",
    });
  }

  res.json({
    success: true,
    data: updatedCategory,
    message: "Cập nhật danh mục thành công",
  });
});

// @desc    Xóa danh mục
// @route   DELETE /api/categories/:id
// @access  Private/Admin
exports.deleteCategory = asyncHandler(async (req, res) => {
  const categoryId = req.params.id;
  const t = await db.sequelize.transaction();
  try {
    const categoryToDelete = await db.Category.findByPk(categoryId, {
      transaction: t,
    });
    if (!categoryToDelete) {
      await t.rollback();
      return res
        .status(404)
        .json({ success: false, message: "Không tìm thấy danh mục" });
    }

    const childrenCount = await db.Category.count({
      where: { parent_id: categoryId },
      transaction: t,
    });
    if (childrenCount > 0) {
      await t.rollback();
      return res.status(400).json({
        success: false,
        message: `Không thể xóa. Danh mục này đang chứa ${childrenCount} danh mục con.`,
      });
    }

    let newCategoryId;
    let moveMessage;

    if (categoryToDelete.parent_id) {
      newCategoryId = categoryToDelete.parent_id;
      moveMessage = `Đã xóa danh mục. Sản phẩm đã được đẩy lên danh mục cha.`;
    } else {
      // Đọc ID mặc định từ .env (đã làm ở Điểm 4)
      const defaultCategoryId = process.env.DEFAULT_CATEGORY_ID || 1;
      if (categoryId == defaultCategoryId) {
        await t.rollback();
        return res
          .status(400)
          .json({ success: false, message: "Không thể xóa danh mục mặc định" });
      }
      newCategoryId = defaultCategoryId;
      moveMessage = `Đã xóa danh mục. Sản phẩm đã được chuyển về danh mục mặc định.`;
    }

    // Dùng 'db.Product' và 'category_id'
    const [result] = await db.Product.update(
      { category_id: newCategoryId },
      { where: { category_id: categoryId }, transaction: t }
    );

    await db.Category.destroy({ where: { id: categoryId }, transaction: t });

    await t.commit();

    res.status(200).json({
      success: true,
      message: moveMessage,
      productsMoved: result.affectedRows,
    });
  } catch (error) {
    await t.rollback();
    logger.error("Lỗi khi xóa danh mục:", error); // Dùng logger
    res.status(500).json({
      success: false,
      message: "Lỗi khi xóa danh mục",
      error: error.message,
    });
  }
});


// @desc    Lấy Top danh mục bán chạy (Phiên bản tối ưu hiệu năng - Chỉ 2 queries)
// @route   GET /api/categories/featured
// @access  Public
exports.getFeaturedCategories = asyncHandler(async (req, res) => {
  // 1. Lấy toàn bộ danh mục (Query 1 - Rất nhẹ vì chỉ lấy ID và Parent)
  const allCategories = await db.Category.findAll({
    attributes: ['id', 'parent_id', 'name', 'slug', 'image'],
    raw: true,
  });

  // 2. Lấy tổng bán của từng category_id (Query 2 - Dùng Group By của DB)
  // Thay vì lấy từng sản phẩm, ta bảo DB cộng sẵn theo từng nhóm category_id
  const salesByCategory = await db.Product.findAll({
    attributes: [
      'category_id',
      [db.sequelize.fn('SUM', db.sequelize.col('sold_count')), 'total_sold']
    ],
    where: { is_active: true },
    group: ['category_id'],
    raw: true,
  });

  // --- BƯỚC 3: TÍNH TOÁN TRONG RAM (Tốc độ cực nhanh) ---

  // Tạo Map để tra cứu nhanh: Category ID -> Parent ID
  const parentMap = {};
  const categoryInfo = {};
  
  allCategories.forEach(cat => {
    parentMap[cat.id] = cat.parent_id;
    if (!cat.parent_id) {
        // Nếu là danh mục gốc, khởi tạo object để chứa kết quả
        categoryInfo[cat.id] = { ...cat, total_sold: 0 };
    }
  });

  // Hàm đệ quy tìm ID cha gốc (Root ID) của 1 category bất kỳ
  // Ví dụ: Áo Thun (id 5) -> Áo (id 2) -> Root (id 2)
  const findRootId = (id) => {
    if (!parentMap[id]) return id; // Nếu không có cha (hoặc cha là null), chính nó là Root
    return findRootId(parentMap[id]); // Tiếp tục tìm lên trên
  };

  // Cộng dồn doanh số vào danh mục gốc
  salesByCategory.forEach(sale => {
    const catId = sale.category_id;
    const soldCount = parseInt(sale.total_sold) || 0;

    if (soldCount > 0) {
        // Tìm xem sản phẩm này thuộc Danh mục gốc nào
        const rootId = findRootId(catId);
        
        // Nếu danh mục gốc tồn tại trong danh sách, cộng dồn vào
        if (categoryInfo[rootId]) {
            categoryInfo[rootId].total_sold += soldCount;
        }
    }
  });

  // Chuyển từ Object sang Array và Sắp xếp
  const result = Object.values(categoryInfo)
    .sort((a, b) => b.total_sold - a.total_sold) // Giảm dần
    .slice(0, 4); // Lấy top 4

  res.json({
    success: true,
    data: result,
  });
});