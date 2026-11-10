const { body, query } = require('express-validator');

/**
 * Rule cho các trường ID (user_id dạng text, VD: uuid hoặc 'usr-001')
 */
const idField = (field, label) => body(field)
  .exists({ values: 'falsy' }).withMessage(`${label} là bắt buộc`)
  .bail()
  .isString().withMessage(`${label} không hợp lệ`)
  .bail()
  .trim()
  .isLength({ min: 1, max: 50 }).withMessage(`${label} không hợp lệ`);

/**
 * Validation cho gửi lời mời kết bạn
 */
const sendFriendRequestValidator = [
  idField('receiver_id', 'receiver_id'),
  body('message')
    .optional({ values: 'null' })
    .isString().withMessage('Lời nhắn phải là chuỗi')
    .bail()
    .trim()
    .isLength({ max: 500 }).withMessage('Lời nhắn tối đa 500 ký tự'),
];

/**
 * Validation cho chặn người dùng
 */
const blockUserValidator = [
  idField('blocked_id', 'blocked_id'),
];

/**
 * Validation query cho danh sách bạn bè
 */
const listFriendsValidator = [
  query('page').optional().isInt({ min: 1 }).withMessage('page phải là số nguyên >= 1'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit phải từ 1-50'),
  query('search').optional().isString().isLength({ max: 100 }).withMessage('search tối đa 100 ký tự'),
  query('sort').optional().isIn(['recent', 'name']).withMessage('sort chỉ nhận recent hoặc name'),
];

/**
 * Validation query pagination chung
 */
const paginationValidator = [
  query('page').optional().isInt({ min: 1 }).withMessage('page phải là số nguyên >= 1'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit phải từ 1-50'),
];

const blockedUsersValidator = [
  ...paginationValidator,
  query('user_id').optional().isString().bail().isLength({ min: 1, max: 50 }).withMessage('user_id không hợp lệ'),
];

const unblockUserValidator = [idField('block_id', 'block_id').optional()];

module.exports = {
  sendFriendRequestValidator,
  blockUserValidator,
  listFriendsValidator,
  paginationValidator,
  blockedUsersValidator,
  unblockUserValidator,
};
