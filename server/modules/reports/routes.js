const { Router } = require('express');
const { authenticate, authorize, requireAdmin } = require('../../middlewares/auth.middleware');
const { createRecoveryLimiter } = require('../../middlewares/recoveryLimiter');
const asyncHandler = require('../../utils/asyncHandler');
const ApiResponse = require('../../utils/ApiResponse');
const ApiError = require('../../utils/ApiError');
const { models } = require('../../utils/modelRegistry');
const { only, identifier, listInput } = require('../admin/helpers/userInput');
const { lockedInput, reportInput, appealInput, queueInput, resultInput } = require('./input');
const { requestCode, useCode } = require('./lockedAppeals');
const { submitReport, submitAppeal } = require('./submissions');
const { listCases, appealable } = require('./queries');
const { handleReport, handleAppeal } = require('./decisions');

const userCases = Router();
const adminCases = Router();
const guard = [authenticate, authorize('USER'), (req, res, next) => {
  if (!req.user.userId) return next(ApiError.forbidden());
  next();
}];
const reviewer = requireAdmin('REPORT_REVIEW');
const page = work => asyncHandler(async (req, res) => {
  const { items, meta } = await work(req);
  return ApiResponse.success(res, 200, 'Tra cứu thành công', items, meta);
});
const write = (code, message, work) => asyncHandler(async (req, res) => {
  only(req.query, []);
  return ApiResponse.success(res, code, message, await work(req));
});

userCases.use(['/report-categories', '/reports', '/appeals'], (_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  next();
});
userCases.get('/report-categories', guard, asyncHandler(async (_req, res) => {
  const categories = await models.ReportCategory.findAll({
    attributes: ['category_id', 'name', 'description'], order: [['name', 'ASC']],
  });
  return ApiResponse.success(res, 200, 'Danh mục báo cáo', categories);
}));
userCases.post('/reports', guard, write(201, 'Đã nhận báo cáo', req => submitReport(req.user, reportInput(req.body))));
userCases.get('/appeals/actions', guard, page(req => appealable(req.user, listInput(req.query, true))));
userCases.post('/appeals', guard, write(201, 'Đã nhận khiếu nại', req => submitAppeal(req.user, appealInput(req.body))));

const verifyLimit = createRecoveryLimiter(30);
userCases.post('/appeals/locked/code', createRecoveryLimiter(10), write(202,
  'Nếu tài khoản đủ điều kiện, mã xác nhận sẽ được gửi qua email.',
  req => requestCode(lockedInput(req.body, 'code'))));
userCases.post('/appeals/locked/status', verifyLimit, write(200, 'Trạng thái khiếu nại',
  req => useCode(lockedInput(req.body, 'status'))));
userCases.post('/appeals/locked', verifyLimit, write(201, 'Đã nhận khiếu nại',
  req => useCode(lockedInput(req.body, 'submit'))));

for (const [path, appeals] of [['/reports', false], ['/appeals', true]]) {
  userCases.get(path + '/mine', guard, page(req => listCases(appeals, queueInput(req.query, appeals, true), req.user.userId)));
  adminCases.get(path, reviewer, page(req => listCases(appeals, queueInput(req.query, appeals))));
  adminCases.get(path + '/:id', reviewer, asyncHandler(async (req, res) => {
    const data = await listCases(appeals, queueInput({}, appeals), null, identifier(req.params.id));
    return ApiResponse.success(res, 200, 'Chi tiết yêu cầu', data);
  }));
  adminCases.post(path + '/:id/decision', reviewer, write(200, 'Đã ghi nhận quyết định', req =>
    (appeals ? handleAppeal : handleReport)(req.user, identifier(req.params.id), resultInput(req.body, appeals))));
}
adminCases.post('/reports/:id/review', reviewer, write(200, 'Đã tiếp nhận báo cáo', req => {
  only(req.body ?? {}, []);
  return handleReport(req.user, identifier(req.params.id));
}));

userCases.use((err, _req, res, next) => {
  if (err.statusCode >= 400 && err.statusCode < 500) return next(err);
  console.error('[Reports]', err.name);
  return ApiResponse.error(res, 500, 'Không thể hoàn tất yêu cầu.');
});

module.exports = { adminCases, userCases };
