const { body, param, query } = require('express-validator');

const contentRule = () => body('content')
  .exists({ values: 'falsy' }).withMessage('Nội dung bình luận là bắt buộc')
  .bail()
  .isString().withMessage('Nội dung phải là chuỗi')
  .bail()
  .trim()
  .isLength({ min: 1, max: 2000 }).withMessage('Nội dung bình luận từ 1-2000 ký tự');

/**
 * Validation tạo comment
 */
const createCommentValidator = [
  contentRule(),
  body('parent_comment_id')
    .optional({ values: 'falsy' })
    .isString().withMessage('parent_comment_id không hợp lệ')
    .bail()
    .isLength({ max: 50 }).withMessage('parent_comment_id không hợp lệ'),
];

/**
 * Validation sửa comment
 */
const updateCommentValidator = [contentRule()];

const listCommentLikesValidator = [
  param('commentId').matches(/^[\p{L}\p{N}_-]{1,50}$/u).withMessage('commentId không hợp lệ'),
  query('page').optional().isInt({ min: 1, max: 1000000 }).withMessage('page không hợp lệ'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit phải từ 1-50'),
];

module.exports = {
  createCommentValidator,
  updateCommentValidator,
  listCommentLikesValidator,
};
