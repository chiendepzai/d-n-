// File: src/models/Order.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

const Order = sequelize.define(
  "Order",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: true, // Cho phép user bị xóa mà đơn hàng vẫn còn
    },
    address_id: {
      type: DataTypes.INTEGER,
      allowNull: true, // Cho phép địa chỉ bị xóa
    },
    payment_method_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    payment_status: {
      type: DataTypes.STRING,
      defaultValue: "unpaid", // Các giá trị: 'unpaid', 'pending_verification', 'paid'
      allowNull: false,
    },
    voucher_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    total_amount: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0,
    },
    discount_amount: {
      type: DataTypes.DECIMAL(10, 2),
      defaultValue: 0,
    },
    status: {
      type: DataTypes.STRING,
      defaultValue: "pending", // pending, confirmed, shipping, delivered, cancelled
    },
    shipping_name: { type: DataTypes.STRING, allowNull: false },
    shipping_phone: { type: DataTypes.STRING, allowNull: false },
    shipping_address: { type: DataTypes.TEXT, allowNull: false }, // Số nhà/Đường
    shipping_city: { type: DataTypes.STRING, allowNull: false }, // Thành phố
  },
  {
    tableName: "orders",
    timestamps: false, // Đã tự quản lý 'created_at'
  }
);

module.exports = Order;
