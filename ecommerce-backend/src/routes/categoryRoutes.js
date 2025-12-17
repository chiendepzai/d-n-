// File: src/routes/categoryRoutes.js
const express = require("express");
const router = express.Router();
const {
  getCategoryTree,
  getCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
  getRootCategories,
  getFeaturedCategories,
} = require("../controllers/categoryController");
const { protect, admin } = require("../middleware/auth"); // Dùng 'admin'

// Public routes
router.get("/tree", getCategoryTree);
router.get("/root", getRootCategories);
router.get("/featured", getFeaturedCategories);

router.get("/", getCategories);
router.get("/:id", getCategory);
// Admin routes
router.post("/", protect, admin, createCategory);
router.put("/:id", protect, admin, updateCategory);
router.delete("/:id", protect, admin, deleteCategory);

module.exports = router;
