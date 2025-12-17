// File: src/routes/cartRoutes.js
const express = require("express");
const router = express.Router();
const {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart,
  getCartCount,
} = require("../controllers/cartController");
const { protect } = require("../middleware/auth");

router.use(protect); // Tất cả routes đều cần authenticate

router.get("/", getCart);
router.get("/count", getCartCount);
router.post("/add", addToCart);
router.put("/update/:itemId", updateCartItem);
router.delete("/remove/:itemId", removeFromCart);
router.delete("/clear", clearCart);

module.exports = router;
