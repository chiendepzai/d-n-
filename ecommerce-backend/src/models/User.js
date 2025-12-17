// File: src/models/User.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

const User = sequelize.define(
  "User",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: {
        isEmail: true,
      },
    },
    phone: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    password: {
      type: DataTypes.STRING,
      allowNull: true, // Cho phép null nếu đăng nhập bằng Google
    },
    email_verified_at: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "email_verified_at", // Ánh xạ chính xác với DB
    },
    google_id: {
      type: DataTypes.STRING,
      allowNull: true,
      field: "google_id",
    },
    verification_token: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "verification_token",
    },
    verification_token_expires: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "verification_token_expires",
    },
    role: {
      type: DataTypes.ENUM("user", "admin"),
      defaultValue: "user",
      allowNull: false,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      allowNull: false,
      field: "isActive", // ← QUAN TRỌNG: Database dùng camelCase
    },
    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: "createdAt", // ← CHỈ ĐỊNH RÕ RÀNG
    },
    updatedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      field: "updatedAt", // ← CHỈ ĐỊNH RÕ RÀNG
    },
  },
  {
    tableName: "users",
    timestamps: true, // Vẫn để true để Sequelize tự động quản lý
    // Tắt tính năng tự động chuyển đổi tên cột
    underscored: false, // ← QUAN TRỌNG: Không chuyển sang snake_case
  }
);

module.exports = User;
