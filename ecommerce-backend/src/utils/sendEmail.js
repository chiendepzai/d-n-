const nodemailer = require("nodemailer");

const sendEmail = async (options) => {
  // 1. Tạo "Người vận chuyển" (Transporter)
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  // 2. Định nghĩa nội dung mail
  const mailOptions = {
    from: `Shop Thời Trang <${process.env.EMAIL_USER}>`,
    to: options.email,
    subject: options.subject,
    html: options.html,
  };

  // 3. Gửi mail
  try {
    await transporter.sendMail(mailOptions);
    console.log("Email xác thực đã được gửi!");
  } catch (error) {
    console.error("Lỗi khi gửi mail:", error);
    throw new Error("Gửi email thất bại"); // Ném lỗi để controller bắt
  }
};

module.exports = sendEmail;
