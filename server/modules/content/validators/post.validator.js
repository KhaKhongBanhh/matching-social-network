const { body, query } = require('express-validator');
const { POST_VISIBILITIES, REACTION_TYPES } = require('../helpers/content.helper');

/**
 * Validation tạo bài viết (multipart/form-data)
 * Lưu ý: điều kiện "phải có content hoặc media" được kiểm tra trong service
 */
const createPostValidator = [
  body('content')
    .optional({ values: 'null' })
    .isString().withMessage('Nội dung phải là chuỗi')
    .bail()
    .isLength({ max: 10000 }).withMessage('Nội dung tối đa 10000 ký tự'),
  body('visibility')
    .optional({ values: 'falsy' })
    .isIn(POST_VISIBILITIES).withMessage('visibility chỉ nhận PUBLIC, FRIENDS hoặc PRIVATE'),
];

/**
 * Validation sửa bài viết
 */
const updatePostValidator = [
  ...createPostValidator,
  body('remove_media_ids')
    .optional({ values: 'falsy' })
    .custom((value) => Array.isArray(value) || typeof value === 'string')
    .withMessage('remove_media_ids phải là mảng hoặc chuỗi'),
];

/**
 * Validation reaction
 */
const reactionValidator = [
  body('type')
    .exists({ values: 'falsy' }).withMessage('type là bắt buộc')
    .bail()
    .isIn(REACTION_TYPES).withMessage(`type chỉ nhận: ${REACTION_TYPES.join(', ')}`),
];

/**
 * Validation query danh sách reactions
 */
const listReactionsValidator = [
  query('type').optional().isIn(REACTION_TYPES).withMessage(`type chỉ nhận: ${REACTION_TYPES.join(', ')}`),
  query('page').optional().isInt({ min: 1 }).withMessage('page phải là số nguyên >= 1'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit phải từ 1-50'),
];

/**
 * Validation chia sẻ bài viết
 */
const sharePostValidator = [
  body('message')
    .optional({ values: 'null' })
    .isString().withMessage('Lời nhắn phải là chuỗi')
    .bail()
    .trim()
    .isLength({ max: 1000 }).withMessage('Lời nhắn tối đa 1000 ký tự'),
];

/**
 * Validation query feed (cursor-based)
 */
const feedValidator = [
  query('cursor').optional().isString().isLength({ max: 50 }).withMessage('cursor không hợp lệ'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit phải từ 1-50'),
];

/**
 * Validation query pagination chung
 */
const paginationValidator = [
  query('page').optional().isInt({ min: 1 }).withMessage('page phải là số nguyên >= 1'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit phải từ 1-50'),
];

module.exports = {
  createPostValidator,
  updatePostValidator,
  reactionValidator,
  listReactionsValidator,
  sharePostValidator,
  feedValidator,
  paginationValidator,
};
