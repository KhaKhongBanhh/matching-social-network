const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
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
 * @param {object} payload - { accountId }
 */
const generateRefreshToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN,
  });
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

module.exports = { generateAccessToken, generateRefreshToken, hashToken, generateOTP, generateRandomToken };
