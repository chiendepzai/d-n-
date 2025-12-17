// File: src/models/Product.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");
const slugify = require("slugify");

const Product = sequelize.define(
  "Product",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    category_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    brand_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    slug: {
      type: DataTypes.STRING,
      unique: true,
    },
    thumbnail: {
      type: DataTypes.STRING,
      allowNull: true, // Cho phép null nếu không chọn ảnh đại diện
    },
    description_long: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    description_short: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    display_price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 0,
    },
    original_price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: true,
    },
    created_at: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
    sold_count: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    is_featured: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
  },
  {
    tableName: "products",
    timestamps: false, // Tắt timestamps vì ta tự quản lý 'created_at'
  }
);
Product.associate = (models) => {
  Product.belongsTo(models.Category, {
    foreignKey: "category_id",
    as: "category",
  });
  Product.belongsTo(models.Brand, { foreignKey: "brand_id", as: "brand" });
  Product.hasMany(models.ProductImage, {
    foreignKey: "product_id",
    as: "images",
  });
  Product.hasMany(models.Variant, { foreignKey: "product_id", as: "variants" });
  Product.hasMany(models.Review, { foreignKey: "product_id", as: "reviews" });
};

// Hook tạo slug
Product.beforeValidate((product) => {
  if (product.name && !product.slug) {
    product.slug = slugify(product.name, { lower: true, strict: true });
  }
});

module.exports = Product;
