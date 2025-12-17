// File: src/models/PromotionCategory.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

// Bảng nối: Promotion <-> Category
const PromotionCategory = sequelize.define(
  "PromotionCategory",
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
    category_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "categories",
        key: "id",
      },
    },
  },
  {
    tableName: "promotion_categories",
    timestamps: false,
    indexes: [
      // Đảm bảo không trùng lặp
      {
        unique: true,
        fields: ["promotion_id", "category_id"],
      },
    ],
  }
);

module.exports = PromotionCategory;
