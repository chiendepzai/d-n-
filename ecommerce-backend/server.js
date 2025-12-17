require("dotenv").config();
const app = require("./src/app");
const { connectDB } = require("./src/config/database");

// Kết nối database
connectDB();

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`🚀 Server đang chạy trên port ${PORT}`);
  console.log(`📍 Môi trường: ${process.env.NODE_ENV}`);
});

// ⚠️ Thêm đoạn này để bắt lỗi port bị chiếm
server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`❌ Lỗi: Port ${PORT} đang được sử dụng!`);
    process.exit(1);
  } else {
    console.error("❌ Lỗi server:", err);
  }
});
