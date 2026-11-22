const MatchService = require('../services/match.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');
const { parsePagination } = require('../../../utils/pagination');
const { getSuperLikeQuota } = require('../helpers/superLikeQuota');

/**
 * GET /api/v1/dating/suggestions?limit=10
 */
const getSuggestions = asyncHandler(async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit, 10) || 10, 30);
  const data = await MatchService.getSuggestions(req.user.userId, limit);
  const super_like_quota = await getSuperLikeQuota(req.user.userId);
  return ApiResponse.success(res, 200, 'Success', data, { super_like_quota });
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
  const data = await MatchService.unmatch(req.user.userId, req.params.matchId);
  return ApiResponse.success(res, 200, 'Đã hủy tương hợp.', data);
});

const getIncomingLikes = asyncHandler(async (req, res) => {
  const { items, meta } = await MatchService.getIncomingLikes(req.user.userId, parsePagination(req.query));
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

const openConversation = asyncHandler(async (req, res) => {
  const data = await MatchService.openConversation(req.user.userId, req.params.matchId);
  return ApiResponse.success(res, 200, 'Success', data);
});

module.exports = { getSuggestions, getMatches, getIncomingLikes, openConversation, unmatch };

