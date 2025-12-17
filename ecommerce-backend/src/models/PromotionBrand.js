// File: src/models/PromotionBrand.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

// Bảng nối: Promotion <-> Brand
const PromotionBrand = sequelize.define(
  "PromotionBrand",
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
    brand_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "brands",
        key: "id",
      },
    },
  },
  {
    tableName: "promotion_brands",
    timestamps: false,
    indexes: [
      // Đảm bảo không trùng lặp
      {
        unique: true,
        fields: ["promotion_id", "brand_id"],
      },
    ],
  }
);

module.exports = PromotionBrand;
