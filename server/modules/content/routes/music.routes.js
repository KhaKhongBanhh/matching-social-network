const router = require('express').Router();
const { authenticate } = require('../../../middlewares/auth.middleware');
const asyncHandler = require('../../../utils/asyncHandler');
const ApiError = require('../../../utils/ApiError');
const ApiResponse = require('../../../utils/ApiResponse');
const { client } = require('../services/music.service');

router.use((req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
router.use(authenticate);
router.use((req, res, next) => req.user.userId ? next() : next(ApiError.forbidden('Tài khoản chưa có hồ sơ người dùng.')));
router.get('/tracks', asyncHandler(async (req, res) => {
  const search = req.query.q ?? '';
  const page = req.query.page ?? '1';
  if (Object.keys(req.query).some(key => !['q', 'page'].includes(key))
    || typeof search !== 'string' || search.length > 100 || typeof page !== 'string'
    || !/^[1-9]\d{0,2}$/.test(page)) throw ApiError.badRequest('Từ khóa hoặc trang tìm nhạc không hợp lệ.');
  await client.rateLimit(req.user.userId);
  const result = await client.search(search.trim(), Number(page));
  return ApiResponse.success(res, 200, 'Đã tải nhạc.', result.tracks, { page: Number(page), has_next: result.more });
}));
router.get('/tracks/:trackId', asyncHandler(async (req, res) => {
  await client.rateLimit(req.user.userId);
  return ApiResponse.success(res, 200, 'Đã tải bài nhạc.', await client.track(req.params.trackId));
}));
module.exports = router;
