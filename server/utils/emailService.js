const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST,
  port: process.env.MAIL_PORT,
  secure: false,
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
  },
});

/**
 * Gửi email
 * @param {string} to - Email người nhận
 * @param {string} subject - Tiêu đề
 * @param {string} html - Nội dung HTML
 */
const sendEmail = async (to, subject, html) => {
  const mailOptions = {
    from: process.env.MAIL_FROM,
    to,
    subject,
    html,
  };
  return transporter.sendMail(mailOptions);
};

/**
 * Gửi email xác thực
 */
const sendVerificationEmail = async (to, token) => {
  const verifyUrl = `${process.env.CLIENT_URL}/verify-email?token=${token}`;
  const html = `
    <h1>Xác thực email</h1>
    <p>Nhấn vào link dưới đây để xác thực tài khoản:</p>
    <a href="${verifyUrl}">${verifyUrl}</a>
    <p>Link này sẽ hết hạn sau 24 giờ.</p>
  `;
  return sendEmail(to, 'Xác thực tài khoản - Matching Social Network', html);
};

/**
 * Gửi OTP reset password
 */
const sendPasswordResetEmail = async (to, otp) => {
  const html = `
    <h1>Đặt lại mật khẩu</h1>
    <p>Mã OTP của bạn: <strong>${otp}</strong></p>
    <p>Mã này sẽ hết hạn sau 15 phút.</p>
  `;
  return sendEmail(to, 'Đặt lại mật khẩu - Matching Social Network', html);
};

module.exports = { sendEmail, sendVerificationEmail, sendPasswordResetEmail };
