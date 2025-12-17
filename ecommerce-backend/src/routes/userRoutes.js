// src/routes/userRoutes.js
const express = require("express");
const router = express.Router();

const {
  getProfile,
  updateProfile,
  changePassword,
  getAddresses,
  addAddress,
  updateAddress,
  deleteAddress,
  getAllUsers,
  createUserByAdmin,
  updateUserByAdmin,
  deleteUserByAdmin,
  getUserById,
  requestChangeEmail,
  verifyOldEmailOtp,
  sendNewEmailOtp,
  confirmChangeEmail,
  toggleUserActive,
  requestChangePhone,
  verifyChangePhone,
} = require("../controllers/userController");

// [SỬA] Đổi tên protect -> protect, admin -> admin
const { protect, admin } = require("../middleware/auth");

/* ======================
  USER (Tự thao tác)
  ====================== */
// [SỬA] Thay protect bằng protect
router.get("/profile", protect, getProfile);
router.put("/profile", protect, updateProfile);

router.post(
  "/change-phone/request",
  protect,
  requestChangePhone
);
router.post("/change-phone/verify", protect, verifyChangePhone);

router.put("/change-password", protect, changePassword);

router.route("/addresses").get(protect, getAddresses).post(protect, addAddress);

router
  .route("/addresses/:id")
  .put(protect, updateAddress)
  .delete(protect, deleteAddress);

// EMAIL CHANGE (4 steps)
router.post("/change-email/request", protect, requestChangeEmail);
router.post("/change-email/verify-old", protect, verifyOldEmailOtp);
router.post("/change-email/send-new", protect, sendNewEmailOtp);
router.post("/change-email/confirm", protect, confirmChangeEmail);

/* ======================
  ADMIN CRUD USER
  ====================== */

// [SỬA] Thay admin bằng admin
// Lấy danh sách user
router.get("/", protect, admin, getAllUsers);

// Thêm user
router.post("/", protect, admin, createUserByAdmin);

// Lấy id user
router.get("/:id", protect, admin, getUserById);
// Sửa user
router.put("/:id", protect, admin, updateUserByAdmin);

// Xóa user
router.delete("/:id", protect, admin, deleteUserByAdmin);

router.put("/toggle/:id", protect, admin, toggleUserActive);

module.exports = router;
