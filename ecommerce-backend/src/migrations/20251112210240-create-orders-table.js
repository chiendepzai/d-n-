"use strict";
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("orders", {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER,
      },
      user_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "users", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      address_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "addresses", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      payment_method_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
        references: { model: "payment_methods", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "RESTRICT",
      },
      voucher_id: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: "vouchers", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "SET NULL",
      },
      total_amount: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
      },
      discount_amount: {
        type: Sequelize.DECIMAL(10, 2),
        defaultValue: 0,
      },
      status: {
        type: Sequelize.ENUM(
          "pending",
          "confirmed",
          "shipping",
          "delivered",
          "cancelled"
        ),
        defaultValue: "pending",
      },
      created_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },
      updated_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal("CURRENT_TIMESTAMP"),
      },
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable("orders");
  },
};
