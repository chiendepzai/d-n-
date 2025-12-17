// File: src/seeders/YYYYMMDDHHMMSS-create-admin-user.js
"use strict";
const bcrypt = require("bcryptjs");

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Mã hóa mật khẩu
    const hashedPassword = await bcrypt.hash("Admin@123", 10); // Mật khẩu là 'Admin@123'

    await queryInterface.bulkInsert(
      "users",
      [
        {
          name: "Admin User",
          email: "admin@example.com", // Email để đăng nhập
          password: hashedPassword,
          role: "admin",
          is_active: true,
          email_verified_at: new Date(), // Đánh dấu là đã xác thực email
          created_at: new Date(),
          updated_at: new Date(),
        },
      ],
      {}
    );
  },

  async down(queryInterface, Sequelize) {
    // Xóa dữ liệu đã seed khi cần
    await queryInterface.bulkDelete(
      "users",
      { email: "admin@example.com" },
      {}
    );
  },
};
