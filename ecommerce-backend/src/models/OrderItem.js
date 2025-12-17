// File: src/models/OrderItem.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

const OrderItem = sequelize.define(
  "OrderItem",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    order_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    product_id: {
      type: DataTypes.INTEGER,
      allowNull: true, // Lưu SP cha
    },
    variant_id: {
      type: DataTypes.INTEGER,
      allowNull: false, // Lưu SP con (biến thể) đã mua
    },
    quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    price: {
      type: DataTypes.DECIMAL(10, 2), // Lưu giá tại thời điểm mua
      allowNull: false,
    },
  },
  {
    tableName: "order_items",
    timestamps: false, // Bảng này không có timestamps
  }
);

module.exports = OrderItem;
