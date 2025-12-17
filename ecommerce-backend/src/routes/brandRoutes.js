// File: src/routes/brandRoutes.js
const express = require("express");
const router = express.Router();
const {
  getAllBrands,
  getBrand,
  createBrand,
  updateBrand,
  deleteBrand,
} = require("../controllers/brandController");
const { protect, admin } = require("../middleware/auth"); // Dùng 'admin'

// Public routes
router.get("/", getAllBrands);
router.get("/:id", getBrand);

// Admin routes
router.post("/", protect, admin, createBrand);
router.put("/:id", protect, admin, updateBrand);
router.delete("/:id", protect, admin, deleteBrand);

module.exports = router;
