const bcrypt = require('bcryptjs');
const { createHmac, timingSafeEqual } = require('node:crypto');
const { Op, QueryTypes } = require('sequelize');
const { sequelize, models } = require('../../../utils/modelRegistry');
const { sendRegistrationCode } = require('../../../utils/emailService');
const ApiError = require('../../../utils/ApiError');
const { generateOTP, generateRandomToken, hashToken } = require('../helpers/token.helper');

const { Account, User, UserProfile, PendingRegistration } = models;
const CODE_DURATION_MS = 90_000;
const FINISH_DURATION_MS = 15 * 60_000;
const MAX_ATTEMPTS = 5;

function hashCode(email, code) {
  return createHmac('sha256', process.env.JWT_ACCESS_SECRET)
    .update(JSON.stringify(['registration-code', email, code])).digest('hex');
}

const secondsRemaining = expiresAt => Math.max(0, Math.ceil((expiresAt.getTime() - Date.now()) / 1000));

async function requestCode(email) {
  if (await Account.findOne({ where: { email }, attributes: ['account_id'] })) {
    throw ApiError.conflict('Email đã được sử dụng.');
  }
  const now = new Date();
  const expiresAt = new Date(now.getTime() + CODE_DURATION_MS);
  const code = generateOTP();
  const codeHash = hashCode(email, code);
  await PendingRegistration.destroy({ where: { expires_at: { [Op.lte]: now } } });
  const rows = await sequelize.query(`INSERT INTO account.pending_registrations (email, code_hash, expires_at)
    VALUES (:email, :codeHash, :expiresAt)
    ON CONFLICT (email) DO NOTHING RETURNING expires_at`,
  { replacements: { email, codeHash, expiresAt }, type: QueryTypes.SELECT });
  if (!rows.length) {
    const pending = await PendingRegistration.findByPk(email);
    if (pending?.ticket_hash) throw ApiError.conflict('Email đã xác thực. Hãy hoàn tất đăng ký hoặc thử lại khi phiên hết hạn.');
    if (!pending || pending.expires_at <= new Date()) {
      throw new ApiError(429, 'Mã cũ vừa hết hạn. Vui lòng yêu cầu mã mới.');
    }
    return { expires_in: secondsRemaining(pending.expires_at) };
  }

  try {
    await sendRegistrationCode(email, code);
  } catch {
    await PendingRegistration.destroy({ where: { email, code_hash: codeHash, ticket_hash: null } });
    throw new ApiError(503, 'Chưa gửi được mã xác thực. Bạn có thể yêu cầu gửi lại.');
  }
  return { expires_in: secondsRemaining(expiresAt) };
}

async function verifyCode(email, code) {
  const ticket = await sequelize.transaction(async transaction => {
    const pending = await PendingRegistration.findByPk(email, { transaction, lock: transaction.LOCK.UPDATE });
    if (!pending || pending.ticket_hash || pending.expires_at <= new Date() || pending.attempts >= MAX_ATTEMPTS) return null;

    if (!timingSafeEqual(Buffer.from(pending.code_hash), Buffer.from(hashCode(email, code)))) {
      await pending.increment('attempts', { transaction });
      return null;
    }

    const issued = generateRandomToken();
    await pending.update({ ticket_hash: hashToken(issued), expires_at: new Date(Date.now() + FINISH_DURATION_MS) }, { transaction });
    return issued;
  });
  if (!ticket) throw ApiError.badRequest('Mã không đúng, đã hết hạn hoặc đã được dùng. Bạn có thể yêu cầu mã mới khi mã cũ hết hạn.');
  return { registration_ticket: ticket };
}

async function finish({ registration_ticket, username, password, full_name }) {
  const where = { ticket_hash: hashToken(registration_ticket), expires_at: { [Op.gt]: new Date() } };
  const expired = () => new ApiError(410, 'Phiên đăng ký đã hết hạn hoặc đã được dùng. Hãy xác thực lại email.');
  if (!await PendingRegistration.findOne({ where, attributes: ['email'] })) throw expired();
  const password_hash = await bcrypt.hash(password, 12);
  try {
    return await sequelize.transaction(async transaction => {
      const pending = await PendingRegistration.findOne({ where, transaction, lock: transaction.LOCK.UPDATE });
      if (!pending || pending.expires_at <= new Date()) throw expired();
      const account = await Account.create({ username, email: pending.email, password_hash, role: 'USER',
        is_email_verified: true, is_active: true }, { transaction });
      const user = await User.create({ account_id: account.account_id, full_name }, { transaction });
      await UserProfile.create({ user_id: user.user_id, privacy_level: 'PUBLIC' }, { transaction });
      await pending.destroy({ transaction });
      return { account_id: account.account_id, username: account.username, email: account.email, is_email_verified: true };
    });
  } catch (error) {
    if (error.name !== 'SequelizeUniqueConstraintError') throw error;
    const field = Object.hasOwn(error.fields || {}, 'email') ? 'Email' : 'Username';
    throw ApiError.conflict(`${field} đã được sử dụng.`);
  }
}

module.exports = { requestCode, verifyCode, finish };
