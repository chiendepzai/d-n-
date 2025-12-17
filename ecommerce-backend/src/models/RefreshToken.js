// File: src/models/RefreshToken.js
const { DataTypes } = require("sequelize");
const { sequelize } = require("../config/database");
const User = require("./User");

const RefreshToken = sequelize.define(
  "RefreshToken",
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
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "user_id",
      references: {
        model: "users",
        key: "id",
      },
    },
    user_agent: {
      type: DataTypes.STRING,
      field: "user_agent",
    },
    ip_address: {
      type: DataTypes.STRING,
      field: "ip_address",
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
    updated_at: {
      type: DataTypes.DATE,
      field: "updated_at",
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "refresh_tokens",
    timestamps: true,
    underscored: true, // ← Bảng này dùng snake_case
    createdAt: "created_at",
    updatedAt: "updated_at",
  }
);

// Thiết lập quan hệ
User.hasMany(RefreshToken, { foreignKey: "user_id", as: "refreshTokens" });
RefreshToken.belongsTo(User, { foreignKey: "user_id", as: "user" });

module.exports = RefreshToken;
