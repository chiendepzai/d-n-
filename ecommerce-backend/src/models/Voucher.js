// File: src/models/Voucher.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

const Voucher = sequelize.define(
  "Voucher",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    code: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    discount_type: {
      type: DataTypes.ENUM("percentage", "fixed"),
      allowNull: false,
      defaultValue: "percentage",
    },
    discount_value: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
    },
    max_discount: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true, // Null = không giới hạn
    },
    min_order_value: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
    },
    usage_limit: {
      type: DataTypes.INTEGER,
      allowNull: true, // Null = không giới hạn
    },
    used_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    usage_per_user: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1, // Mỗi user mặc định dùng 1 lần
    },
    start_date: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    end_date: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    created_by_user_id: {
      type: DataTypes.INTEGER,
      allowNull: true, // ID của admin tạo
    },
  },
  {
    tableName: "vouchers",
    timestamps: false, // Chúng ta tự quản lý ngày (start_date, endDate)
  }
);

module.exports = Voucher;
