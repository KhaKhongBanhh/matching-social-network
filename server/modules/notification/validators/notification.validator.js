const { body, query } = require('express-validator');
const { NOTIFICATION_TYPES } = require('../helpers/notification.helper');

const listNotificationsValidator = [
  query('page').optional().isInt({ min: 1 }).withMessage('page phải là số nguyên >= 1'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit phải từ 1-50'),
  query('type')
    .optional()
    .isIn(['all', ...NOTIFICATION_TYPES]).withMessage('type không hợp lệ'),
  query('unread_only').optional().isBoolean().withMessage('unread_only phải là true/false'),
];

const BOOLEAN_FIELDS = [
  'push_enabled', 'email_enabled', 'friend_requests',
  'messages', 'post_likes', 'post_comments', 'dating_matches',
];

const updateSettingsValidator = [
  ...BOOLEAN_FIELDS.map((field) => body(field)
    .optional()
    .isBoolean({ strict: true }).withMessage(`${field} phải là true/false`)),
  body().custom((value) => {
    if (!BOOLEAN_FIELDS.some((field) => value && value[field] !== undefined)) {
      throw new Error('Cần gửi ít nhất một cài đặt để cập nhật');
    }
    return true;
  }),
];

const deviceTokenValidator = [
  body('device_token')
    .exists({ values: 'falsy' }).withMessage('device_token là bắt buộc')
    .bail()
    .isString().withMessage('device_token không hợp lệ')
    .bail()
    .trim()
    .isLength({ min: 1, max: 4096 }).withMessage('device_token không hợp lệ'),
];

const registerDeviceTokenValidator = [
  ...deviceTokenValidator,
  body('platform')
    .exists({ values: 'falsy' }).withMessage('platform là bắt buộc')
    .bail()
    .isIn(['IOS', 'ANDROID', 'WEB']).withMessage('platform phải là IOS, ANDROID hoặc WEB'),
];

module.exports = {
  listNotificationsValidator,
  updateSettingsValidator,
  registerDeviceTokenValidator,
  deviceTokenValidator,
};

