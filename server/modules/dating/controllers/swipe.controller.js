const SwipeService = require('../services/swipe.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');
const { getSuperLikeQuota } = require('../helpers/superLikeQuota');

async function quotaMeta(data, userId) {
  return data.direction === 'SUPER' ? { super_like_quota: await getSuperLikeQuota(userId) } : null;
}

/**
 * POST /api/v1/dating/swipe
 */
const swipe = asyncHandler(async (req, res) => {
  const { swiped_id: swipedId, direction } = req.body;
  const data = await SwipeService.swipe(req.user.userId, swipedId, direction, {
    presentation_id: req.body.presentation_id, surface: req.body.surface,
  });
  return ApiResponse.success(res, 200, data.is_match ? 'Đã match!' : 'Đã ghi nhận.', data, await quotaMeta(data, req.user.userId));
});

const status = asyncHandler(async (req, res) => {
  const data = await SwipeService.status(req.user.userId, req.params.userId);
  return ApiResponse.success(res, 200, 'Success', data, await quotaMeta(data, req.user.userId));
});

const undoSkip = asyncHandler(async (req, res) => {
  const { swipe_id, undo_key } = req.body;
  const data = await SwipeService.undoSkip(req.user.userId, req.params.userId, swipe_id, undo_key);
  return ApiResponse.success(res, 200, 'Đã hoàn tác lượt bỏ qua.', data);
});

module.exports = { swipe, status, undoSkip };

