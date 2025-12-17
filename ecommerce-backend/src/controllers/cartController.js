// File: src/controllers/cartController.js

const db = require("../models");
const asyncHandler = require("express-async-handler");
const Joi = require("joi");

// --- VALIDATION SCHEMA ---
const cartItemSchema = Joi.object({
  variantId: Joi.number().integer().positive().required().messages({
    "any.required": "ID biến thể là bắt buộc",
  }),
  quantity: Joi.number().integer().min(1).required().messages({
    "number.min": "Số lượng phải ít nhất là 1",
    "any.required": "Số lượng là bắt buộc",
  }),
});

const updateCartSchema = Joi.object({
  quantity: Joi.number().integer().min(1).required().messages({
    "number.min": "Số lượng phải ít nhất là 1",
    "any.required": "Số lượng là bắt buộc",
  }),
});

// --- HELPER: Lấy chi tiết giỏ hàng (ĐÃ SỬA LỖI HIỂN THỊ) ---
const getCartDetails = async (userId) => {
  console.log(`>>> Bắt đầu lấy giỏ hàng cho User ID: ${userId}`);

  const cartItems = await db.CartItem.findAll({
    where: { user_id: userId },
    include: [
      {
        model: db.Variant,
        as: "variant",
        include: [
          {
            model: db.Product,
            as: "product",
            attributes: [
              "name",
              "slug",
              "is_active",
              "thumbnail",
              "display_price",
            ],
          },
          { model: db.Color, as: "color" },
          { model: db.Size, as: "size" },
        ],
      },
    ],
    order: [["id", "DESC"]],
  });

  console.log(`>>> Tìm thấy ${cartItems.length} dòng trong database.`);

  const validItems = [];
  let totalAmount = 0;

  for (const item of cartItems) {
    // LOG DEBUG TỪNG SẢN PHẨM
    const variantId = item.variant_id;
    const hasVariant = !!item.variant;
    const hasProduct = hasVariant && !!item.variant.product;
    const isActive = hasProduct && item.variant.product.is_active;

    console.log(`--- Check Item ID ${item.id} (Variant ${variantId}) ---`);
    console.log(`   + Có Variant data: ${hasVariant}`);
    console.log(`   + Có Product data: ${hasProduct}`);
    console.log(`   + Product Active: ${isActive}`);

    // Logic kiểm tra
    if (!hasVariant || !hasProduct || !isActive) {
      console.log(`   => [XÓA] Item này không hợp lệ. Đang xóa khỏi DB...`);
      try {
        await db.CartItem.destroy({ where: { id: item.id } });
        console.log(`   => Đã xóa thành công Item ${item.id}`);
      } catch (err) {
        console.error(`   => LỖI KHI XÓA:`, err.message);
      }
      continue;
    }

    // Nếu hợp lệ
    const currentPrice = parseFloat(item.variant.price);
    const lineTotal = currentPrice * item.quantity;
    totalAmount += lineTotal;

    validItems.push({
      id: item.id,
      variant_id: item.variant_id,
      product_name: item.variant.product.name,
      product_slug: item.variant.product.slug,
      thumbnail: item.variant.product.thumbnail,
      size: item.variant.size ? item.variant.size.name : "N/A",
      color: item.variant.color ? item.variant.color.name : "N/A",
      color_code: item.variant.color ? item.variant.color.color_code : null,
      price: currentPrice,
      old_price: parseFloat(item.price),
      quantity: item.quantity,
      max_stock: item.variant.stock_quantity,
      line_total: lineTotal,
    });
    console.log(`   => [OK] Item hợp lệ. Thêm vào danh sách trả về.`);
  }

  return { items: validItems, totalAmount };
};
// @desc    Lấy giỏ hàng
// @route   GET /api/cart
exports.getCart = asyncHandler(async (req, res) => {
  const cart = await getCartDetails(req.user.id);
  res.json({ success: true, data: cart });
});

// @desc    Thêm vào giỏ
// @route   POST /api/cart/add
exports.addToCart = asyncHandler(async (req, res) => {
  const { error, value } = cartItemSchema.validate(req.body);
  if (error)
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message });

  const { variantId, quantity } = value;
  const userId = req.user.id;

  const variant = await db.Variant.findByPk(variantId, {
    include: [{ model: db.Product, as: "product" }],
  });

  if (!variant)
    return res.status(404).json({ message: "Sản phẩm không tồn tại" });
  if (!variant.product || !variant.product.is_active) {
    return res.status(400).json({ message: "Sản phẩm đã ngừng kinh doanh" });
  }
  if (variant.stock_quantity < quantity) {
    return res
      .status(400)
      .json({ message: `Kho chỉ còn ${variant.stock_quantity} sản phẩm` });
  }

  const existingItem = await db.CartItem.findOne({
    where: { user_id: userId, variant_id: variantId },
  });

  if (existingItem) {
    const newQty = existingItem.quantity + quantity;
    if (variant.stock_quantity < newQty) {
      return res
        .status(400)
        .json({ message: "Số lượng vượt quá tồn kho cho phép" });
    }
    existingItem.quantity = newQty;
    existingItem.price = variant.price;
    await existingItem.save();
  } else {
    await db.CartItem.create({
      user_id: userId,
      variant_id: variantId,
      quantity: quantity,
      price: variant.price,
      status: "active",
    });
  }

  const cart = await getCartDetails(userId);
  res.json({ success: true, message: "Đã thêm vào giỏ hàng", data: cart });
});

// @desc    Cập nhật số lượng
// @route   PUT /api/cart/update/:itemId
exports.updateCartItem = asyncHandler(async (req, res) => {
  const { itemId } = req.params;
  const { error, value } = updateCartSchema.validate(req.body);
  if (error)
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message });

  const { quantity } = value;
  const userId = req.user.id;

  const cartItem = await db.CartItem.findOne({
    where: { id: itemId, user_id: userId },
    include: [{ model: db.Variant, as: "variant" }],
  });

  if (!cartItem)
    return res.status(404).json({ message: "Sản phẩm không có trong giỏ" });

  // Kiểm tra nếu biến thể bị xóa trong lúc thao tác
  if (!cartItem.variant) {
    await cartItem.destroy(); // Xóa item lỗi
    return res.status(404).json({ message: "Sản phẩm này không còn tồn tại" });
  }

  if (cartItem.variant.stock_quantity < quantity) {
    return res
      .status(400)
      .json({
        message: `Kho không đủ. Chỉ còn ${cartItem.variant.stock_quantity}`,
      });
  }

  cartItem.quantity = quantity;
  await cartItem.save();

  const cart = await getCartDetails(userId);
  res.json({ success: true, message: "Đã cập nhật số lượng", data: cart });
});

// @desc    Xóa 1 món
// @route   DELETE /api/cart/remove/:itemId
exports.removeFromCart = asyncHandler(async (req, res) => {
  const rows = await db.CartItem.destroy({
    where: { id: req.params.itemId, user_id: req.user.id },
  });

  if (rows === 0)
    return res.status(404).json({ message: "Không tìm thấy sản phẩm" });

  const cart = await getCartDetails(req.user.id);
  res.json({ success: true, message: "Đã xóa sản phẩm", data: cart });
});

// @desc    Xóa hết
// @route   DELETE /api/cart/clear
exports.clearCart = asyncHandler(async (req, res) => {
  await db.CartItem.destroy({ where: { user_id: req.user.id } });
  res.json({
    success: true,
    message: "Đã làm trống giỏ hàng",
    data: { items: [], totalAmount: 0 },
  });
});

// @desc    Đếm số lượng (cho Badge trên Header)
// @route   GET /api/cart/count
exports.getCartCount = asyncHandler(async (req, res) => {
  // Logic đếm cần join để đảm bảo không đếm sản phẩm rác
  const cartItems = await db.CartItem.findAll({
    where: { user_id: req.user.id },
    include: [
      {
        model: db.Variant,
        as: "variant",
        required: true, // Chỉ đếm những variant còn tồn tại
        include: [
          {
            model: db.Product,
            as: "product",
            where: { is_active: true },
            required: true,
          },
        ],
      },
    ],
  });

  const count = cartItems.reduce((acc, item) => acc + item.quantity, 0);
  res.json({ success: true, count });
});
