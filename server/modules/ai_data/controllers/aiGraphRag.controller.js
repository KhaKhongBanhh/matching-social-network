const asyncHandler = require('../../../utils/asyncHandler');
const ApiError = require('../../../utils/ApiError');
const AiGraphRagService = require('../services/aiGraphRag.service');

const validUserId = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 64;

exports.getPairInsight = asyncHandler(async (req, res) => {
  const { targetUserId } = req.params;
  if (!validUserId(targetUserId)) throw ApiError.badRequest('targetUserId không hợp lệ');
  const data = await AiGraphRagService.getPairInsight(req.user.userId, targetUserId.trim());
  res.json({ success: true, data });
});

exports.getIcebreakers = asyncHandler(async (req, res) => {
  const { targetUserId } = req.params;
  if (!validUserId(targetUserId)) throw ApiError.badRequest('targetUserId không hợp lệ');
  const data = await AiGraphRagService.getIcebreakers(req.user.userId, targetUserId.trim());
  res.json({ success: true, data });
});

exports.getRecommendations = asyncHandler(async (req, res) => {
  const rawLimit = Number.parseInt(req.query.limit, 10);
  const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(20, rawLimit)) : 6;
  const data = await AiGraphRagService.getRecommendations(req.user.userId, limit);
  res.json({ success: true, data });
});

exports.getHubStatus = asyncHandler(async (_req, res) => {
  const data = await AiGraphRagService.getHubStatus();
  res.json({ success: true, data });
});
