// File: src/validation/brandValidation.js
const Joi = require("joi");

/**
 * ✅ Schema kiểm tra dữ liệu khi tạo mới thương hiệu
 */
const brandSchema = Joi.object({
  name: Joi.string().min(2).max(100).required().messages({
    "string.empty": "Tên thương hiệu không được để trống",
    "string.min": "Tên thương hiệu phải có ít nhất 2 ký tự",
    "any.required": "Tên thương hiệu là bắt buộc",
  }),
  slug: Joi.string()
    .pattern(new RegExp("^[a-z0-9]+(?:-[a-z0-9]+)*$"))
    .allow(null, "")
    .messages({
      "string.pattern.base":
        "Slug không hợp lệ (chỉ chứa chữ thường, số và dấu gạch ngang)",
    }),
  image: Joi.string().uri().allow(null, "").messages({
    "string.uri": "Link hình ảnh không hợp lệ (phải là URL)",
  }),
  description: Joi.string().allow(null, ""),
  isActive: Joi.boolean().default(true),
  order: Joi.number().integer().default(0),
});

/**
 * ✅ Schema kiểm tra dữ liệu khi cập nhật thương hiệu
 */
const updateBrandSchema = Joi.object({
  name: Joi.string().min(2).max(100).messages({
    "string.min": "Tên thương hiệu phải có ít nhất 2 ký tự",
  }),
  slug: Joi.string()
    .pattern(new RegExp("^[a-z0-9]+(?:-[a-z0-9]+)*$"))
    .allow(null, "")
    .messages({
      "string.pattern.base": "Slug không hợp lệ",
    }),
  image: Joi.string().uri().allow(null, ""),
  description: Joi.string().allow(null, ""),
  isActive: Joi.boolean(),
  order: Joi.number().integer(),
})
  .min(1)
  .messages({
    // Phải có ít nhất 1 trường để cập nhật
    "object.min": "Bạn phải cung cấp ít nhất một trường để cập nhật",
  });

module.exports = {
  brandSchema,
  updateBrandSchema,
};
