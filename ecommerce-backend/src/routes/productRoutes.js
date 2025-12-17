// src/routes/productRoutes.js
const express = require("express");
const router = express.Router();
const {
  getProducts,
  getProduct,
  createProduct,
  updateProduct,
  deleteProduct,
  addReview,
  getRelatedProducts,
  bulkUpdateProducts,
  bulkDeleteProducts,
  createVariant,
  updateVariant,
  deleteVariant,
  createSize,
  createColor,
  getSizes,
  getColors,
  deleteProductImage,
  checkExistence,
  getTrashedProducts,
  restoreProduct,
  forceDeleteProduct,
} = require("../controllers/productController");
const { protect, admin } = require("../middleware/auth");

// 1. THIẾU IMPORT NÀY
const upload = require("../middleware/uploadMiddleware"); // <--- Import middleware upload

// 2. CẤU HÌNH CÁC TRƯỜNG ẢNH CẦN NHẬN
// (1 ảnh cho thumbnail, tối đa 10 ảnh cho slider/chi tiết)
const productUpload = upload.fields([
  { name: "thumbnail", maxCount: 1 },
  { name: "images", maxCount: 10 },
]);

// === Public Routes ===
router.get("/", getProducts);
router.get("/:id", getProduct);
router.get("/:id/related", getRelatedProducts);

// === User Routes ===
router.post("/:id/reviews", protect, addReview);

// === Admin Routes ===

// --- ATTRIBUTE ROUTES ---
router.post("/attributes/sizes", protect, admin, createSize);
router.post("/attributes/colors", protect, admin, createColor);

// Route kiểm tra trùng (Đặt bên trên các route /:id để tránh xung đột)
router.post("/check-existence", protect, admin, checkExistence);

// Route xóa ảnh Gallery
router.delete("/images/:imageId", protect, admin, deleteProductImage);

// Route lấy danh sách (nếu chưa có)
router.get("/attributes/sizes", getSizes); // Bạn tự thêm controller tương ứng nhé
router.get("/attributes/colors", getColors);

// 3. THÊM MIDDLEWARE VÀO ROUTE TẠO SẢN PHẨM
// Thứ tự quan trọng: Login (protect) -> Check Admin -> Upload Ảnh -> Controller xử lý
router.post("/", protect, admin, productUpload, createProduct); // <--- Đã thêm productUpload

// 4. (KHUYÊN DÙNG) THÊM VÀO CẢ ROUTE UPDATE
// Vì khi sửa sản phẩm, admin cũng có thể muốn đổi ảnh
router.put("/:id", protect, admin, productUpload, updateProduct); // <--- Nên thêm vào đây nữa

router.delete("/:id", protect, admin, deleteProduct);

// Route Thùng rác (Admin)
router.get("/trash/all", protect, admin, getTrashedProducts);
router.put("/:id/restore", protect, admin, restoreProduct);
router.delete("/:id/force", protect, admin, forceDeleteProduct);

// Admin bulk routes
router.patch("/bulk-update", protect, admin, bulkUpdateProducts);
router.delete("/bulk-delete", protect, admin, bulkDeleteProducts);

// --- ADMIN ROUTES MỚI CHO BIẾN THỂ ---
// Biến thể (VD: Áo màu đỏ) có thể có ảnh riêng không?
// Nếu có, bạn cũng cần thêm upload vào đây. Ví dụ: upload.single('variantImage')
router.post("/variants", protect, admin, createVariant);
router
  .route("/variants/:id")
  .put(protect, admin, updateVariant)
  .delete(protect, admin, deleteVariant);

module.exports = router;
