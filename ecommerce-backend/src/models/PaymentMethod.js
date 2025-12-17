// File: src/models/PaymentMethod.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

const PaymentMethod = sequelize.define(
  "PaymentMethod",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    status: {
      type: DataTypes.STRING,
      defaultValue: "active", // 'active' hoặc 'inactive'
    },
  },
  {
    tableName: "payment_methods",
    timestamps: false, // Bảng này không có timestamps
  }
);

module.exports = PaymentMethod;
