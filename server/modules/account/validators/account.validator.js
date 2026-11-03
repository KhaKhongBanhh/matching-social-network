const { body } = require('express-validator');

const emptyToNull = value => typeof value === 'string' && !value.trim() ? null : value;
const optionalText = field => body(field).customSanitizer(emptyToNull).optional({ values: 'null' })
  .isString().withMessage('Giá trị phải là chuỗi').bail().trim();

/**
 * Validation rules cho cập nhật thông tin user
 */
const updateUserValidator = [
  body('full_name')
    .optional()
    .isString().withMessage('Họ tên phải là chuỗi').bail()
    .trim()
    .isLength({ min: 2, max: 100 }).withMessage('Họ tên phải từ 2-100 ký tự'),
  optionalText('bio')
    .isLength({ max: 500 }).withMessage('Bio tối đa 500 ký tự'),
  optionalText('date_of_birth')
    .matches(/^(?!0000)\d{4}-\d{2}-\d{2}$/).withMessage('Ngày sinh phải có dạng YYYY-MM-DD').bail()
    .isISO8601({ strict: true }).withMessage('Ngày sinh không hợp lệ').bail()
    .custom(value => value <= new Date().toISOString().slice(0, 10)).withMessage('Ngày sinh không được ở tương lai'),
  optionalText('gender')
    .isIn(['MALE', 'FEMALE', 'OTHER']).withMessage('Giới tính không hợp lệ'),
  optionalText('location')
    .isLength({ max: 255 }).withMessage('Địa điểm tối đa 255 ký tự'),
  optionalText('website')
    .isLength({ max: 255 }).withMessage('Website tối đa 255 ký tự').bail()
    .isURL({ protocols: ['http', 'https'], require_protocol: true, disallow_auth: true })
    .withMessage('Website phải là URL http:// hoặc https:// hợp lệ'),
];

/**
 * Validation rules cho cập nhật profile mở rộng
 */
const updateProfileValidator = [
  body().isObject({ strict: true }).withMessage('Thông tin hồ sơ phải là object'),
  optionalText('phone_number')
    .isLength({ max: 20 }).withMessage('Số điện thoại tối đa 20 ký tự').bail()
    .matches(/^(?=.*[0-9])[0-9+\-\s()]+$/).withMessage('Số điện thoại không hợp lệ'),
  optionalText('relationship_status')
    .isLength({ max: 50 }).withMessage('Trạng thái mối quan hệ tối đa 50 ký tự'),
  optionalText('education')
    .isLength({ max: 500 }).withMessage('Học vấn tối đa 500 ký tự'),
  optionalText('work')
    .isLength({ max: 500 }).withMessage('Công việc tối đa 500 ký tự'),
  body('interests')
    .optional()
    .isArray({ max: 10 }).withMessage('Sở thích phải là mảng tối đa 10 mục').bail()
    .custom(items => items.every(item => typeof item === 'string'))
    .withMessage('Mỗi sở thích phải là chuỗi').bail()
    .customSanitizer(items => items.map(item => item.normalize('NFC').trim().replace(/\s+/gu, ' ')))
    .custom(items => items.every(item => Array.from(item).length >= 1 && Array.from(item).length <= 40))
    .withMessage('Mỗi sở thích phải từ 1–40 ký tự').bail()
    .custom(items => new Set(items.map(item => item.toLowerCase())).size === items.length)
    .withMessage('Sở thích không được trùng nhau'),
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
