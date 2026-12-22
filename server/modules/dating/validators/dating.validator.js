const { body, query } = require('express-validator');
const { positiveDirections, suggestions } = require('../../../config/matchingPolicy');
const { BATCH_TOKEN_PATTERN } = require('../helpers/matchingBatch');

const optionalBoolean = (field, label) => body(field)
  .optional()
  .isBoolean().withMessage(`${label} phải là true/false`)
  .toBoolean();

// PUT /dating/profile (multipart/form-data)
const upsertProfileValidator = [
  body('bio')
    .optional({ values: 'null' })
    .isString().withMessage('bio phải là chuỗi')
    .bail()
    .trim()
    .isLength({ max: 1000 }).withMessage('bio tối đa 1000 ký tự'),
  optionalBoolean('is_active', 'is_active'),
  body('bio_gemini_consent').optional()
    .custom(value => [true, false, 'true', 'false'].includes(value))
    .withMessage('Lựa chọn gửi giới thiệu cho Gemini phải là true hoặc false.')
    .bail()
    .customSanitizer(value => value === true || value === 'true'),
];

const preferencesValidator = [
  optionalBoolean('distance_filter_enabled', 'Bộ lọc khoảng cách'),
  body('min_age')
    .optional()
    .isInt({ min: 18, max: 100 }).withMessage('Tuổi tối thiểu phải từ 18-100')
    .toInt(),
  body('max_age')
    .optional()
    .isInt({ min: 18, max: 100 }).withMessage('Tuổi tối đa phải từ 18-100')
    .toInt()
    .custom((value, { req }) => {
      if (req.body.min_age !== undefined && value < Number(req.body.min_age)) {
        throw new Error('Tuổi tối đa phải lớn hơn hoặc bằng tuổi tối thiểu');
      }
      return true;
    }),
  body('preferred_gender')
    .optional()
    .isIn(['MALE', 'FEMALE', 'OTHER', 'ANY']).withMessage('Giới tính không hợp lệ'),
  body('max_distance_km')
    .optional()
    .isInt({ min: 1, max: 500 }).withMessage('Khoảng cách phải từ 1-500km')
    .toInt(),
];

const swipeValidator = [
  body('swiped_id')
    .exists({ values: 'falsy' }).withMessage('swiped_id là bắt buộc')
    .bail()
    .isString().withMessage('swiped_id không hợp lệ')
    .bail()
    .trim()
    .isLength({ min: 1, max: 50 }).withMessage('swiped_id không hợp lệ'),
  body('direction')
    .exists({ values: 'falsy' }).withMessage('direction là bắt buộc')
    .bail()
    .isIn(['LEFT', ...positiveDirections]).withMessage('direction phải là LEFT, RIGHT hoặc SUPER'),
];

const undoSkipValidator = [
  body('swipe_id').isString().bail().matches(/^[\p{L}\p{N}_-]{1,50}$/u).withMessage('Lượt bỏ qua không hợp lệ'),
  body('undo_key').isString().bail().matches(/^[A-Za-z0-9_-]{43}$/).withMessage('Lượt bỏ qua không hợp lệ'),
];

const suggestionsValidator = [
  query('limit').optional().isInt({ min: 1, max: suggestions.maxLimit }).withMessage(`limit phải từ 1-${suggestions.maxLimit}`),
  query('batch').optional().custom(value => typeof value === 'string' && BATCH_TOKEN_PATTERN.test(value))
    .withMessage('Lô gợi ý không hợp lệ'),
];

const paginationValidator = [
  query('page').optional().isInt({ min: 1 }).withMessage('page phải là số nguyên >= 1'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('limit phải từ 1-50'),
];

module.exports = {
  upsertProfileValidator,
  preferencesValidator,
  swipeValidator,
  undoSkipValidator,
  suggestionsValidator,
  paginationValidator,
};

