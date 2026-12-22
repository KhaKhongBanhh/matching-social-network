const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const isEmail = require('validator/lib/isEmail');
const normalizeEmail = require('validator/lib/normalizeEmail');
const { redisClient } = require('../../../config/redis');
const { sequelize, models } = require('../../../utils/modelRegistry');
const { generateRandomToken, hashToken } = require('../helpers/token.helper');
const ApiError = require('../../../utils/ApiError');

const { Account, User, UserProfile, OauthProvider } = models;
const google = new OAuth2Client({
  transporterOptions: { timeout: 5000, retryConfig: { retry: 0 } },
});
const challengeTtl = 10 * 60;
const challengeCookie = 'ganGoogleBrowser';
const randomValuePattern = /^[a-f0-9]{64}$/;
const credentialPattern = /^[\w-]+\.[\w-]+\.[\w-]+$/;

const unavailable = () => new ApiError(503, 'Chưa thể kết nối đăng nhập Google. Vui lòng thử lại sau.');
const invalidAttempt = () => ApiError.unauthorized('Phiên đăng nhập Google không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.');
const emailConflict = () => ApiError.conflict('Email này đã được dùng. Hãy đăng nhập bằng email và mật khẩu.');

function getClientId() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  return /^[\w-]+\.apps\.googleusercontent\.com$/.test(clientId || '') ? clientId : null;
}

function allowedOrigin() {
  try {
    return new URL(process.env.CLIENT_URL || 'http://localhost:5173').origin;
  } catch {
    return null;
  }
}

function redisKey(browserKey, nonce) {
  return `auth:google:challenge:${hashToken(`${browserKey}:${nonce}`)}`;
}

async function configure(req, res) {
  const clientId = getClientId();
  if (!clientId) return { client_id: null };

  const origin = req.get('origin');
  if ((origin && origin !== allowedOrigin()) || req.get('sec-fetch-site') === 'cross-site') {
    throw ApiError.forbidden('Yêu cầu đăng nhập Google không hợp lệ.');
  }

  const nonce = generateRandomToken();
  const previousKey = req.cookies?.[challengeCookie];
  const browserKey = typeof previousKey === 'string' && randomValuePattern.test(previousKey)
    ? previousKey
    : generateRandomToken();
  try {
    await redisClient.set(redisKey(browserKey, nonce), 'pending', 'EX', challengeTtl);
  } catch {
    throw unavailable();
  }

  res.cookie(challengeCookie, browserKey, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production' || allowedOrigin()?.startsWith('https:'),
    sameSite: 'strict',
    path: '/api/v1/auth/google',
    maxAge: challengeTtl * 1000,
  });
  return { client_id: clientId, nonce };
}

async function verifyIdentity(req) {
  const clientId = getClientId();
  if (!clientId) throw ApiError.forbidden('Đăng nhập Google chưa được bật.');

  if (!req.is('application/json') || req.get('origin') !== allowedOrigin()) {
    throw ApiError.forbidden('Yêu cầu đăng nhập Google không hợp lệ.');
  }
  const credential = req.body?.credential;
  if (typeof credential !== 'string' || credential.length > 8192 || !credentialPattern.test(credential)) {
    throw ApiError.badRequest('Thông tin xác thực Google không hợp lệ.');
  }
  const browserKey = req.cookies?.[challengeCookie];
  if (typeof browserKey !== 'string' || !randomValuePattern.test(browserKey)) throw invalidAttempt();

  let payload;
  try {
    const ticket = await google.verifyIdToken({ idToken: credential, audience: clientId });
    payload = ticket.getPayload();
  } catch (error) {
    // Verification errors from Google can contain token material. Return only a fixed message.
    if (error?.message?.startsWith('Failed to retrieve verification certificates:')) throw unavailable();
    throw invalidAttempt();
  }

  const { exp, nonce, sub } = payload || {};
  if (typeof nonce !== 'string' || !randomValuePattern.test(nonce)
    || !Number.isSafeInteger(exp) || exp <= Date.now() / 1000
    || typeof sub !== 'string' || !/^[\x21-\x7e]{1,255}$/.test(sub)) throw invalidAttempt();

  let pending;
  try {
    pending = await redisClient.getdel(redisKey(browserKey, nonce));
  } catch {
    throw unavailable();
  }
  if (pending !== 'pending') throw invalidAttempt();

  return payload;
}

function verifiedEmail(payload) {
  const { email, email_verified: emailVerified, hd } = payload;
  const normalized = typeof email === 'string' && isEmail(email) && normalizeEmail(email);
  if (!normalized || emailVerified !== true) {
    throw ApiError.forbidden('Vui lòng chọn tài khoản Google có email đã xác thực.');
  }
  // Google can confirm ongoing ownership for its Gmail and Workspace addresses.
  if (!normalized.endsWith('@gmail.com') && !(typeof hd === 'string' && hd)) {
    throw ApiError.forbidden('Vui lòng dùng tài khoản Gmail hoặc Google Workspace, hoặc đăng ký bằng email.');
  }
  return normalized;
}

function displayName(payload) {
  if (typeof payload.name !== 'string') return 'Thành viên Gần';
  const name = Array.from(payload.name.replace(/[\p{Cc}\p{Cf}]/gu, ' ').trim()).slice(0, 100).join('').trim();
  return name.length >= 2 ? name : 'Thành viên Gần';
}

function createGoogleIdentity(accountId, subject, transaction) {
  return OauthProvider.create({
    account_id: accountId,
    provider: 'GOOGLE',
    provider_user_id: subject,
  }, { transaction, logging: false });
}

async function linkExistingAccount(account, payload, transaction) {
  // Only consumer Gmail is suitable for automatically linking an existing Gần account.
  if (account.role !== 'USER' || payload.hd !== undefined || !payload.email.toLowerCase().endsWith('@gmail.com')) {
    throw emailConflict();
  }
  if (account.is_active !== true) throw ApiError.forbidden('Tài khoản đã bị vô hiệu hóa');

  const linkedIdentity = await OauthProvider.findOne({
    where: { account_id: account.account_id },
    attributes: ['oauth_id'], transaction, logging: false,
  });
  if (linkedIdentity) throw emailConflict();
  if (account.is_email_verified !== true) {
    throw ApiError.conflict('Email này đã được đăng ký ở Gần nhưng chưa xác thực. Nếu bạn đã tạo tài khoản này, hãy xác thực email rồi thử lại. Nếu không nhận ra tài khoản, hãy dùng Quên mật khẩu trước.');
  }

  await createGoogleIdentity(account.account_id, payload.sub, transaction);
  return account;
}

async function findOrCreateAccount(payload) {
  const email = verifiedEmail(payload);
  try {
    return await sequelize.transaction(async transaction => {
      // Serialize first login for the same subject, including requests from different browsers.
      await sequelize.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', {
        bind: [`auth:google:${payload.sub}`], transaction, logging: false,
      });
      const provider = await OauthProvider.findOne({
        where: { provider: 'GOOGLE', provider_user_id: payload.sub },
        attributes: ['account_id'], transaction, logging: false,
      });
      if (provider) {
        const account = await Account.findByPk(provider.account_id, { transaction, logging: false });
        if (!account?.is_active || account.role !== 'USER') throw ApiError.forbidden('Tài khoản đã bị vô hiệu hóa');
        return account;
      }

      // Lock the matching account before checking attached identities so two subjects
      // cannot both link to it. READ COMMITTED lets the second lookup see the first link.
      const existingAccount = await Account.findOne({
        where: { email }, transaction, lock: transaction.LOCK.UPDATE, logging: false,
      });
      if (existingAccount) return linkExistingAccount(existingAccount, payload, transaction);

      const account = await Account.create({
        username: `gan_${generateRandomToken(12)}`,
        email,
        password_hash: await bcrypt.hash(generateRandomToken(), 12),
        role: 'USER',
        is_email_verified: true,
        is_active: true,
      }, { transaction, logging: false });
      const user = await User.create({
        account_id: account.account_id,
        full_name: displayName(payload),
      }, { transaction, logging: false });
      await UserProfile.create({
        user_id: user.user_id,
        privacy_level: 'PRIVATE',
      }, { transaction, logging: false });
      await createGoogleIdentity(account.account_id, payload.sub, transaction);
      return account;
    });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError' && error.fields?.email) {
      throw ApiError.conflict('Email này vừa được đăng ký ở Gần. Vui lòng thử lại.');
    }
    throw error;
  }
}

async function signIn(req) {
  const payload = await verifyIdentity(req);
  return findOrCreateAccount(payload);
}

module.exports = { configure, signIn };
