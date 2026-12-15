const router = require('express').Router();
const { authenticateSession, authorize, requireAdmin } = require('../../../middlewares/auth.middleware');
const asyncHandler = require('../../../utils/asyncHandler');
const ApiResponse = require('../../../utils/ApiResponse');
const ApiError = require('../../../utils/ApiError');
const { dashboardPeriod } = require('../helpers/dashboardPeriod');
const { getProfile, getDashboard, sections } = require('../services/dashboard.service');
const { identifier, listInput, decisionInput, contentInput, reviewInput } = require('../helpers/userInput');
const { listDating, datingDetail, datingMedia, changeSuspension } = require('../services/datingReview.service');
const { listAudit } = require('../services/audit.service');
const { models } = require('../../../utils/modelRegistry');
const { review, moderate } = require('../services/contentReview.service');
const { listUsers, userDetail, history } = require('../services/users.service');
const { changeLock, issueWarning, reverseLock } = require('../services/moderation.service');

router.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  next();
}, authenticateSession, authorize('ADMIN'));

router.get('/me', asyncHandler(async (req, res) => {
  const profile = await getProfile(req.user.accountId);
  return ApiResponse.success(res, 200, 'Thông tin quản trị viên', profile);
}));

const view = requireAdmin('DASHBOARD_VIEW');
const dashboard = section => asyncHandler(async (req, res) => {
  const data = await getDashboard(dashboardPeriod(req.query), section);
  return ApiResponse.success(res, 200, 'Thống kê quản trị', data);
});

router.get('/dashboard', view, dashboard());
for (const section of sections) {
  router.get('/dashboard/' + section, view, dashboard(section));
}

const manage = requireAdmin('USER_MANAGE');
function decision(req, lock = false) {
  if (Object.keys(req.query).length) {
    throw ApiError.badRequest('Gửi thông tin xử lý trong phần thân yêu cầu.');
  }
  return decisionInput(req.body, lock);
}

router.get('/users', manage, asyncHandler(async (req, res) => {
  const { items, meta } = await listUsers(listInput(req.query));
  return ApiResponse.success(res, 200, 'Danh sách người dùng', items, meta);
}));

router.get('/users/:accountId', manage, asyncHandler(async (req, res) => {
  const data = await userDetail(identifier(req.params.accountId));
  return ApiResponse.success(res, 200, 'Chi tiết tài khoản', data);
}));

router.get('/users/:accountId/actions', manage, asyncHandler(async (req, res) => {
  const { items, meta } = await history(identifier(req.params.accountId), listInput(req.query, true));
  return ApiResponse.success(res, 200, 'Lịch sử xử lý', items, meta);
}));

router.post('/users/:accountId/warnings', requireAdmin('USER_WARN'), asyncHandler(async (req, res) => {
  const action = await issueWarning(req.user, identifier(req.params.accountId), decision(req));
  return ApiResponse.success(res, 201, 'Đã gửi cảnh cáo', action);
}));

router.post('/users/:accountId/locks', manage, asyncHandler(async (req, res) => {
  const action = await changeLock(req.user, identifier(req.params.accountId), decision(req, true));
  return ApiResponse.success(res, 201, 'Đã khóa tài khoản', action);
}));

const contentPermission = requireAdmin('CONTENT_MODERATE');
router.get('/posts/:id/media/:mediaId', contentPermission, asyncHandler(async (req, res) => {
  const { media } = await review('POST', {}, identifier(req.params.id));
  const file = media.find(entry => entry.media_id === identifier(req.params.mediaId));
  if (!file || !/^\/uploads\/posts\/[a-zA-Z0-9_-]+\.(?:jpe?g|png|gif|webp|mp4|mov|mpeg)$/i.test(file.url)) {
    throw ApiError.notFound('Không tìm thấy tệp đính kèm.');
  }
  res.sendFile(file.url.slice('/uploads/'.length), { root: require('../../../utils/fileStorage').UPLOAD_ROOT });
}));
for (const [path, type] of [['/posts', 'POST'], ['/comments', 'COMMENT']]) {
  router.get(path, contentPermission, asyncHandler(async (req, res) => {
    const { items, meta } = await review(type, contentInput(req.query));
    return ApiResponse.success(res, 200, 'Danh sách nội dung', items, meta);
  }));
  router.get(path + '/:id', contentPermission, asyncHandler(async (req, res) => {
    const data = await review(type, {}, identifier(req.params.id));
    return ApiResponse.success(res, 200, 'Chi tiết nội dung', data);
  }));
  router.post(path + '/:id/removals', contentPermission, asyncHandler(async (req, res) => {
    const action = await moderate(req.user, type, identifier(req.params.id), decision(req));
    return ApiResponse.success(res, 201, 'Đã gỡ nội dung', action);
  }));
}

const datingPermission = requireAdmin('DATING_MODERATE');
router.get('/dating-profiles', datingPermission, asyncHandler(async (req, res) => {
  const { items, meta } = await listDating(reviewInput(req.query));
  return ApiResponse.success(res, 200, 'Danh sách hồ sơ Hẹn hò', items, meta);
}));

router.get('/dating-profiles/:id', datingPermission, asyncHandler(async (req, res) => {
  const data = await datingDetail(identifier(req.params.id));
  return ApiResponse.success(res, 200, 'Chi tiết hồ sơ Hẹn hò', data);
}));

router.get('/dating-profiles/:id/media/:mediaId', datingPermission, asyncHandler(async (req, res, next) => {
  const file = await datingMedia(identifier(req.params.id), identifier(req.params.mediaId));
  res.sendFile(file, { root: require('node:path').join(require('../../../utils/fileStorage').UPLOAD_ROOT, 'dating'),
    cacheControl: false }, error => {
    if (error) next(error.status === 404 ? ApiError.notFound('Không tìm thấy ảnh hoặc video.') : error);
  });
}));

router.post('/dating-profiles/:id/suspensions', datingPermission, asyncHandler(async (req, res) => {
  const action = await changeSuspension(req.user, identifier(req.params.id), decision(req, true));
  return ApiResponse.success(res, 201, 'Đã đình chỉ hồ sơ Hẹn hò', action);
}));

router.get('/audit-logs', requireAdmin('AUDIT_VIEW'), asyncHandler(async (req, res) => {
  const { items, meta } = await listAudit(reviewInput(req.query, true));
  return ApiResponse.success(res, 200, 'Nhật ký quản trị', items, meta);
}));

// Derive the permission from the recorded decision, never from the request body.
router.post('/actions/:id/reverse', asyncHandler(async (req, res, next) => {
  const action = await models.ModerationAction.findOne({
    where: { action_id: identifier(req.params.id) },
    attributes: ['action', 'target_type', 'target_id'], raw: true,
  });
  req.decision = action;
  if (action?.action === 'SUSPEND') return datingPermission(req, res, next);
  if (action?.action === 'REMOVE') return contentPermission(req, res, next);
  return manage(req, res, next);
}), asyncHandler(async (req, res) => {
  const input = decision(req);
  if (req.decision?.action === 'SUSPEND') {
    const restored = await changeSuspension(req.user, req.decision.target_id, input, req.params.id);
    return ApiResponse.success(res, 200, 'Đã gỡ đình chỉ hồ sơ Hẹn hò', restored);
  }
  if (req.decision?.action === 'REMOVE') {
    const { target_type, target_id } = req.decision;
    const restored = await moderate(req.user, target_type, target_id, input, req.params.id);
    return ApiResponse.success(res, 200, 'Đã gỡ bỏ quyết định kiểm duyệt', restored);
  }
  const action = await reverseLock(req.user, req.params.id, input);
  return ApiResponse.success(res, 200, 'Đã gỡ lệnh khóa', action);
}));

router.use(require('../../reports/routes').adminCases);

router.use((err, req, res, next) => {
  if (err.statusCode >= 400 && err.statusCode < 500) return next(err);
  console.error('[Admin]', req.method, req.route?.path, err.name);
  return ApiResponse.error(res, 500, 'Không thể hoàn tất yêu cầu quản trị.');
});

module.exports = router;
