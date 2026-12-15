const jwt = require('jsonwebtoken');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { currentIdentity, requirePermission } = require('../modules/account/services/accessPolicy');

/**
 * Middleware xác thực JWT access token
 * Gắn req.user = { accountId, userId, role }
 */
const authenticateSession = asyncHandler(async (req, res, next) => {
  // 1. Lấy token từ header Authorization: Bearer <token>
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw ApiError.unauthorized('Access token is required');
  }

  const token = authHeader.split(' ')[1];

  // 2. Verify token
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw ApiError.unauthorized('Access token has expired');
    }
    throw ApiError.unauthorized('Invalid access token');
  }
  req.user = await currentIdentity(decoded);
  if (!req.user) throw ApiError.unauthorized('Phiên đăng nhập không còn hiệu lực');
  next();
});

/**
 * Middleware kiểm tra role
 * @param  {...string} roles - Danh sách roles được phép
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw ApiError.forbidden('You do not have permission to access this resource');
    }
    next();
  };
};

const requireAdmin = permission => asyncHandler(async (req, res, next) => {
  if (!req.user) throw ApiError.unauthorized();
  await requirePermission(req.user, permission);
  next();
});

// Social routes default to USER. Only explicitly shared endpoints accept both roles.
const authenticate = (req, res, next) => authenticateSession(req, res, err => {
  if (err) return next(err);
  return authorize('USER')(req, res, next);
});

module.exports = { authenticateSession, authenticate, authorize, requireAdmin };
