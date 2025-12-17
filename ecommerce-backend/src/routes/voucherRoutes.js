// File: src/routes/voucherRoutes.js
const express = require("express");
const router = express.Router();
const {
  applyVoucher,
  getAvailableVouchers,
  createVoucher,
  getAllVouchers,
  getVoucher,
  updateVoucher,
  deleteVoucher,
  getVoucherStats,
} = require("../controllers/voucherController");
const { protect, admin } = require("../middleware/auth"); // Dùng 'admin'

// Public/User routes
router.post("/apply", protect, applyVoucher);
router.get("/available", protect, getAvailableVouchers);

// Admin routes
router.get("/admin/stats", protect, admin, getVoucherStats);
router.get("/", protect, admin, getAllVouchers);
router.post("/", protect, admin, createVoucher);
router.get("/:id", protect, admin, getVoucher);
router.put("/:id", protect, admin, updateVoucher);
router.delete("/:id", protect, admin, deleteVoucher);

module.exports = router;
