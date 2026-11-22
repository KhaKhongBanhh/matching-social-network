const { body, param, query } = require('express-validator');

// ===== CONVERSATION =====

const createConversationValidator = [
  body('type')
    .isIn(['DIRECT', 'GROUP'])
    .withMessage('type phải là DIRECT hoặc GROUP'),

  body('participant_id')
    .if(body('type').equals('DIRECT'))
    .notEmpty().withMessage('participant_id là bắt buộc cho DIRECT')
    .isString().withMessage('participant_id phải là chuỗi')
    .isLength({ max: 50 }).withMessage('participant_id tối đa 50 ký tự'),

  body('participant_ids')
    .if(body('type').equals('GROUP'))
    .isArray({ min: 2, max: 49 }).withMessage('GROUP cần ít nhất 2 participant_ids'),

  body('participant_ids.*')
    .if(body('type').equals('GROUP'))
    .isString().withMessage('participant_id phải là chuỗi')
    .isLength({ max: 50 }).withMessage('participant_id tối đa 50 ký tự'),

  body('name')
    .if(body('type').equals('GROUP'))
    .optional()
    .isString().withMessage('name phải là chuỗi')
    .isLength({ max: 255 }).withMessage('name tối đa 255 ký tự'),
];

// ===== MESSAGE =====

const sendMediaValidator = [
  body('content')
    .optional()
    .isString().withMessage('content phải là chuỗi')
    .isLength({ max: 5000 }).withMessage('content tối đa 5000 ký tự'),
];

// ===== CALL =====

const createCallValidator = [
  body('type')
    .isIn(['AUDIO', 'VIDEO'])
    .withMessage('type phải là AUDIO hoặc VIDEO'),

  body('participant_ids')
    .isArray({ min: 1 }).withMessage('Cần ít nhất 1 participant_id'),

  body('participant_ids.*')
    .isString().withMessage('participant_id phải là chuỗi')
    .isLength({ max: 50 }).withMessage('participant_id tối đa 50 ký tự'),
];

const updateCallValidator = [
  body('status')
    .isIn(['MISSED', 'ANSWERED', 'DECLINED', 'ENDED'])
    .withMessage('status không hợp lệ'),

  body('started_at')
    .optional()
    .isISO8601().withMessage('started_at phải là ISO8601 datetime'),
];

// ===== PAGINATION =====

const paginationValidator = [
  query('page')
    .optional()
    .isInt({ min: 1 }).withMessage('page phải là số nguyên >= 1'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 }).withMessage('limit phải từ 1 đến 50'),
];

const cursorPaginationValidator = [
  query('after').optional().isString().isLength({ min: 1, max: 50 }).withMessage('after không hợp lệ'),
  query('sync').optional().isIn(['1']).withMessage('sync không hợp lệ'),
  query('cursor').custom((value, { req }) => {
    if (value !== undefined && (req.query.after !== undefined || req.query.sync !== undefined)) throw new Error('Không dùng cursor cùng after/sync');
    return true;
  }),
  query('cursor')
    .optional()
    .isString().withMessage('cursor phải là chuỗi'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 50 }).withMessage('limit phải từ 1 đến 50'),
];

module.exports = {
  createConversationValidator,
  sendMediaValidator,
  createCallValidator,
  updateCallValidator,
  paginationValidator,
  cursorPaginationValidator,
};
