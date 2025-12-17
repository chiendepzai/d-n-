const Joi = require("joi");

/**
 * 1️⃣ Validation for Add/Update Address
 */
const addressSchema = Joi.object({
  full_name: Joi.string().min(3).max(100).required().messages({
    "string.empty": "Họ tên không được để trống",
    "string.min": "Họ tên phải có ít nhất 3 ký tự",
    "any.required": "Họ tên là bắt buộc",
  }),
  phone: Joi.string()
    .pattern(
      new RegExp(
        /^(0?)(3[2-9]|5[6|8|9]|7[0|6-9]|8[0-6|8|9]|9[0-4|6-9])[0-9]{7}$/
      )
    )
    .required()
    .messages({
      "string.pattern.base": "Số điện thoại không hợp lệ",
      "string.empty": "Số điện thoại không được để trống",
      "any.required": "Số điện thoại là bắt buộc",
    }),
  city: Joi.string().optional().allow(""), // Nên để optional hoặc allow empty
  street_address: Joi.string().min(3).max(255).required().messages({
    "string.empty": "Địa chỉ chi tiết không được để trống",
    "string.min": "Địa chỉ chi tiết phải có ít nhất 10 ký tự",
    "any.required": "Địa chỉ chi tiết là bắt buộc",
  }),
  is_active: Joi.boolean().default(true).messages({
    "boolean.base": "Giá trị hiển thị phải là true hoặc false",
  }),
});

/**
 * 2️⃣ Validation for Change Password
 */
const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().required().messages({
    "string.empty": "Mật khẩu hiện tại là bắt buộc",
    "any.required": "Mật khẩu hiện tại là bắt buộc",
  }),
  newPassword: Joi.string().min(6).required().messages({
    "string.min": "Mật khẩu mới phải có ít nhất 6 ký tự",
    "string.empty": "Mật khẩu mới là bắt buộc",
    "any.required": "Mật khẩu mới là bắt buộc",
  }),
});

/**
 * 3️⃣ Validation for Update Profile
 */
const updateProfileSchema = Joi.object({
  name: Joi.string().min(3).max(100).required().messages({
    "string.empty": "Tên không được để trống",
    "string.min": "Tên phải có ít nhất 3 ký tự",
    "any.required": "Tên là bắt buộc",
  }),
  phone: Joi.string()
    .pattern(/^[0-9]{10,11}$/)
    // .optional()
    .allow("", null), // 👈 THÊM DÒNG NÀY
});

module.exports = {
  addressSchema,
  changePasswordSchema,
  updateProfileSchema,
};
