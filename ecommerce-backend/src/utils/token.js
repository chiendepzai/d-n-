// src/utils/token.js
const jwt = require("jsonwebtoken");

// Sử dụng biến môi trường cũ của bạn để không phải sửa file .env
const ACCESS_TOKEN_SECRET = process.env.JWT_SECRET || "access-secret-key";
const REFRESH_TOKEN_SECRET =
  process.env.JWT_REFRESH_SECRET || "refresh-secret-key";

// 1. Tạo Access Token (Ngắn hạn - 15p)
const generateAccessToken = (user) => {
  return jwt.sign({ id: user.id, role: user.role }, ACCESS_TOKEN_SECRET, {
    expiresIn: process.env.JWT_EXPIRE || "15m",
  });
};

// 2. Tạo Refresh Token (Dài hạn - 7 ngày)
const generateRefreshToken = (user, duration = "7d") => {
  return jwt.sign({ id: user.id }, REFRESH_TOKEN_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRE || duration,
  });
};

// 3. Verify Access Token
const verifyAccessToken = (token) => {
  return jwt.verify(token, ACCESS_TOKEN_SECRET);
};

// 4. Verify Refresh Token
const verifyRefreshToken = (token) => {
  return jwt.verify(token, REFRESH_TOKEN_SECRET);
};

// 5. Decode token (lấy thông tin mà không cần verify - dùng khi logout)
const decodeToken = (token) => {
  return jwt.decode(token);
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  decodeToken,
};
