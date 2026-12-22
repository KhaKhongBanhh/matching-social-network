const nodemailer = require('nodemailer');

let transporter;

function mailTransport() {
  if (transporter) return transporter;
  const required = ['MAIL_HOST', 'MAIL_USER', 'MAIL_PASS', 'MAIL_FROM'];
  const missing = required.filter(key => !process.env[key]?.trim());
  if (missing.length) throw new Error(`Thiếu cấu hình email: ${missing.join(', ')}`);

  const port = Number(process.env.MAIL_PORT || 587);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('MAIL_PORT không hợp lệ');
  const secureValue = process.env.MAIL_SECURE;
  if (secureValue && !['true', 'false'].includes(secureValue)) throw new Error('MAIL_SECURE phải là true hoặc false');
  const secure = secureValue ? secureValue === 'true' : port === 465;
  if ((port === 465) !== secure) throw new Error('Dùng MAIL_SECURE=true cho cổng 465, false cho cổng STARTTLS');

  transporter = nodemailer.createTransport({
    host: process.env.MAIL_HOST.trim(),
    port,
    secure,
    requireTLS: !secure,
    auth: { user: process.env.MAIL_USER.trim(), pass: process.env.MAIL_PASS },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 20000,
  });
  return transporter;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

const sendEmail = async (to, subject, html, text) => {
  const result = await mailTransport().sendMail({ from: process.env.MAIL_FROM, to, subject, html, text });
  if (!result.accepted?.length || result.rejected?.length) {
    throw new Error('Máy chủ email chưa chấp nhận thư');
  }
  return result;
};

const sendVerificationEmail = async (to, token) => {
  const origin = new URL(process.env.CLIENT_URL);
  if (!['http:', 'https:'].includes(origin.protocol) || origin.username || origin.password) {
    throw new Error('CLIENT_URL phải là địa chỉ HTTP hoặc HTTPS của ứng dụng');
  }
  const verifyUrl = new URL('/verify-email', origin);
  verifyUrl.searchParams.set('token', token);
  const link = verifyUrl.href;
  const html = `
    <h1>Xác thực email của bạn trên Gần</h1>
    <p>Nhấn vào liên kết để hoàn tất tạo tài khoản:</p>
    <p><a href="${escapeHtml(link)}">Xác thực tài khoản</a></p>
    <p>Liên kết có hiệu lực trong 24 giờ.</p>
    <p>Nếu bạn không yêu cầu tạo tài khoản, hãy bỏ qua email này.</p>
  `;
  const text = `Xác thực tài khoản Gần: ${link}\nLiên kết có hiệu lực trong 24 giờ. Nếu bạn không yêu cầu tạo tài khoản, hãy bỏ qua email này.`;
  return sendEmail(to, 'Xác thực tài khoản Gần', html, text);
};

const sendPasswordResetEmail = async (to, otp) => {
  const html = `
    <h1>Đặt lại mật khẩu Gần</h1>
    <p>Mã OTP của bạn: <strong>${escapeHtml(otp)}</strong></p>
    <p>Mã có hiệu lực trong 15 phút. Không chia sẻ mã này với người khác.</p>
  `;
  return sendEmail(to, 'Đặt lại mật khẩu Gần', html,
    `Mã OTP đặt lại mật khẩu Gần: ${otp}\nMã có hiệu lực trong 15 phút. Không chia sẻ mã này với người khác.`);
};

// Checks connectivity and authentication without sending any email.
const verifyMailConnection = async () => mailTransport().verify();

const sendRegistrationCode = (to, code) => {
  const subject = 'Mã xác thực đăng ký Gần';
  const text = `Mã xác thực của bạn là ${code}. Mã có hiệu lực trong 1 phút 30 giây.`;
  return sendEmail(to, subject, `<p>Mã xác thực của bạn là <strong>${code}</strong>.</p><p>Mã có hiệu lực trong 1 phút 30 giây.</p>`, text);
};

module.exports = { sendEmail, sendRegistrationCode, sendVerificationEmail, sendPasswordResetEmail, verifyMailConnection };
