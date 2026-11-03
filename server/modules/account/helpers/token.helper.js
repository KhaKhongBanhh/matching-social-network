const jwt = require('jsonwebtoken');
const crypto = require('crypto');

/**
 * Tạo JWT Access Token
 * @param {object} payload - { accountId, userId, role }
 */
const generateAccessToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_ACCESS_SECRET, {
    expiresIn: process.env.JWT_ACCESS_EXPIRES_IN,
  });
};

/**
 * Tạo JWT Refresh Token
 * A stable sid identifies one login session; every rotation gets a fresh jti.
 * Legacy JWTs without these v2 claims are intentionally not refreshable.
 */
const generateRefreshToken = ({ accountId, sid = crypto.randomUUID() }) => {
  return jwt.sign({ accountId, sid, token_use: 'refresh', ver: 2 }, process.env.JWT_REFRESH_SECRET, {
    algorithm: 'HS256', jwtid: crypto.randomUUID(),
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN,
  });
};

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const verifyRefreshToken = (value, { ignoreExpiration = false } = {}) => {
  if (typeof value !== 'string' || !value || value.length > 4096) throw new Error('Invalid refresh token');
  const decoded = jwt.verify(value, process.env.JWT_REFRESH_SECRET, { algorithms: ['HS256'], ignoreExpiration });
  if (decoded.ver !== 2 || decoded.token_use !== 'refresh' || typeof decoded.accountId !== 'string'
    || !decoded.accountId || decoded.accountId.length > 50 || typeof decoded.sid !== 'string' || typeof decoded.jti !== 'string'
    || !uuid.test(decoded.sid) || !uuid.test(decoded.jti)
    || !Number.isSafeInteger(decoded.exp) || !Number.isSafeInteger(decoded.iat) || decoded.exp <= decoded.iat) {
    throw new Error('Invalid refresh token');
  }
  return decoded;
};

// High-entropy signed tokens need an exact full-token digest, not password hashing.
const hashRefreshToken = value => `rt2:${crypto.createHash('sha256').update(value).digest('hex')}`;
const matchesRefreshHash = (value, storedHash) => {
  if (typeof value !== 'string' || typeof storedHash !== 'string' || !/^rt2:[a-f0-9]{64}$/.test(storedHash)) return false;
  return crypto.timingSafeEqual(Buffer.from(hashRefreshToken(value)), Buffer.from(storedHash));
};

/**
 * Hash token bằng SHA256 (dùng cho verification tokens)
 * @param {string} token
 */
const hashToken = (token) => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

/**
 * Tạo OTP số ngẫu nhiên
 * @param {number} length - Độ dài OTP (mặc định 6)
 */
const generateOTP = (length = 6) => {
  return crypto.randomInt(10 ** (length - 1), 10 ** length).toString();
};

/**
 * Tạo random token hex
 * @param {number} bytes - Số bytes (mặc định 32)
 */
const generateRandomToken = (bytes = 32) => {
  return crypto.randomBytes(bytes).toString('hex');
};

module.exports = { generateAccessToken, generateRefreshToken, verifyRefreshToken, hashRefreshToken,
  matchesRefreshHash, hashToken, generateOTP, generateRandomToken };
