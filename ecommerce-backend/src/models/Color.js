// File: src/models/Color.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

const Color = sequelize.define(
  "Color",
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
    color_code: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: {
        is: /^#[0-9A-F]{6}$/i, // Đảm bảo là mã hex
      },
    },
  },
  {
    tableName: "colors",
    timestamps: true, // Tự động dùng 'createdAt' và 'updatedAt'
  }
);

module.exports = Color;
