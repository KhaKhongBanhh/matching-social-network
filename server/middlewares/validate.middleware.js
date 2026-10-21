const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Middleware xử lý kết quả validation từ express-validator
 * Đặt sau các validation rules trong route
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map((err) => ({
      field: err.path,
      message: err.msg,
    }));
    throw ApiError.badRequest('Validation failed', errorMessages);
  }
  next();
};

module.exports = validate;
