// File: src/models/WishlistItem.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

const WishlistItem = sequelize.define(
  "WishlistItem",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    product_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    tableName: "wishlist_items",
    timestamps: false, // DB của bạn không có createdAt/updatedAt cho bảng này
  }
);

module.exports = WishlistItem;
