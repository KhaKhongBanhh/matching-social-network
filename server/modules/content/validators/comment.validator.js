const { body } = require('express-validator');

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

module.exports = {
  createCommentValidator,
  updateCommentValidator,
};
