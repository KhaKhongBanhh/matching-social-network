const { body } = require('express-validator');

/**
 * Validation rules cho cập nhật thông tin user
 */
const updateUserValidator = [
  body('full_name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 }).withMessage('Họ tên phải từ 2-100 ký tự'),
  body('bio')
    .optional()
    .trim()
    .isLength({ max: 500 }).withMessage('Bio tối đa 500 ký tự'),
  body('date_of_birth')
    .optional()
    .isISO8601().withMessage('Ngày sinh không hợp lệ (YYYY-MM-DD)'),
  body('gender')
    .optional()
    .isIn(['MALE', 'FEMALE', 'OTHER']).withMessage('Giới tính không hợp lệ'),
  body('location')
    .optional()
    .trim()
    .isLength({ max: 255 }).withMessage('Địa điểm tối đa 255 ký tự'),
  body('website')
    .optional()
    .trim()
    .isURL().withMessage('Website không hợp lệ'),
];

/**
 * Validation rules cho cập nhật profile mở rộng
 */
const updateProfileValidator = [
  body('phone_number')
    .optional()
    .trim()
    .matches(/^[0-9+\-\s()]+$/).withMessage('Số điện thoại không hợp lệ'),
  body('relationship_status')
    .optional()
    .trim()
    .isLength({ max: 50 }).withMessage('Trạng thái mối quan hệ tối đa 50 ký tự'),
  body('education')
    .optional()
    .trim(),
  body('work')
    .optional()
    .trim(),
  body('interests')
    .optional()
    .isArray().withMessage('Sở thích phải là mảng'),
  body('interests.*')
    .optional()
    .isString().withMessage('Mỗi sở thích phải là chuỗi'),
];

/**
 * Validation rules cho cập nhật cài đặt riêng tư
 */
const updatePrivacyValidator = [
  body('privacy_level')
    .isIn(['PUBLIC', 'FRIENDS', 'PRIVATE']).withMessage('Mức độ riêng tư không hợp lệ'),
];

module.exports = {
  updateUserValidator,
  updateProfileValidator,
  updatePrivacyValidator,
};
