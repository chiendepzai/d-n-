// File: src/validation/authValidation.js
const Joi = require("joi");

const registerSchema = Joi.object({
  name: Joi.string().min(3).max(100).required().messages({
    "string.empty": "Tên không được để trống",
    "string.min": "Tên phải có ít nhất 3 ký tự",
    "any.required": "Tên là trường bắt buộc",
  }),
  email: Joi.string()
    .email({ tlds: { allow: false } })
    .required()
    .messages({
      "string.empty": "Email không được để trống",
      "string.email": "Email không đúng định dạng",
      "any.required": "Email là trường bắt buộc",
    }),
  phone: Joi.string()
    .pattern(/^[0-9]{10,11}$/)
    .allow("", null) // Cho phép rỗng hoặc null
    .optional()
    .messages({
      "string.pattern.base": "Số điện thoại không hợp lệ",
    }),
  password: Joi.string().min(6).required().messages({
    "string.empty": "Mật khẩu không được để trống",
    "string.min": "Mật khẩu phải có ít nhất 6 ký tự",
    "any.required": "Mật khẩu là trường bắt buộc",
  }),
});

const PHONE_REGEX = /^[0-9]{10,11}$/;
const loginSchema = Joi.object({
  // Đổi tên key thành 'username' để khớp với Frontend gửi lên
  username: Joi.alternatives()
    .try(
      // Trường hợp 1: Là Email chuẩn
      Joi.string()
        .email({ tlds: { allow: false } }) // allow: false để check nhanh, không cần list domain
        .messages({
          "string.email": "Định dạng email không hợp lệ",
        }),

      // Trường hợp 2: Là Số điện thoại (khớp Regex)
      Joi.string().pattern(PHONE_REGEX).messages({
        "string.pattern.base": "Định dạng số điện thoại không hợp lệ",
      })
    )
    .required()
    .messages({
      "alternatives.match":
        "Vui lòng nhập đúng Email hoặc Số điện thoại (10-11 số)",
      "any.required": "Tài khoản đăng nhập là bắt buộc",
      "string.empty": "Tài khoản đăng nhập không được để trống",
    }),

  password: Joi.string().required().messages({
    "string.empty": "Mật khẩu không được để trống",
    "any.required": "Mật khẩu là bắt buộc",
  }),
});

module.exports = {
  registerSchema,
  loginSchema,
};
