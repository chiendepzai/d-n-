// src/middleware/errorHandler.js

// --- BƯỚC 1: Import Logger ---
const logger = require("../config/logger");
// ------------------------------

const errorHandler = (err, req, res, next) => {
  // Lấy statusCode từ lỗi (nếu có), nếu không thì 500
  let statusCode = res.statusCode === 200 ? 500 : res.statusCode;
  let message = err.message;

  // Xử lý các lỗi cụ thể của Sequelize (ví dụ: Lỗi validation)
  if (
    err.name === "SequelizeValidationError" ||
    err.name === "SequelizeUniqueConstraintError"
  ) {
    statusCode = 400;
    message = err.errors[0].message; // Lấy thông báo lỗi đầu tiên
  }

  // (Bạn có thể thêm các lỗi JWT, v.v. ở đây)

  // --- BƯỚC 2: Dùng Logger thay vì Console ---
  // Ghi log lỗi ra file (error.log, all.log) và console
  logger.error(
    `${statusCode} - ${message} - ${req.originalUrl} - ${req.method} - ${req.ip}`
  );
  // (Xóa dòng 'console.error(err.stack)' cũ)
  // ------------------------------------------

  res.status(statusCode).json({
    success: false,
    message: message,
    // Chỉ hiện stack trace (dấu vết lỗi) khi ở môi trường Development
    stack: process.env.NODE_ENV === "production" ? "🥞" : err.stack,
  });
};

module.exports = errorHandler;
