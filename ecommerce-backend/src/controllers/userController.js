// File: src/controllers/userController.js
const { Op } = require("sequelize");
const db = require("../models");
const bcrypt = require("bcryptjs");
const crypto = require("crypto"); // Đưa lên đầu
const asyncHandler = require("express-async-handler");
const sendEmail = require("../utils/sendEmail"); // Đưa lên đầu
const logger = require("../config/logger");

// Import Joi validation
const {
  addressSchema,
  changePasswordSchema,
  updateProfileSchema,
  addressSchema: addressAddSchema, // Nếu cần alias
} = require("../validation/userValidation");

// --- QUẢN LÝ OTP TẠM THỜI (Lưu trong RAM) ---
// Lưu ý: Nếu restart server, mã OTP đang chờ sẽ bị mất.
// Để tối ưu cho Production, nên lưu cái này vào Redis hoặc Database.
const tempStore = new Map();

// ===========================================
// 👤 PROFILE & USER INFO
// ===========================================

// @desc    Lấy thông tin profile
// @route   GET /api/users/profile
exports.getProfile = asyncHandler(async (req, res) => {
  // req.user được gán từ middleware auth
  res.json({ success: true, data: req.user });
});

// Kho lưu trữ OTP tạm thời (Trong thực tế nên dùng Redis)

// ===========================================
// 1. UPDATE PROFILE (CHỈ SỬA TÊN)
// ===========================================
exports.updateProfile = asyncHandler(async (req, res) => {
  // Validate dữ liệu
  const { error, value } = updateProfileSchema.validate(req.body);
  if (error) return res.status(400).json({ success: false, message: error.details[0].message });

  const { name } = value; // CHỈ LẤY NAME, bỏ qua phone/email nếu client có gửi lên

  // Cập nhật tên
  await db.User.update({ name }, { where: { id: req.user.id } });

  // Trả về thông tin mới
  const updatedUser = await db.User.findByPk(req.user.id, {
    attributes: { exclude: ["password", "verification_token"] },
  });

  res.json({
    success: true,
    message: "Cập nhật tên hiển thị thành công",
    data: updatedUser,
  });
});

// ===========================================
// 2. ĐỔI SỐ ĐIỆN THOẠI (XÁC THỰC QUA EMAIL)
// ===========================================

// Bước 1: Gửi yêu cầu -> Server gửi OTP về Email
exports.requestChangePhone = asyncHandler(async (req, res) => {
  const user = req.user;
  const { new_phone } = req.body;

  // Validate số điện thoại
  if (!new_phone || !/^[0-9]{10,11}$/.test(new_phone)) {
    return res.status(400).json({ message: "Số điện thoại không hợp lệ" });
  }

  // Kiểm tra số này đã có ai dùng chưa
  const exists = await db.User.findOne({ where: { phone: new_phone } });
  if (exists) return res.status(400).json({ message: "Số điện thoại này đã được sử dụng" });

  // Tạo OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();

  // Lưu OTP vào bộ nhớ tạm
  tempStore.set(`change_phone_${user.id}`, {
    otp,
    new_phone,
    expires: Date.now() + 5 * 60 * 1000 // Hết hạn sau 5 phút
  });

  // Gửi Mail
  await sendEmail({
    email: user.email,
    subject: "Mã xác thực đổi Số điện thoại",
    html: `
      <h3>Yêu cầu đổi số điện thoại</h3>
      <p>Bạn đang yêu cầu đổi sang số: <b>${new_phone}</b></p>
      <p>Mã OTP xác nhận của bạn là:</p>
      <h1>${otp}</h1>
      <p>Vui lòng không chia sẻ mã này cho bất kỳ ai.</p>
    `
  });

  res.json({ success: true, message: "Mã OTP đã được gửi đến email của bạn." });
});

// Bước 2: Nhập OTP -> Server đổi số điện thoại
exports.verifyChangePhone = asyncHandler(async (req, res) => {
  const user = req.user;
  const { otp } = req.body;

  const data = tempStore.get(`change_phone_${user.id}`);

  // Kiểm tra OTP
  if (!data || data.otp !== otp || Date.now() > data.expires) {
    return res.status(400).json({ message: "Mã OTP không đúng hoặc đã hết hạn" });
  }

  // Cập nhật vào DB
  await db.User.update(
    { phone: data.new_phone },
    { where: { id: user.id } }
  );

  // Xóa cache
  tempStore.delete(`change_phone_${user.id}`);

  res.json({ success: true, message: "Đổi số điện thoại thành công!" });
});


// ===========================================
// 3. ĐỔI EMAIL (QUY TRÌNH 4 BƯỚC)
// ===========================================

// B1: Gửi OTP về mail cũ
exports.requestChangeEmail = asyncHandler(async (req, res) => {
  const user = req.user;
  const { new_email } = req.body;

  const exists = await db.User.findOne({ where: { email: new_email } });
  if (exists) return res.status(400).json({ message: "Email này đã được sử dụng" });

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  tempStore.set(`change_email_old_${user.id}`, { otp, new_email, expires: Date.now() + 5 * 60 * 1000 });

  await sendEmail({ email: user.email, subject: "Xác nhận đổi Email - Bước 1", html: `Mã OTP xác thực email cũ: <b>${otp}</b>` });
  res.json({ success: true, message: "OTP đã gửi đến email hiện tại." });
});

// B2: Xác thực OTP mail cũ -> Lấy Session Token
exports.verifyOldEmailOtp = asyncHandler(async (req, res) => {
  const user = req.user;
  const { otp } = req.body;
  const data = tempStore.get(`change_email_old_${user.id}`);

  if (!data || data.otp !== otp || Date.now() > data.expires) return res.status(400).json({ message: "OTP không đúng hoặc hết hạn" });

  const sessionToken = crypto.randomBytes(32).toString("hex");
  tempStore.set(`change_email_session_${user.id}`, { token: sessionToken, new_email: data.new_email, expires: Date.now() + 15 * 60 * 1000 });
  
  res.json({ success: true, session_token: sessionToken });
});

// B3: Gửi OTP về mail mới (cần Session Token)
exports.sendNewEmailOtp = asyncHandler(async (req, res) => {
  const user = req.user;
  const { session_token } = req.body;
  const session = tempStore.get(`change_email_session_${user.id}`);

  if (!session || session.token !== session_token) return res.status(400).json({ message: "Phiên làm việc không hợp lệ" });

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  tempStore.set(`change_email_new_${user.id}`, { otp, new_email: session.new_email, expires: Date.now() + 5 * 60 * 1000 });

  await sendEmail({ email: session.new_email, subject: "Xác nhận đổi Email - Bước 2", html: `Mã OTP xác thực email mới: <b>${otp}</b>` });
  res.json({ success: true, message: "OTP đã gửi đến email mới." });
});

// B4: Xác thực OTP mail mới -> Hoàn tất
exports.confirmChangeEmail = asyncHandler(async (req, res) => {
  const user = req.user;
  const { session_token, otp } = req.body;
  const session = tempStore.get(`change_email_session_${user.id}`);
  const data = tempStore.get(`change_email_new_${user.id}`);

  if (!session || !data || session.token !== session_token || data.otp !== otp) {
    return res.status(400).json({ message: "OTP hoặc phiên làm việc không đúng" });
  }

  await db.User.update({ email: data.new_email }, { where: { id: user.id } });

  // Dọn dẹp bộ nhớ
  tempStore.delete(`change_email_old_${user.id}`);
  tempStore.delete(`change_email_session_${user.id}`);
  tempStore.delete(`change_email_new_${user.id}`);

  res.json({ success: true, message: "Đổi Email thành công!" });
});

// @desc    Đổi mật khẩu
// @route   PUT /api/users/change-password
exports.changePassword = asyncHandler(async (req, res) => {
  const { error, value } = changePasswordSchema.validate(req.body);
  if (error) {
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message });
  }

  const { currentPassword, newPassword } = value;
  const user = await db.User.findByPk(req.user.id);

  if (!user)
    return res.status(404).json({ message: "Không tìm thấy người dùng" });

  const isMatch = await bcrypt.compare(currentPassword, user.password);
  if (!isMatch)
    return res.status(400).json({ message: "Mật khẩu hiện tại không đúng" });

  const salt = await bcrypt.genSalt(10);
  user.password = await bcrypt.hash(newPassword, salt);
  await user.save();
// ========== THÊM ĐOẠN NÀY ==========
  // 1. Blacklist Access Token hiện tại
  const authHeader = req.headers["authorization"];
  if (authHeader && authHeader.startsWith("Bearer")) {
    const accessToken = authHeader.split(" ")[1];
    const decoded = decodeToken(accessToken);
    
    if (decoded && decoded.exp) {
      await db.BlacklistedToken.create({
        token: accessToken,
        expires_at: new Date(decoded.exp * 1000),
      });
    }
  }

  // 2. Xóa tất cả Refresh Token của user này
  await db.RefreshToken.destroy({ where: { user_id: user.id } });
  
  // 3. Xóa Cookie Refresh Token
  res.clearCookie("refreshToken", {
    httpOnly: true,
    secure: false,
    sameSite: "lax",
  });
  // ====================================

  res.json({ 
    success: true, 
    message: "Đổi mật khẩu thành công. Vui lòng đăng nhập lại.",
    requireLogin: true // Flag để frontend biết cần redirect
  });
});

// ===========================================
// 🏠 QUẢN LÝ ĐỊA CHỈ (ADDRESS)
// ===========================================

// @desc    Lấy danh sách địa chỉ
exports.getAddresses = asyncHandler(async (req, res) => {
  const addresses = await db.Address.findAll({
    where: { user_id: req.user.id },
    order: [["is_active", "DESC"]], // Đưa địa chỉ mặc định lên đầu
  });
  res.json({ success: true, data: addresses });
});

// @desc    Thêm địa chỉ mới
exports.addAddress = asyncHandler(async (req, res) => {
  const { error, value } = addressSchema.validate(req.body);
  if (error)
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message });

  const { full_name, phone, street_address, city, is_active } = value;

  // Nếu đặt làm mặc định, bỏ mặc định các địa chỉ cũ
  if (is_active) {
    await db.Address.update(
      { is_active: false },
      { where: { user_id: req.user.id } }
    );
  }

  const newAddress = await db.Address.create({
    user_id: req.user.id,
    full_name,
    phone,
    street_address,
    city: city || "",
    is_active: is_active || false,
  });

  res.status(201).json({ success: true, data: newAddress });
});

// @desc    Cập nhật địa chỉ
exports.updateAddress = asyncHandler(async (req, res) => {
  const { error, value } = addressSchema.validate(req.body);
  if (error)
    return res
      .status(400)
      .json({ success: false, message: error.details[0].message });

  const { full_name, phone, street_address, city, is_active } = value;

  if (is_active) {
    await db.Address.update(
      { is_active: false },
      { where: { user_id: req.user.id, id: { [Op.ne]: req.params.id } } }
    );
  }

  const [rowsUpdated] = await db.Address.update(
    { full_name, phone, street_address, city, is_active },
    { where: { id: req.params.id, user_id: req.user.id } }
  );

  if (rowsUpdated === 0)
    return res.status(404).json({ message: "Không tìm thấy địa chỉ" });

  const updatedAddress = await db.Address.findByPk(req.params.id);
  res.json({ success: true, data: updatedAddress });
});

// @desc    Xóa địa chỉ
exports.deleteAddress = asyncHandler(async (req, res) => {
  const rowsDeleted = await db.Address.destroy({
    where: { id: req.params.id, user_id: req.user.id },
  });
  if (rowsDeleted === 0)
    return res.status(404).json({ message: "Không tìm thấy địa chỉ" });

  res.json({ success: true, message: "Xóa địa chỉ thành công" });
});

// ===========================================
// 👑 ADMIN MANAGEMENT
// ===========================================

exports.getAllUsers = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, search } = req.query;
  const offset = (parseInt(page) - 1) * parseInt(limit);

  let whereClause = {};
  if (search) {
    whereClause = {
      [Op.or]: [
        { name: { [Op.like]: `%${search}%` } },
        { email: { [Op.like]: `%${search}%` } },
      ],
    };
  }

  const { count, rows } = await db.User.findAndCountAll({
    where: whereClause,
    attributes: { exclude: ["password", "verification_token"] },
    order: [["createdAt", "DESC"]],
    offset: offset,
    limit: parseInt(limit),
  });

  res.json({
    success: true,
    data: rows,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total: count,
      totalPages: Math.ceil(count / parseInt(limit)),
    },
  });
});

exports.getUserById = asyncHandler(async (req, res) => {
  const user = await db.User.findByPk(req.params.id, {
    attributes: { exclude: ["password", "verification_token"] },
  });
  if (!user) return res.status(404).json({ message: "Không tìm thấy user" });
  res.json({ success: true, data: user });
});

exports.createUserByAdmin = asyncHandler(async (req, res) => {
  const { name, email, phone, password, role } = req.body;

  const exists = await db.User.findOne({ where: { email } });
  if (exists) return res.status(400).json({ message: "Email đã tồn tại" });

  const hashed = await bcrypt.hash(password, 10);

  const newUser = await db.User.create({
    name,
    email,
    phone,
    role: role || "user",
    password: hashed,
    isActive: true,
    email_verified_at: new Date(),
    verification_token: null,
  });

  res
    .status(201)
    .json({ success: true, message: "Tạo user thành công", data: newUser });
});

exports.updateUserByAdmin = asyncHandler(async (req, res) => {
  const { name, email, phone, role, isActive } = req.body;
  const user = await db.User.findByPk(req.params.id);

  if (!user) return res.status(404).json({ message: "User không tồn tại" });

  await user.update({ name, email, phone, role, isActive });
  res.json({ success: true, message: "Cập nhật thành công", data: user });
});

exports.deleteUserByAdmin = asyncHandler(async (req, res) => {
  const user = await db.User.findByPk(req.params.id);
  if (!user) return res.status(404).json({ message: "User không tồn tại" });

  await user.destroy();
  res.json({ success: true, message: "Xoá user thành công" });
});

// ===========================================
// 📧 CHANGE EMAIL (OTP FLOW)
// ===========================================

exports.requestChangeEmail = asyncHandler(async (req, res) => {
  const user = req.user;
  const { new_email } = req.body;

  const exists = await db.User.findOne({ where: { email: new_email } });
  if (exists) return res.status(400).json({ message: "Email đã tồn tại" });

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  tempStore.set(`old_${user.id}`, {
    otp,
    new_email,
    expires: Date.now() + 5 * 60 * 1000,
  });

  await sendEmail({
    email: user.email,
    subject: "Xác nhận đổi email",
    html: `Mã OTP: <b>${otp}</b>`,
  });
  res.json({ success: true, message: "OTP đã gửi đến email cũ" });
});

exports.verifyOldEmailOtp = asyncHandler(async (req, res) => {
  const user = req.user;
  const { otp } = req.body;
  const data = tempStore.get(`old_${user.id}`);

  if (!data || data.otp !== otp || Date.now() > data.expires) {
    return res.status(400).json({ message: "OTP không hợp lệ hoặc hết hạn" });
  }

  const sessionToken = crypto.randomBytes(32).toString("hex");
  tempStore.set(`session_${user.id}`, {
    token: sessionToken,
    new_email: data.new_email,
    expires: Date.now() + 10 * 60 * 1000,
  });

  res.json({ success: true, session_token: sessionToken });
});

exports.sendNewEmailOtp = asyncHandler(async (req, res) => {
  const { session_token } = req.body; // new_email đã lưu trong session
  const user = req.user;
  const session = tempStore.get(`session_${user.id}`);

  if (!session || session.token !== session_token)
    return res.status(400).json({ message: "Phiên không hợp lệ" });

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  tempStore.set(`new_${user.id}`, {
    otp,
    new_email: session.new_email,
    expires: Date.now() + 5 * 60 * 1000,
  });

  await sendEmail({
    email: session.new_email,
    subject: "Xác nhận email mới",
    html: `Mã OTP: <b>${otp}</b>`,
  });
  res.json({ success: true, message: "OTP đã gửi đến email mới" });
});

exports.confirmChangeEmail = asyncHandler(async (req, res) => {
  const user = req.user;
  const { session_token, otp } = req.body;

  const session = tempStore.get(`session_${user.id}`);
  const data = tempStore.get(`new_${user.id}`);

  if (!session || !data || session.token !== session_token)
    return res.status(400).json({ message: "Phiên không hợp lệ" });
  if (otp !== data.otp)
    return res.status(400).json({ message: "OTP không đúng" });

  await db.User.update({ email: data.new_email }, { where: { id: user.id } });

  tempStore.delete(`session_${user.id}`);
  tempStore.delete(`old_${user.id}`);
  tempStore.delete(`new_${user.id}`);

  res.json({ success: true, message: "Cập nhật email thành công" });
});


exports.toggleUserActive = asyncHandler(async (req, res) => {
  const user = await db.User.findByPk(req.params.id);
  if (!user) return res.status(404).json({ message: "User không tồn tại" });

  // Đảo ngược trạng thái
  user.isActive = !user.isActive;
  await user.save();

  res.json({
    success: true,
    message: user.isActive ? "Đã mở khóa tài khoản" : "Đã khóa tài khoản",
    data: user,
  });
});