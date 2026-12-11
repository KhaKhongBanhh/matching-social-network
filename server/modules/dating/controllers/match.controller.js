const MatchService = require('../services/match.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');
const { parsePagination } = require('../../../utils/pagination');
const { getSuperLikeQuota } = require('../helpers/superLikeQuota');
const { suggestions } = require('../../../config/matchingPolicy');
const { observeCard } = require('../services/behavioralTracking.service');

/**
 * GET /api/v1/dating/suggestions?limit=10&batch=<optional cursor>
 */
const getSuggestions = asyncHandler(async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit, 10) || suggestions.defaultLimit, suggestions.maxLimit);
  const super_like_quota = await getSuperLikeQuota(req.user.userId);
  const { items, batch, nextBatch, presentationBatch, matchingAiStatus, matchingAiMethod } = await MatchService.getSuggestionBatch(req.user.userId, {
    limit, batchToken: req.query.batch, sessionId: req.get('X-Matching-Session'),
  });
  res.set('Cache-Control', 'private, no-store');
  return ApiResponse.success(res, 200, 'Success', items, {
    super_like_quota,
    presentation_server_time: new Date().toISOString(),
    ...(batch && { batch, next_batch: nextBatch }),
    ...(presentationBatch && { presentation_batch: presentationBatch }),
    ...(matchingAiStatus && { matching_ai_status: matchingAiStatus }),
    ...(matchingAiMethod && { matching_ai_method: matchingAiMethod }),
  });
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
  const { items, meta } = await MatchService.getIncomingLikes(req.user.userId, {
    ...parsePagination(req.query), batchToken: req.query.batch, sessionId: req.get('X-Matching-Session'),
  });
  res.set('Cache-Control', 'private, no-store');
  return ApiResponse.success(res, 200, 'Success', items, { ...meta, presentation_server_time: new Date().toISOString() });
});

const openConversation = asyncHandler(async (req, res) => {
  const data = await MatchService.openConversation(req.user.userId, req.params.matchId);
  return ApiResponse.success(res, 200, 'Success', data);
});

const recordObservation = asyncHandler(async (req, res) => {
  await observeCard(req.user.userId, req.body);
  return res.status(202).end();
});

module.exports = { getSuggestions, getMatches, getIncomingLikes, recordObservation, openConversation, unmatch };

