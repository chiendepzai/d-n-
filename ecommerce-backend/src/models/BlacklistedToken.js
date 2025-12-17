// File: src/models/BlacklistedToken.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");

const BlacklistedToken = sequelize.define(
  "BlacklistedToken",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    token: {
      type: DataTypes.STRING(512),
      allowNull: false,
    },
    expires_at: {
      type: DataTypes.DATE,
      allowNull: false,
      field: "expires_at",
    },
    created_at: {
      type: DataTypes.DATE,
      field: "created_at",
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "blacklisted_tokens",
    timestamps: false,
    underscored: true, // ← Bảng này dùng snake_case
  }
);

module.exports = BlacklistedToken;
