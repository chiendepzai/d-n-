// File: src/models/PromotionProduct.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

// Bảng nối: Promotion <-> Product
const PromotionProduct = sequelize.define(
  "PromotionProduct",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    promotion_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "promotions",
        key: "id",
      },
    },
    product_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "products",
        key: "id",
      },
    },
  },
  {
    tableName: "promotion_products",
    timestamps: false,
    indexes: [
      // Đảm bảo không có cặp (promotion, product) nào trùng lặp
      {
        unique: true,
        fields: ["promotion_id", "product_id"],
      },
    ],
  }
);

module.exports = PromotionProduct;
