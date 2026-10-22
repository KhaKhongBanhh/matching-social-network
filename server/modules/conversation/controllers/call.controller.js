const CallService = require('../services/call.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');
const { parsePagination } = require('../../../utils/pagination');

/**
 * Tạo call log
 * POST /api/v1/conversations/:id/calls
 */
const createCall = asyncHandler(async (req, res) => {
  const data = await CallService.createCall(req.params.id, req.user.userId, req.body);
  return ApiResponse.success(res, 201, 'Đã tạo cuộc gọi.', data);
});

/**
 * Lịch sử cuộc gọi
 * GET /api/v1/conversations/:id/calls?page=1&limit=20
 */
const getCallHistory = asyncHandler(async (req, res) => {
  const { items, meta } = await CallService.getCallHistory(
    req.params.id,
    req.user.userId,
    parsePagination(req.query),
  );
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

/**
 * Cập nhật call status
 * PUT /api/v1/calls/:callId
 */
const updateCall = asyncHandler(async (req, res) => {
  const data = await CallService.updateCall(req.params.callId, req.user.userId, req.body);
  return ApiResponse.success(res, 200, 'Đã cập nhật cuộc gọi.', data);
});

/**
 * Kết thúc call
 * PUT /api/v1/calls/:callId/end
 */
const endCall = asyncHandler(async (req, res) => {
  const data = await CallService.endCall(req.params.callId, req.user.userId);
  return ApiResponse.success(res, 200, 'Đã kết thúc cuộc gọi.', data);
});

module.exports = {
  createCall,
  getCallHistory,
  updateCall,
  endCall,
};
