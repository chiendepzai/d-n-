const Joi = require("joi");

/**
 * ✅ Schema kiểm tra dữ liệu khi tạo mới danh mục
 */
const createCategorySchema = Joi.object({
  name: Joi.string().min(3).max(100).required().messages({
    "string.empty": "Tên danh mục không được để trống",
    "string.min": "Tên danh mục phải có ít nhất 3 ký tự",
    "any.required": "Tên danh mục là trường bắt buộc",
  }),

  slug: Joi.string()
    .pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .allow(null, "")
    .messages({
      "string.pattern.base":
        "Slug không hợp lệ (chỉ chứa chữ thường, số và dấu gạch ngang)",
    }),

  parent_id: Joi.number().integer().positive().allow(null).messages({
    "number.base": "ID cha phải là một số nguyên",
    "number.positive": "ID cha phải là số dương",
  }),

  description: Joi.string().allow(null, ""),

  image: Joi.string().uri().allow(null, "").messages({
    "string.uri": "Link hình ảnh không hợp lệ (phải là URL)",
  }),

  order: Joi.number().integer().default(0),
});

/**
 * ✅ Schema kiểm tra dữ liệu khi cập nhật danh mục
 * (ít nhất phải có 1 trường hợp lệ để cập nhật)
 */
const updateCategorySchema = Joi.object({
  name: Joi.string().min(3).max(100).messages({
    "string.min": "Tên danh mục phải có ít nhất 3 ký tự",
  }),

  slug: Joi.string()
    .pattern(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
    .allow(null, "")
    .messages({
      "string.pattern.base":
        "Slug không hợp lệ (chỉ chứa chữ thường, số và dấu gạch ngang)",
    }),

  parent_id: Joi.number().integer().positive().allow(null).messages({
    "number.base": "ID cha phải là một số nguyên",
    "number.positive": "ID cha phải là số dương",
  }),

  description: Joi.string().allow(null, ""),

  image: Joi.string().uri().allow(null, "").messages({
    "string.uri": "Link hình ảnh không hợp lệ (phải là URL)",
  }),

  order: Joi.number().integer(),
})
  .min(1)
  .messages({
    "object.min": "Phải có ít nhất 1 trường để cập nhật",
  });

module.exports = {
  createCategorySchema,
  updateCategorySchema,
};
