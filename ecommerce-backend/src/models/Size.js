// File: src/models/Size.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

const Size = sequelize.define(
  "Size",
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
  },
  {
    tableName: "sizes",
    timestamps: true, // Tự động dùng 'createdAt' và 'updatedAt'
  }
);

module.exports = Size;
