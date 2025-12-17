// File: src/routes/authRoutes.js
const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const { protect } = require("../middleware/auth");

const rateLimit = require("express-rate-limit");

const verifyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 phút
  max: 5, // Tối đa 5 lần thử
  message: "Quá nhiều lần thử xác thực. Vui lòng thử lại sau 15 phút.",
});

// ✅ Các route CÔNG KHAI (không cần token)
router.post("/register", authController.register);
router.get("/verify/:token", verifyLimiter, authController.verifyEmail);
router.post("/login", authController.login);
router.post("/refresh-token", authController.refreshToken);

// ✅ Các route CẦN XÁC THỰC (cần token)
router.post("/logout", protect, authController.logout);
router.get("/me", protect, authController.getMe);

router.post("/forgot-password", authController.forgotPassword);
router.post("/reset-password", authController.resetPassword);

module.exports = router;
