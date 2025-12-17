// File: src/routes/promotionRoutes.js
const express = require("express");
const router = express.Router();
const {
  getActivePromotions,
  getPromotionForProduct,
  getPromotionProducts,
  createPromotion,
  getAllPromotions,
  getPromotion,
  updatePromotion,
  deletePromotion,
} = require("../controllers/promotionController");
const { protect, admin } = require("../middleware/auth"); // Dùng 'admin'

// Public routes
router.get("/active", getActivePromotions);
router.get("/products", getPromotionProducts);
router.get("/product/:productId", getPromotionForProduct);

// Admin routes
router.get("/", protect, admin, getAllPromotions);
router.post("/", protect, admin, createPromotion);
router.get("/:id", protect, admin, getPromotion);
router.put("/:id", protect, admin, updatePromotion);
router.delete("/:id", protect, admin, deletePromotion);

module.exports = router;
