const { createHmac, timingSafeEqual } = require('node:crypto');
const { QueryTypes } = require('sequelize');
const { models: m, sequelize } = require('../../utils/modelRegistry');
const mail = require('../../utils/emailService');
const ApiError = require('../../utils/ApiError');
const { generateOTP } = require('../account/helpers/token.helper');
const { createAppeal, effective } = require('./submissions');

const digest = (account, action, code) => createHmac('sha256', process.env.JWT_ACCESS_SECRET)
  .update(JSON.stringify(['locked-appeal-v1', account.account_id, account.auth_version, account.email,
    action.action_id, code])).digest();

const query = (sql, bind, transaction) => sequelize.query(sql, { bind, transaction, type: QueryTypes.SELECT });

// Lock the same account row used by changeLock. No normal session or bearer token is issued.
function withLock(email, work) {
  return sequelize.transaction(async transaction => {
    const account = await m.Account.findOne({ where: { email, role: 'USER', is_active: true, is_email_verified: true },
      attributes: ['account_id', 'email', 'auth_version'], transaction, lock: transaction.LOCK.UPDATE });
    if (!account) return null;
    const id = account.account_id;
    const action = await m.ModerationAction.findOne({ where: { action: 'LOCK', target_type: 'USER',
      target_id: id, subject_account_id: id, reversed_at: null }, transaction, lock: transaction.LOCK.UPDATE });
    if (!action || !effective(action)) return null;
    const owner = await m.User.findOne({ where: { account_id: id }, attributes: ['user_id'], transaction });
    if (!owner) return null;
    const [row] = await query('SELECT * FROM ai_data.lock_appeal_codes WHERE account_id=$id FOR UPDATE',
      { id }, transaction);
    return work({ account, action, userId: owner.user_id, row, id, transaction });
  });
}

async function requestCode({ email }) {
  const code = await withLock(email, async ({ account, action, row, id, transaction }) => {
    const now = new Date();
    const sameWindow = row && now - row.window_start < 3600000;
    if ((row && now - row.issued_at < 60000) || (sameWindow && row.issued_count >= 5)) return null;
    const value = generateOTP();
    await query(`INSERT INTO ai_data.lock_appeal_codes
      (account_id, action_id, digest, attempts, issued_at, window_start, issued_count)
      VALUES ($id, $action, $digest, 0, $now, $start, $count)
      ON CONFLICT (account_id) DO UPDATE SET action_id=EXCLUDED.action_id, digest=EXCLUDED.digest,
        attempts=0, issued_at=EXCLUDED.issued_at, window_start=EXCLUDED.window_start, issued_count=EXCLUDED.issued_count
      RETURNING account_id`, { id, action: action.action_id, digest: digest(account, action, value), now,
      start: sameWindow ? row.window_start : now, count: sameWindow ? row.issued_count + 1 : 1 }, transaction);
    return value;
  });
  if (code) {
    const text = `Mã xác nhận khiếu nại khóa tài khoản Gần của bạn là ${code}. Mã dùng một lần trong 10 phút. Không chia sẻ mã này với người khác.`;
    mail.sendEmail(email, 'Xác nhận khiếu nại khóa tài khoản Gần', '<p>' + text + '</p>', text)
      .catch(() => console.error('Không thể gửi mã khiếu nại qua email.'));
  }
}

async function useCode({ email, code, reason }) {
  const result = await withLock(email, async ({ account, action, userId, row, id, transaction }) => {
    if (!row?.digest || row.action_id !== action.action_id || row.attempts >= 5 ||
        Date.now() - row.issued_at.getTime() >= 600000) return null;
    const valid = timingSafeEqual(digest(account, action, code), row.digest);
    // Return a marker and throw outside the transaction so failures consume attempts.
    await query(`UPDATE ai_data.lock_appeal_codes SET attempts=attempts+1,
      digest=CASE WHEN $valid OR attempts>=4 THEN NULL ELSE digest END WHERE account_id=$id RETURNING account_id`,
    { valid, id }, transaction);
    if (!valid) return null;
    const appeal = await m.AppealRequest.findOne({ where: { user_id: userId, action_id: action.action_id },
      attributes: ['appeal_id', 'status', 'decision_reason', 'reviewed_at'], transaction });
    if (!reason) return { lock: { reason: action.reason, expires_at: action.expires_at }, appeal };
    if (appeal) return { duplicate: true };
    return createAppeal(userId, action, reason, transaction);
  });
  if (!result) throw ApiError.unauthorized('Mã không hợp lệ hoặc đã hết hạn.');
  if (result.duplicate) throw ApiError.conflict('Quyết định đã được khiếu nại.');
  return result;
}

module.exports = { requestCode, useCode };
