// File: src/routes/orderRoutes.js
const express = require("express");
const router = express.Router();
const {
  createOrder,
  getMyOrders,
  getOrderById,
  cancelOrder,
  getAllOrders,
  updateOrderStatus,
  getOrderStats,
} = require("../controllers/orderController");
const { protect, admin } = require("../middleware/auth"); // Dùng 'admin'

router.use(protect); // Tất cả routes đều cần authenticate

// User routes
router.post("/", createOrder);
router.get("/my", getMyOrders);
router.get("/:id", getOrderById);
router.put("/:id/cancel", cancelOrder);

// Admin routes
router.get("/admin/all", admin, getAllOrders);
router.get("/admin/stats", admin, getOrderStats);
router.put("/:id/status", admin, updateOrderStatus);

module.exports = router;
