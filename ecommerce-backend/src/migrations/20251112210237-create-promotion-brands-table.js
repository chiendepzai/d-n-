"use strict";
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable("promotion_brands", {
      promotion_id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        references: { model: "promotions", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
      brand_id: {
        type: Sequelize.INTEGER,
        primaryKey: true,
        references: { model: "brands", key: "id" },
        onUpdate: "CASCADE",
        onDelete: "CASCADE",
      },
    });
  },
  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable("promotion_brands");
  },
};
