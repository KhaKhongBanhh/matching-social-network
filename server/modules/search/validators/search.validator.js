const { query, param } = require('express-validator');

const searchValidator = [
  query('q')
    .notEmpty().withMessage('Từ khóa tìm kiếm là bắt buộc')
    .isString().withMessage('q phải là chuỗi')
    .isLength({ min: 1, max: 200 }).withMessage('Từ khóa tìm kiếm từ 1 đến 200 ký tự'),
];

const searchTypeValidator = [
  query('type')
    .optional()
    .isIn(['all', 'users', 'posts', 'hashtags'])
    .withMessage('type phải là all, users, posts, hoặc hashtags'),
];

const paginationValidator = [
  query('page')
    .optional()
    .isInt({ min: 1 }).withMessage('page phải là số nguyên >= 1'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 }).withMessage('limit phải từ 1 đến 50'),
];

module.exports = {
  searchValidator,
  searchTypeValidator,
  paginationValidator,
};
