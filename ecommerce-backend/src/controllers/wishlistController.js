const db = require("../models");
const asyncHandler = require("express-async-handler");

// @desc    Lấy danh sách yêu thích
// @route   GET /api/wishlist
// @access  Private
exports.getWishlist = asyncHandler(async (req, res) => {
  // req.user.id lấy từ middleware protect
  const wishlistItems = await db.WishlistItem.findAll({
    where: { user_id: req.user.id },
    include: [
      {
        model: db.Product,
        as: "product", // Phải khớp với alias trong model (xem bước 2)
        // Lấy thêm ảnh nếu cần
        include: [{ model: db.ProductImage, as: "images", limit: 1 }],
      },
    ],
  });

  // Map lại dữ liệu để trả về danh sách Product
  const products = wishlistItems.map((item) => {
    const product = item.product.toJSON();
    return { ...product, wishlist_item_id: item.id };
  });

  res.json({ success: true, data: products });
});

// @desc    Thêm vào yêu thích
// @route   POST /api/wishlist
// @access  Private
exports.addToWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.body;
  const userId = req.user.id; // Nếu req.user undefined -> Lỗi 500 (Nguyên nhân chính)

  if (!productId) {
    return res.status(400).json({ message: "Thiếu productId" });
  }

  // Kiểm tra đã tồn tại chưa
  const existingItem = await db.WishlistItem.findOne({
    where: { user_id: userId, product_id: productId },
  });

  if (existingItem) {
    return res
      .status(400)
      .json({ message: "Sản phẩm đã có trong danh sách yêu thích" });
  }

  await db.WishlistItem.create({
    user_id: userId,
    product_id: productId,
  });

  res.status(201).json({ success: true, message: "Đã thêm vào yêu thích" });
});

// @desc    Xóa khỏi yêu thích
// @route   DELETE /api/wishlist/:id
// @access  Private
exports.removeFromWishlist = asyncHandler(async (req, res) => {
  const productId = req.params.id; // Chú ý: param là productId hay wishlistItemId tùy router

  const deleted = await db.WishlistItem.destroy({
    where: {
      user_id: req.user.id,
      product_id: productId, // Frontend đang gửi productId
    },
  });

  if (!deleted) {
    return res
      .status(404)
      .json({ message: "Không tìm thấy sản phẩm trong wishlist" });
  }

  res.json({ success: true, message: "Đã xóa khỏi yêu thích" });
});
