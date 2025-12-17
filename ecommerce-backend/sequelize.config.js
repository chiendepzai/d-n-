// File: sequelize.config.js
require("dotenv").config();

try {
  // Đọc các biến môi trường riêng lẻ từ file .env của bạn
  const dbConfig = {
    username: process.env.DB_USER,
    password: process.env.DB_PASS,
    database: process.env.DB_NAME,
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    dialect: process.env.DB_DIALECT,
  };

  // Kiểm tra xem các biến cần thiết đã được định nghĩa chưa
  if (
    !dbConfig.username ||
    !dbConfig.database ||
    !dbConfig.host ||
    !dbConfig.dialect
  ) {
    throw new Error(
      "Một hoặc nhiều biến CSDL (DB_USER, DB_NAME, DB_HOST, DB_DIALECT) chưa được thiết lập trong file .env"
    );
  }

  module.exports = {
    development: dbConfig,
    test: dbConfig,
    production: dbConfig,
  };
} catch (error) {
  console.error("Error loading sequelize config:", error.message);
  process.exit(1); // Thoát nếu có lỗi cấu hình
}
