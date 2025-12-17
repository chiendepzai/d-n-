// src/middleware/uploadMiddleware.js
const multer = require("multer");
const path = require("path");

// Cấu hình nơi lưu trữ và tên file
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "public/uploads/");
  },
  filename: function (req, file, cb) {
    // 1. Làm sạch tên file gốc (bỏ dấu, bỏ khoảng trắng)
    const originalNameSafe = file.originalname
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9-.]/g, "");

    // 2. Lưu theo format: Timestamp + Dấu gạch ngang + Tên gốc
    // Ví dụ: 1712345678-aokhoac.jpg
    cb(null, `${Date.now()}-${originalNameSafe}`);
  },
});

// Bộ lọc file (chỉ cho phép ảnh)
const fileFilter = (req, file, cb) => {
  if (file.mimetype.startsWith("image/")) {
    cb(null, true);
  } else {
    cb(new Error("Chỉ cho phép upload file ảnh!"), false);
  }
};

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // Giới hạn 5MB
  fileFilter: fileFilter,
});

module.exports = upload;
