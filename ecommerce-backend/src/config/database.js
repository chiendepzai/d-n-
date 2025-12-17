require("dotenv").config(); // Thêm dòng này ở đầu
const { Sequelize } = require("sequelize");

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASS,
  {
    host: process.env.DB_HOST,
    dialect: process.env.DB_DIALECT || "mysql",
    logging: false,
    define: {},
  }
);

const connectDB = async () => {
  try {
    await sequelize.authenticate();
    console.log("✅ Kết nối CSDL (Sequelize) thành công.");
  } catch (error) {
    console.error("❌ Không thể kết nối CSDL:", error);
    process.exit(1);
  }
};

module.exports = { sequelize, connectDB };
