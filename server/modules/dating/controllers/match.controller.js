const MatchService = require('../services/match.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');
const { parsePagination } = require('../../../utils/pagination');

/**
 * GET /api/v1/dating/suggestions?limit=10
 */
const getSuggestions = asyncHandler(async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit, 10) || 10, 30);
  const data = await MatchService.getSuggestions(req.user.userId, limit);
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * GET /api/v1/dating/matches?page&limit
 */
const getMatches = asyncHandler(async (req, res) => {
  const { items, meta } = await MatchService.getMatches(req.user.userId, parsePagination(req.query));
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

/**
 * DELETE /api/v1/dating/matches/:matchId
 */
const unmatch = asyncHandler(async (req, res) => {
  await MatchService.unmatch(req.user.userId, req.params.matchId);
  return ApiResponse.success(res, 200, 'Đã hủy match.');
});

module.exports = { getSuggestions, getMatches, unmatch };

