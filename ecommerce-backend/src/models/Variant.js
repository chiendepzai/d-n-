// File: src/models/Variant.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

const Variant = sequelize.define(
  "Variant",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    product_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
    size_id: {
      type: DataTypes.INTEGER,
      allowNull: true, // Cho phép null (ví dụ: bán sản phẩm không cần size)
    },
    color_id: {
      type: DataTypes.INTEGER,
      allowNull: true, // Cho phép null (ví dụ: bán sản phẩm không cần màu)
    },
    price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
    },
    original_price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
    },
    stock_quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    sold_count: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
  },
  {
    tableName: "variants",
    timestamps: true, // Tự động dùng 'createdAt' và 'updatedAt'
  }
);
// Variant.associate = (models) => {
//   Variant.belongsTo(models.Product, {
//     foreignKey: "product_id",
//     as: "product", // Tên này phải khớp với controller
//   });
//   Variant.belongsTo(models.Size, { foreignKey: "size_id", as: "size" });
//   Variant.belongsTo(models.Color, { foreignKey: "color_id", as: "color" });
// };

module.exports = Variant;
