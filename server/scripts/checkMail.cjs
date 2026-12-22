'use strict';

require('dotenv').config({ path: require('node:path').resolve(__dirname, '../.env'), quiet: true });
const { verifyMailConnection, sendEmail } = require('../utils/emailService');

async function main() {
  const args = process.argv.slice(2);
  if (args.length && (args.length !== 2 || args[0] !== '--to' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(args[1]))) {
    throw new Error('Dùng npm run mail:check hoặc npm run mail:check -- --to email@example.com');
  }
  const missing = ['MAIL_HOST', 'MAIL_USER', 'MAIL_PASS', 'MAIL_FROM'].filter(key => !process.env[key]?.trim());
  if (missing.length) throw new Error('Thiếu cấu hình: ' + missing.join(', '));
  try {
    await verifyMailConnection();
    console.log('SMTP đã kết nối và xác thực thành công.');
    if (args.length) {
      await sendEmail(args[1], 'Kiểm tra gửi email Gần',
        '<p>Gần đã kết nối dịch vụ gửi email. Hãy kiểm tra hộp thư và thư rác để xác nhận đã nhận được thư thử.</p>',
        'Gần đã kết nối dịch vụ gửi email. Đây là thư thử cấu hình.');
      console.log('SMTP đã chấp nhận thư thử. Kiểm tra hộp thư và nhật ký Transactional trên Brevo.');
    }
  } catch (error) {
    // Never print SMTP replies, recipient addresses, passwords or verification tokens.
    const known = ['EAUTH', 'ETIMEDOUT', 'ECONNECTION', 'ECONNREFUSED', 'ENOTFOUND', 'ESOCKET', 'EENVELOPE'];
    const code = known.includes(error.code) ? error.code : 'MAIL_CHECK_FAILED';
    throw new Error('Kiểm tra mail thất bại (' + code + '). Kiểm tra cấu hình SMTP, người gửi và trạng thái tài khoản Brevo.');
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
