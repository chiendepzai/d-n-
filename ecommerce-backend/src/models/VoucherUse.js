// File: src/models/VoucherUse.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

// Đây là bảng nối (Junction Table)
const VoucherUse = sequelize.define(
  "VoucherUse",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "users",
        key: "id",
      },
    },
    voucher_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "vouchers",
        key: "id",
      },
    },
    order_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "orders",
        key: "id",
      },
    },
    usedAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "voucher_uses",
    timestamps: false, // Đã có 'usedAt'
  }
);

module.exports = VoucherUse;
