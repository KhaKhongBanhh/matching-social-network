'use strict';
const { randomUUID } = require('node:crypto');
const { Writable } = require('node:stream');
const { createInterface } = require('node:readline/promises');
const bcrypt = require('bcryptjs');
const validPassword = require('../account/helpers/adminPassword');
const validator = require('validator');
const { sequelize, models } = require('../../utils/modelRegistry');

const presets = {
  full: ['DASHBOARD_VIEW', 'USER_MANAGE', 'USER_WARN', 'CONTENT_MODERATE', 'DATING_MODERATE', 'REPORT_REVIEW', 'AUDIT_VIEW'],
  review: ['REPORT_REVIEW'],
  audit: ['DASHBOARD_VIEW', 'AUDIT_VIEW'],
};

class InputError extends Error {}
function validate({ username, email, preset }) {
  if (!/^[a-zA-Z0-9_]{3,50}$/.test(username)) throw new InputError('Tên đăng nhập cần 3–50 chữ cái, số hoặc dấu gạch dưới.');
  if (!validator.isEmail(email)) throw new InputError('Email không hợp lệ.');
  if (!Object.hasOwn(presets, preset)) throw new InputError('Chọn full, review hoặc audit.');
  return validator.normalizeEmail(email);
}

async function createAdmin(input) {
  const email = validate(input);
  const { username, password, preset } = input;
  if (!validPassword(password)) {
    throw new InputError('Mật khẩu cần ít nhất 14 ký tự và tối đa 72 byte.');
  }
  const password_hash = await bcrypt.hash(password, 12);
  const permissions = presets[preset];
  return sequelize.transaction(async transaction => {
    // Never upgrade an existing identity or create a social profile.
    const account = await models.Account.create({
      username, email, password_hash, role: 'ADMIN', is_active: true, is_email_verified: true,
    }, { transaction });
    const account_id = account.account_id;
    const profile = await models.AdminProfile.create({ account_id, permissions }, { transaction });
    await models.AdminAuditLog.create({
      actor_account_id: account_id, target_type: 'ADMIN', target_id: account_id,
      action: 'ADMIN_CREATED_CLI', request_id: randomUUID(), after_state: { preset, permissions },
    }, { transaction });
    return { account, profile };
  });
}

async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY || process.argv.length !== 2) {
    throw new InputError('Chạy tương tác bằng docker exec -it, không truyền tham số.');
  }
  let hidden = false;
  const output = new Writable({ write(chunk, encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  } });
  const rl = createInterface({ input: process.stdin, output, terminal: true, historySize: 0 });
  const secret = async prompt => {
    process.stdout.write(prompt);
    hidden = true;
    try { return await rl.question(''); }
    finally { hidden = false; process.stdout.write('\n'); }
  };
  try {
    const username = (await rl.question('Tên đăng nhập: ')).trim();
    const email = (await rl.question('Email riêng của quản trị viên: ')).trim();
    const preset = (await rl.question('Nhóm quyền (full / review / audit): ')).trim();
    const normalized = validate({ username, email, preset });
    console.log('Email sau chuẩn hóa:', normalized, '\nQuyền:', presets[preset].join(', '));
    if (await rl.question('Đã xác nhận chủ email và đồng ý cấp quyền trên máy chủ này? Gõ TAO để tiếp tục: ') !== 'TAO') {
      throw new InputError('Đã hủy.');
    }
    const password = await secret('Mật khẩu (14 ký tự trở lên, tối đa 72 byte): ');
    if (password !== await secret('Nhập lại mật khẩu: ')) throw new InputError('Mật khẩu không khớp.');
    await createAdmin({ username, email, password, preset });
    console.log('ADMIN_CREATED', preset);
  } finally { rl.close(); }
}

if (require.main === module) {
  sequelize.options.logging = false;
  main().catch(err => {
    console.error(err instanceof InputError ? err.message : err.name === 'SequelizeUniqueConstraintError'
      ? 'Email hoặc tên đăng nhập đã tồn tại.' : 'Không thể tạo tài khoản quản trị.');
    process.exitCode = 1;
  }).finally(() => sequelize.close());
}
module.exports = { createAdmin };
