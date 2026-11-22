const { body, query } = require('express-validator');

/**
 * Validation tạo story (multipart/form-data, file kiểm tra trong service)
 */
const createStoryValidator = [
  body('caption')
    .optional({ values: 'null' })
    .isString().withMessage('Chú thích phải là chuỗi')
    .bail()
    .isLength({ max: 500 }).withMessage('Chú thích tối đa 500 ký tự'),
];

/**
 * Validation query hashtag trending
 */
const trendingValidator = [
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit phải từ 1-50'),
];

module.exports = {
  createStoryValidator,
  trendingValidator,
};
