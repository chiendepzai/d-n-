// File: src/middleware/auth.js
const jwt = require("jsonwebtoken");
const db = require("../models");
const asyncHandler = require("express-async-handler");

// ===============================
// MIDDLEWARE: Xác thực token
// ===============================
exports.protect = asyncHandler(async (req, res, next) => {
  let token;

  // Lấy token từ header Authorization
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    token = req.headers.authorization.split(" ")[1];
  }

  // Không có token -> Trả về 401
  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Không tìm thấy token xác thực",
    });
  }

  try {
    // [KIỂM TRA 1] Token có bị blacklist không?
    const blacklisted = await db.BlacklistedToken.findOne({
      where: { token },
    });

    if (blacklisted) {
      return res.status(401).json({
        success: false,
        message: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
      });
    }

    // [KIỂM TRA 2] Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // [KIỂM TRA 3] Tìm user trong DB
    const user = await db.User.findByPk(decoded.id, {
      attributes: { exclude: ["password", "verification_token"] },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Người dùng không tồn tại",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Tài khoản đã bị khóa",
      });
    }

    // Gán user vào req để dùng trong controller
    req.user = user;
    next();
  } catch (error) {
    console.error("🔐 Auth Error:", error.message);

    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Phiên đăng nhập đã hết hạn",
      });
    }

    return res.status(401).json({
      success: false,
      message: "Token không hợp lệ",
    });
  }
});

// ===============================
// MIDDLEWARE: Phân quyền Admin
// ===============================
exports.admin = asyncHandler(async (req, res, next) => {
  // Kiểm tra req.user đã được gán từ middleware protect chưa
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Vui lòng đăng nhập",
    });
  }

  // Kiểm tra role
  if (req.user.role !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Không có quyền truy cập",
    });
  }

  next();
});
