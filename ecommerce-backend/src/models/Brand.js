// File: src/models/Brand.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");
const slugify = require("slugify");

const Brand = sequelize.define(
  "Brand",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    slug: {
      type: DataTypes.STRING,
      unique: true,
    },
    image: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    order: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
  },
  {
    tableName: "brands",
    timestamps: true, // Tự động dùng 'createdAt' và 'updatedAt'
  }
);

// Hook tạo slug
Brand.beforeValidate((brand) => {
  if (brand.name && !brand.slug) {
    brand.slug = slugify(brand.name, { lower: true, strict: true });
  }
});

module.exports = Brand;
