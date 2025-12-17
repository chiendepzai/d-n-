// File: src/validation/promotionValidation.js
const Joi = require("joi");

const promotionBaseSchema = {
  name: Joi.string().min(5).max(255).messages({
    "string.empty": "Tên khuyến mãi không được để trống",
    "string.min": "Tên khuyến mãi phải có ít nhất 5 ký tự",
  }),
  description: Joi.string().allow(null, ""),
  image_url: Joi.string().uri().allow(null, "").messages({
    "string.uri": "URL hình ảnh không hợp lệ",
  }),
  start_date: Joi.date().iso().messages({
    "date.base": "Ngày bắt đầu phải là ngày hợp lệ",
    "date.format": "Ngày bắt đầu phải có định dạng ISO (YYYY-MM-DD)",
  }),
  end_date: Joi.date().iso().greater(Joi.ref("start_date")).messages({
    "date.base": "Ngày kết thúc phải là ngày hợp lệ",
    "date.format": "Ngày kết thúc phải có định dạng ISO (YYYY-MM-DD)",
    "date.greater": "Ngày kết thúc phải sau ngày bắt đầu",
  }),
  discount_type: Joi.string().valid("percentage", "fixed").messages({
    "any.only": "Loại giảm giá phải là 'percentage' hoặc 'fixed'",
  }),
  discount_value: Joi.number().positive().messages({
    "number.base": "Giá trị giảm giá phải là một số",
    "number.positive": "Giá trị giảm giá phải là số dương",
  }),
  type: Joi.string().valid("all", "product", "category", "brand").messages({
    "any.only":
      "Loại khuyến mãi phải là 'all', 'product', 'category', hoặc 'brand'",
  }),
  isActive: Joi.boolean().default(true),
  productIds: Joi.array().items(Joi.number().integer().positive()).allow(null),
  categoryIds: Joi.array().items(Joi.number().integer().positive()).allow(null),
  brandIds: Joi.array().items(Joi.number().integer().positive()).allow(null),
};

const createPromotionSchema = Joi.object({
  ...promotionBaseSchema,
  name: promotionBaseSchema.name.required(),
  start_date: promotionBaseSchema.start_date.required(),
  end_date: promotionBaseSchema.end_date.required(),
  discount_type: promotionBaseSchema.discount_type.required(),
  discount_value: promotionBaseSchema.discount_value.required(),
  type: promotionBaseSchema.type.required(),
})
  .when(Joi.object({ type: "product" }).unknown(), {
    then: Joi.object({
      productIds: Joi.array()
        .items(Joi.number().integer().positive())
        .min(1)
        .required()
        .messages({
          "any.required":
            "Cần có danh sách ID sản phẩm cho loại khuyến mãi này",
          "array.min": "Cần ít nhất một ID sản phẩm",
        }),
    }),
  })
  .when(Joi.object({ type: "category" }).unknown(), {
    then: Joi.object({
      categoryIds: Joi.array()
        .items(Joi.number().integer().positive())
        .min(1)
        .required()
        .messages({
          "any.required":
            "Cần có danh sách ID danh mục cho loại khuyến mãi này",
          "array.min": "Cần ít nhất một ID danh mục",
        }),
    }),
  })
  .when(Joi.object({ type: "brand" }).unknown(), {
    then: Joi.object({
      brandIds: Joi.array()
        .items(Joi.number().integer().positive())
        .min(1)
        .required()
        .messages({
          "any.required":
            "Cần có danh sách ID thương hiệu cho loại khuyến mãi này",
          "array.min": "Cần ít nhất một ID thương hiệu",
        }),
    }),
  });

const updatePromotionSchema = Joi.object(promotionBaseSchema).min(1).messages({
  "object.min": "Phải có ít nhất một trường để cập nhật",
});

module.exports = {
  createPromotionSchema,
  updatePromotionSchema,
};
