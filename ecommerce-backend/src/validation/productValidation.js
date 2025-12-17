// File: src/validation/productValidation.js
const Joi = require("joi");

const createProductSchema = Joi.object({
  name: Joi.string().min(5).max(255).required().messages({
    "string.empty": "Tên sản phẩm không được để trống",
    "string.min": "Tên sản phẩm phải có ít nhất 5 ký tự",
  }),
  category_id: Joi.number().integer().positive().required().messages({
    "any.required": "Danh mục là bắt buộc",
  }),
  brand_id: Joi.number().integer().positive().allow(null, ""), // Cho phép chuỗi rỗng nếu gửi từ form
  slug: Joi.string()
    .pattern(new RegExp("^[a-z0-9]+(?:-[a-z0-9]+)*$"))
    .allow(null, ""),
  description_long: Joi.string().allow(null, ""),
  description_short: Joi.string().allow(null, ""),
  is_active: Joi.alternatives().try(Joi.boolean(), Joi.string()).default(true),
  is_featured: Joi.alternatives()
    .try(Joi.boolean(), Joi.string())
    .default(false),

  // --- SỬA LẠI ĐOẠN NÀY ---
  // 1. Chấp nhận cả số và chuỗi (do FormData)
  // 2. Đã xóa dòng original_price bị trùng
  price: Joi.alternatives().try(Joi.number(), Joi.string()).allow(null, 0),
  original_price: Joi.alternatives()
    .try(Joi.number(), Joi.string())
    .allow(null, 0),

  // 3. QUAN TRỌNG: Thêm stock_quantity vào đây
  stock_quantity: Joi.alternatives()
    .try(Joi.number(), Joi.string())
    .allow(null, 0),

  variants: Joi.any().allow(null), // Cho phép nhận chuỗi JSON variants
});

const updateProductSchema = Joi.object({
  name: Joi.string().min(5).max(255),
  category_id: Joi.number().integer().positive(),
  brand_id: Joi.number().integer().positive().allow(null, ""),
  slug: Joi.string()
    .pattern(new RegExp("^[a-z0-9]+(?:-[a-z0-9]+)*$"))
    .allow(null, ""),
  description_long: Joi.string().allow(null, ""),
  description_short: Joi.string().allow(null, ""),
  is_active: Joi.alternatives().try(Joi.boolean(), Joi.string()),
  is_featured: Joi.alternatives().try(Joi.boolean(), Joi.string()),

  // --- SỬA LẠI ĐOẠN NÀY ---
  price: Joi.alternatives().try(Joi.number(), Joi.string()).allow(null, 0),
  original_price: Joi.alternatives()
    .try(Joi.number(), Joi.string())
    .allow(null, 0),
  stock_quantity: Joi.alternatives()
    .try(Joi.number(), Joi.string())
    .allow(null, 0), // Thêm vào update luôn

  variants: Joi.any().allow(null),
})
  .min(1)
  .messages({
    "object.min": "Bạn phải cung cấp ít nhất một trường để cập nhật",
  });

const addReviewSchema = Joi.object({
  rating: Joi.number().integer().min(1).max(5).required().messages({
    "number.min": "Đánh giá thấp nhất là 1 sao",
    "number.max": "Đánh giá cao nhất là 5 sao",
    "any.required": "Vui lòng chọn số sao",
  }),
  comment: Joi.string().min(10).max(1000).required().messages({
    "string.empty": "Bình luận không được để trống",
    "string.min": "Bình luận phải có ít nhất 10 ký tự",
  }),
});

const createVariantSchema = Joi.object({
  product_id: Joi.number().integer().positive().required().messages({
    "any.required": "ID sản phẩm là bắt buộc",
  }),
  size_id: Joi.number().integer().positive().allow(null),
  color_id: Joi.number().integer().positive().allow(null),
  price: Joi.number().min(0).required().messages({
    "number.min": "Giá không được âm",
    "any.required": "Giá là bắt buộc",
  }),
  original_price: Joi.number().min(0).allow(null),
  stock_quantity: Joi.number().integer().min(0).required().messages({
    "number.min": "Số lượng không được âm",
    "any.required": "Số lượng là bắt buộc",
  }),
});

const updateVariantSchema = Joi.object({
  price: Joi.number().min(0),
  stock_quantity: Joi.number().integer().min(0),
  original_price: Joi.number().min(0).allow(null),
})
  .min(1)
  .messages({
    "object.min":
      "Bạn phải cung cấp ít nhất một trường (giá hoặc số lượng) để cập nhật",
  });

const bulkUpdateProductsSchema = Joi.object({
  productIds: Joi.array()
    .items(Joi.number().integer().positive())
    .min(1)
    .required(),
  updates: Joi.object({
    category_id: Joi.number().integer().positive(),
    brand_id: Joi.number().integer().positive(),
    is_active: Joi.boolean(),
    is_featured: Joi.boolean(),
  })
    .min(1)
    .required(),
});

module.exports = {
  createProductSchema,
  updateProductSchema,
  addReviewSchema,
  createVariantSchema,
  updateVariantSchema,
  bulkUpdateProductsSchema,
};
