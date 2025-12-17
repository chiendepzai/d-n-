// File: src/routes/adminRoutes.js
const express = require("express");
const router = express.Router();
const { getDashboardStats } = require("../controllers/adminController");
const { protect, admin } = require("../middleware/auth"); // Đảm bảo chỉ Admin được xem

router.get("/stats", protect, admin, getDashboardStats);

module.exports = router;
