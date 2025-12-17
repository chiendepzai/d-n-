// src/controllers/authController.js
const db = require("../models");
const bcrypt = require("bcryptjs");
const asyncHandler = require("express-async-handler");
const sendEmail = require("../utils/sendEmail");
const crypto = require("crypto");
const { Op } = require("sequelize");
const { registerSchema } = require("../validation/authValidation");
const logger = require("../config/logger");

// Import bộ utils token mới
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  decodeToken,
} = require("../utils/token");

// Cấu hình Cookie chuẩn
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: false, // <--- BẮT BUỘC LÀ FALSE KHI CHẠY LOCALHOST
  sameSite: "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

// ===============================
// 1. ĐĂNG KÝ (Giữ nguyên logic của bạn)
// ===============================
exports.register = asyncHandler(async (req, res) => {
  const { error, value } = registerSchema.validate(req.body, {
    abortEarly: false,
  });
  if (error) {
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message });
  }

  const { email, password, name, phone } = value;

  const existingUser = await db.User.findOne({ where: { email } });
  if (existingUser) {
    return res
      .status(400)
      .json({ success: false, message: "Email đã được sử dụng" });
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);

  const verificationToken = crypto.randomBytes(32).toString("hex");
  const hashedToken = crypto
    .createHash("sha256")
    .update(verificationToken)
    .digest("hex");
  const tokenExpires = new Date(Date.now() + 15 * 60 * 1000);

  try {
    const verificationURL = `${process.env.FRONTEND_URL}/verify/${verificationToken}`;
    const message = `
      <h1>Xác minh tài khoản</h1>
      <p>Cảm ơn ${name} đã đăng ký!</p>
      <a href="${verificationURL}" target="_blank">Kích hoạt ngay</a>
    `;
    await sendEmail({
      email: email,
      subject: "Xác minh tài khoản",
      html: message,
    });
  } catch (error) {
    logger.error("Lỗi gửi mail:", error);
    return res.status(500).json({ success: false, message: "Lỗi gửi email." });
  }

  await db.User.create({
    phone: phone || null,
    email,
    password: hashedPassword,
    name,
    role: "user",
    verification_token: hashedToken,
    verification_token_expires: tokenExpires,
    isActive: false,
  });

  res.status(201).json({
    success: true,
    message: "Đăng ký thành công! Vui lòng kiểm tra email.",
  });
});

// ===============================
// 2. XÁC MINH EMAIL (Giữ nguyên)
// ===============================
// authController.js
// authController.js - exports.verifyEmail

exports.verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

  const user = await db.User.findOne({
    where: {
      verification_token: hashedToken,
      verification_token_expires: { [Op.gt]: Date.now() },
    },
  });

  // Kiểm tra token không hợp lệ hoặc hết hạn
  if (!user) {
    return res.status(400).json({
      success: false,
      message: "Link xác thực không hợp lệ hoặc đã hết hạn. Vui lòng đăng ký lại.",
    });
  }

  // Kiểm tra tài khoản đã được kích hoạt chưa
  if (user.isActive && user.email_verified_at) {
    return res.status(400).json({
      success: false,
      message: "Tài khoản này đã được xác thực trước đó. Bạn có thể đăng nhập ngay.",
    });
  }

  // Cập nhật trạng thái kích hoạt
  user.email_verified_at = new Date();
  user.verification_token = null;
  user.verification_token_expires = null;
  user.isActive = true; // ✅ QUAN TRỌNG: Kích hoạt tài khoản
  await user.save();

  // Gửi email chào mừng (Optional)
  try {
    await sendEmail({
      email: user.email,
      subject: "Chào mừng đến với AoFitOnline! 🎉",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #667eea;">Chào mừng ${user.name}!</h2>
          <p>Tài khoản của bạn đã được kích hoạt thành công.</p>
          <p>Bạn có thể đăng nhập và bắt đầu mua sắm ngay bây giờ.</p>
          <a href="${process.env.FRONTEND_URL}/login" 
             style="display: inline-block; padding: 12px 30px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; text-decoration: none; border-radius: 25px; margin-top: 20px;">
            Đăng nhập ngay
          </a>
          <p style="margin-top: 30px; color: #666; font-size: 14px;">
            Nếu bạn gặp vấn đề, vui lòng liên hệ <a href="mailto:support@aofitonline.com">support@aofitonline.com</a>
          </p>
        </div>
      `,
    });
  } catch (err) {
    logger.warn("Không gửi được email chào mừng:", err);
    // Không throw error vì xác thực đã thành công
  }

  res.json({
    success: true,
    message: "Xác thực email thành công! Bạn có thể đăng nhập ngay.",
  });
});

// ===============================
// 3. ĐĂNG NHẬP (Logic mới: DB Token)
// ===============================
exports.login = asyncHandler(async (req, res) => {
  const { username, password, rememberMe } = req.body;

  // Tìm user theo email hoặc phone
  const user = await db.User.findOne({
    where: { [Op.or]: [{ email: username }, { phone: username }] },
  });

  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res
      .status(401)
      .json({ success: false, message: "Sai tài khoản hoặc mật khẩu" });
  }

  if (!user.isActive) {
    return res
      .status(403)
      .json({ success: false, message: "Tài khoản bị khóa" });
  }

  // Tạo Token
  const accessToken = generateAccessToken(user);
const refreshToken = generateRefreshToken(user, rememberMe ? "30d" : "7d");

  // [MỚI] Lưu Refresh Token vào Database
  await db.RefreshToken.create({
    user_id: user.id,
    token: refreshToken, // Lưu trực tiếp token (để so sánh)
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 ngày
    user_agent: req.headers["user-agent"],
    ip_address: req.ip,
  });

  // Gửi Refresh Token qua Cookie
res.cookie("refreshToken", refreshToken, {
  ...COOKIE_OPTIONS,
  maxAge: rememberMe
    ? 30 * 24 * 60 * 60 * 1000 // 30 ngày
    : 7 * 24 * 60 * 60 * 1000, // 7 ngày
});

  res.json({
    success: true,
    token: accessToken,
    user: {
      id: user.id,
      name: user.name,
      role: user.role,
      avatar: user.avatar,
    },
  });
});

// ===============================
// 4. REFRESH TOKEN (Logic mới: Token Rotation)
// ===============================
exports.refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken } = req.cookies;
  if (!refreshToken) {
    return res
      .status(401)
      .json({ success: false, message: "Không tìm thấy phiên đăng nhập" });
  }

  // Tìm token trong DB
  const storedToken = await db.RefreshToken.findOne({
    where: { token: refreshToken },
  });

  // [CẢNH BÁO] Nếu token không có trong DB nhưng verify được -> Token cũ bị dùng lại -> HACK
  if (!storedToken) {
    try {
      const decoded = verifyRefreshToken(refreshToken);
      // Hủy diệt toàn bộ phiên của user này để bảo vệ
      await db.RefreshToken.destroy({ where: { user_id: decoded.id } });
      return res.status(403).json({
        success: false,
        message:
          "Phát hiện rủi ro bảo mật! Tài khoản đã bị đăng xuất khỏi mọi nơi.",
      });
    } catch (e) {
      return res
        .status(403)
        .json({ success: false, message: "Token không hợp lệ" });
    }
  }

  // Token có trong DB -> Verify
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch (err) {
    // Nếu token hết hạn thực sự -> Xóa khỏi DB cho sạch
    await storedToken.destroy();
    return res
      .status(403)
      .json({ success: false, message: "Phiên đăng nhập hết hạn" });
  }

  const user = await db.User.findByPk(decoded.id);
  if (!user || !user.isActive) {
    return res
      .status(403)
      .json({ success: false, message: "Tài khoản không khả dụng" });
  }

  // [XOAY VÒNG] Xóa token cũ, tạo token mới
  await storedToken.destroy();

  const newAccessToken = generateAccessToken(user);
  const newRefreshToken = generateRefreshToken(user);

  await db.RefreshToken.create({
    user_id: user.id,
    token: newRefreshToken,
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    user_agent: req.headers["user-agent"],
    ip_address: req.ip,
  });

  res.cookie("refreshToken", newRefreshToken, COOKIE_OPTIONS);
  res.json({ success: true, token: newAccessToken });
});

// ===============================
// 5. ĐĂNG XUẤT (Logic mới: Database Blacklist)
// ===============================
exports.logout = asyncHandler(async (req, res) => {
  // 1. Xử lý Refresh Token (Cookie) -> Xóa khỏi DB
  const { refreshToken } = req.cookies;
  if (refreshToken) {
    await db.RefreshToken.destroy({ where: { token: refreshToken } });
  }

  // 2. Xử lý Access Token (Header) -> Thêm vào Blacklist
  const authHeader = req.headers["authorization"];
  if (authHeader && authHeader.startsWith("Bearer")) {
    const accessToken = authHeader.split(" ")[1];
    const decoded = decodeToken(accessToken); // Decode để lấy thời gian hết hạn

    if (decoded && decoded.exp) {
      await db.BlacklistedToken.create({
        token: accessToken,
        expires_at: new Date(decoded.exp * 1000), // Convert UNIX timestamp sang Date
      });
    }
  }

  res.clearCookie("refreshToken", COOKIE_OPTIONS);
  res.json({ success: true, message: "Đăng xuất thành công" });
});

// ===============================
// 6. CÁC HÀM KHÁC
// ===============================
exports.getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user });
});



// ... (Các code cũ giữ nguyên)

// ===============================
// ❓ QUÊN MẬT KHẨU (Gửi OTP)
// ===============================
exports.forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;

  // 1. Tìm user
  const user = await db.User.findOne({ where: { email } });
  if (!user) {
    return res.status(404).json({ message: "Email không tồn tại trong hệ thống" });
  }

  // 2. Tạo OTP ngẫu nhiên (6 số)
  const otp = Math.floor(100000 + Math.random() * 900000).toString();

  // 3. Lưu OTP vào DB (Tạm dùng cột verification_token để đỡ phải sửa DB)
  // Thời hạn 15 phút
  user.verification_token = otp; 
  user.verification_token_expires = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();

  // 4. Gửi Email
  try {
    const message = `
      <h1>Yêu cầu đặt lại mật khẩu</h1>
      <p>Mã OTP xác thực của bạn là:</p>
      <h2 style="color: red; letter-spacing: 5px;">${otp}</h2>
      <p>Mã này có hiệu lực trong 15 phút.</p>
    `;
    
    await sendEmail({
      email: user.email,
      subject: "Đặt lại mật khẩu - Shop Thời Trang",
      html: message,
    });

    res.json({ success: true, message: "Mã OTP đã được gửi đến email của bạn" });
  } catch (error) {
    user.verification_token = null;
    user.verification_token_expires = null;
    await user.save();
    return res.status(500).json({ message: "Lỗi gửi email, vui lòng thử lại sau" });
  }
});

// ===============================
// 🔄 ĐẶT LẠI MẬT KHẨU (Reset)
// ===============================
exports.resetPassword = asyncHandler(async (req, res) => {
  const { email, otp, newPassword } = req.body;

  // 1. Tìm user với OTP còn hạn
  const user = await db.User.findOne({
    where: {
      email,
      verification_token: otp,
      verification_token_expires: { [Op.gt]: new Date() }, // Còn hạn
    },
  });

  if (!user) {
    return res.status(400).json({ message: "Mã OTP không đúng hoặc đã hết hạn" });
  }

  // 2. Hash mật khẩu mới
  const salt = await bcrypt.genSalt(10);
  user.password = await bcrypt.hash(newPassword, salt);

  // 3. Xóa OTP sau khi dùng xong
  user.verification_token = null;
  user.verification_token_expires = null;
  await user.save();

  res.json({ success: true, message: "Đổi mật khẩu thành công! Vui lòng đăng nhập lại." });
});