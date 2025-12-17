// File: src/models/Category.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");
const slugify = require("slugify"); // Vẫn dùng thư viện này

const Category = sequelize.define(
  "Category",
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
    parent_id: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "categories", // Tham chiếu đến chính nó (tên BẢNG)
        key: "id",
      },
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    image: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
    order: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
  },
  {
    tableName: "categories",
    timestamps: true, // Tự động dùng 'createdAt' và 'updatedAt'
  }
);

// Hook tạo slug (giống hệt logic cũ)
Category.beforeValidate((category) => {
  if (category.name && !category.slug) {
    category.slug = slugify(category.name, { lower: true, strict: true });
  }
});

// (Lưu ý: Các mối quan hệ 'hasMany' và 'belongsTo' (cha-con)
// đã được định nghĩa trong 'index.js' nên không cần ghi ở đây)

module.exports = Category;
