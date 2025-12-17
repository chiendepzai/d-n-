// File: src/models/index.js
const { sequelize } = require("../config/database");
const { Sequelize } = require("sequelize");

// --- Import TẤT CẢ model (tên Tiếng Anh) ---
const User = require("./User");
const Category = require("./Category");
const Product = require("./Product");
const Variant = require("./Variant");
const Color = require("./Color");
const Size = require("./Size");
const ProductImage = require("./ProductImage");
const Order = require("./Order");
const OrderItem = require("./OrderItem");
const Address = require("./Address");
const Review = require("./Review");
const PaymentMethod = require("./PaymentMethod");
const Post = require("./Post");
const WishlistItem = require("./WishlistItem");
const CartItem = require("./CartItem");
const Brand = require("./Brand");
const Voucher = require("./Voucher");
const VoucherUse = require("./VoucherUse");
const Promotion = require("./Promotion");
const PromotionProduct = require("./PromotionProduct");
const PromotionCategory = require("./PromotionCategory");
const PromotionBrand = require("./PromotionBrand");
const RefreshToken = require("./RefreshToken");
const BlacklistedToken = require("./BlacklistedToken");

// ----------------------------------------------------
// ĐỊNH NGHĨA CÁC MỐI QUAN HỆ (100% Tiếng Anh)
// ----------------------------------------------------

// ----- Quan hệ Category (Cây) -----
Category.hasMany(Category, { foreignKey: "parent_id", as: "children" });
Category.belongsTo(Category, { foreignKey: "parent_id", as: "parent" });

// ----- Quan hệ Product -----
Category.hasMany(Product, { foreignKey: "category_id", as: "products" });
Product.belongsTo(Category, { foreignKey: "category_id", as: "category" });

Brand.hasMany(Product, { foreignKey: "brand_id", as: "products" });
Product.belongsTo(Brand, { foreignKey: "brand_id", as: "brand" });

Product.hasMany(Variant, { foreignKey: "product_id", as: "variants" });
Variant.belongsTo(Product, { foreignKey: "product_id", as: "product" });

Product.hasMany(ProductImage, { foreignKey: "product_id", as: "images" });
ProductImage.belongsTo(Product, { foreignKey: "product_id", as: "product" });

Product.hasMany(Review, { foreignKey: "product_id", as: "reviews" });
Review.belongsTo(Product, { foreignKey: "product_id", as: "product" });

// ----- Quan hệ Variant -----
Color.hasMany(Variant, { foreignKey: "color_id", as: "variants" });
Variant.belongsTo(Color, { foreignKey: "color_id", as: "color" });

Size.hasMany(Variant, { foreignKey: "size_id", as: "variants" });
Variant.belongsTo(Size, { foreignKey: "size_id", as: "size" });

// ----- Quan hệ User -----
User.hasMany(Order, { foreignKey: "user_id", as: "orders" });
Order.belongsTo(User, { foreignKey: "user_id", as: "user" });

User.hasMany(Address, { foreignKey: "user_id", as: "addresses" });
Address.belongsTo(User, { foreignKey: "user_id", as: "user" });

User.hasMany(Review, { foreignKey: "user_id", as: "reviews" });
Review.belongsTo(User, { foreignKey: "user_id", as: "user" });

// ----- Quan hệ Order -----
Order.hasMany(OrderItem, { foreignKey: "order_id", as: "items" });
OrderItem.belongsTo(Order, { foreignKey: "order_id", as: "order" });

Order.belongsTo(Address, { foreignKey: "address_id", as: "shippingAddress" });
Order.belongsTo(PaymentMethod, {
  foreignKey: "payment_method_id",
  as: "paymentMethod",
});
Order.belongsTo(Voucher, { foreignKey: "voucher_id", as: "voucher" });

// Quan hệ OrderItem với Product và Variant
Product.hasMany(OrderItem, { foreignKey: "product_id", as: "orderItems" });
OrderItem.belongsTo(Product, { foreignKey: "product_id", as: "product" });

Variant.hasMany(OrderItem, { foreignKey: "variant_id", as: "orderItems" });
OrderItem.belongsTo(Variant, { foreignKey: "variant_id", as: "variant" });

// ----- Quan hệ Nhiều-Nhiều (Voucher) -----
User.belongsToMany(Voucher, {
  through: VoucherUse,
  foreignKey: "user_id",
  otherKey: "voucher_id",
  as: "usedVouchers",
});
Voucher.belongsToMany(User, {
  through: VoucherUse,
  foreignKey: "voucher_id",
  otherKey: "user_id",
  as: "users",
});
// Liên kết Bảng Nối với Order
Order.hasOne(VoucherUse, { foreignKey: "order_id", as: "voucherUse" });
VoucherUse.belongsTo(Order, { foreignKey: "order_id" });

// ----- Quan hệ Nhiều-Nhiều (Promotion) -----
Product.belongsToMany(Promotion, {
  through: PromotionProduct,
  foreignKey: "product_id",
  otherKey: "promotion_id",
  as: "promotions",
});
Promotion.belongsToMany(Product, {
  through: PromotionProduct,
  foreignKey: "promotion_id",
  otherKey: "product_id",
  as: "products",
});
Category.belongsToMany(Promotion, {
  through: PromotionCategory,
  foreignKey: "category_id",
  otherKey: "promotion_id",
  as: "promotions",
});
Promotion.belongsToMany(Category, {
  through: PromotionCategory,
  foreignKey: "promotion_id",
  otherKey: "category_id",
  as: "categories",
});
Brand.belongsToMany(Promotion, {
  through: PromotionBrand,
  foreignKey: "brand_id",
  otherKey: "promotion_id",
  as: "promotions",
});
Promotion.belongsToMany(Brand, {
  through: PromotionBrand,
  foreignKey: "promotion_id",
  otherKey: "brand_id",
  as: "brands",
});

// ----- Quan hệ Giỏ hàng & Yêu thích -----
User.hasMany(CartItem, { foreignKey: "user_id", as: "cartItems" });
CartItem.belongsTo(User, { foreignKey: "user_id", as: "user" });

Variant.hasMany(CartItem, { foreignKey: "variant_id", as: "cartItems" });
CartItem.belongsTo(Variant, { foreignKey: "variant_id", as: "variant" });

User.belongsToMany(Product, {
  through: WishlistItem,
  foreignKey: "user_id",
  otherKey: "product_id",
  as: "wishlist",
});
Product.belongsToMany(User, {
  through: WishlistItem,
  foreignKey: "product_id",
  otherKey: "user_id",
  as: "wishlistedBy",
});

// ----- Quan hệ Post (Bài viết) -----
User.hasMany(Post, { foreignKey: "user_id", as: "posts" });
Post.belongsTo(User, { foreignKey: "user_id", as: "author" });

// 1. Wishlist thuộc về User
WishlistItem.belongsTo(User, { // Dùng biến User, không dùng db.User
  foreignKey: "user_id",
  as: "user",
});

// 2. Wishlist thuộc về Product
WishlistItem.belongsTo(Product, { // Dùng biến Product
  foreignKey: "product_id",
  as: "product", 
});

// (Tùy chọn) Định nghĩa chiều ngược lại
User.hasMany(WishlistItem, { // Dùng biến User
  foreignKey: "user_id",
  as: "wishlistItems",
});


// ----------------------------------------------------
// TẠO ĐỐI TƯỢNG 'db' ĐỂ EXPORT
// ----------------------------------------------------
const db = {
  sequelize,
  Sequelize,
  User,
  Category,
  Product,
  Variant,
  Color,
  Size,
  ProductImage,
  Order,
  OrderItem,
  Address,
  Review,
  PaymentMethod,
  Post,
  WishlistItem,
  CartItem,
  Brand,
  Voucher,
  VoucherUse,
  Promotion,
  PromotionProduct,
  PromotionCategory,
  PromotionBrand,
  RefreshToken,
  BlacklistedToken,
};

module.exports = db;
