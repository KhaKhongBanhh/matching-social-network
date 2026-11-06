const SwipeService = require('../services/swipe.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');

/**
 * POST /api/v1/dating/swipe
 */
const swipe = asyncHandler(async (req, res) => {
  const { swiped_id: swipedId, direction } = req.body;
  const data = await SwipeService.swipe(req.user.userId, swipedId, direction);
  return ApiResponse.success(res, 200, data.is_match ? 'Đã match!' : 'Đã ghi nhận.', data);
});

const status = asyncHandler(async (req, res) => {
  const data = await SwipeService.status(req.user.userId, req.params.userId);
  return ApiResponse.success(res, 200, 'Success', data);
});

module.exports = { swipe, status };

