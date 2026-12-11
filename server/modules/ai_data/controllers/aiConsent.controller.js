const AiConsentService = require('../services/aiConsent.service');
const MatchingConsentService = require('../services/matchingConsent.service');
const { withMatchingInterests, updateInterestControl } = require('../services/matchingInterestProfile.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');

/**
 * GET /api/v1/settings/ai-consent
 */
const getConsent = asyncHandler(async (req, res) => {
  const data = await AiConsentService.getConsentWithInfo(req.user.userId);
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * PUT /api/v1/settings/ai-consent  { is_consented: boolean }
 */
const updateConsent = asyncHandler(async (req, res) => {
  const data = await AiConsentService.updateConsent(req.user.userId, req.body.is_consented);
  return ApiResponse.success(
    res,
    200,
    data.is_consented ? 'Đã đồng ý cung cấp dữ liệu cho AI.' : 'Đã thu hồi đồng ý và xóa dữ liệu AI liên quan.',
    data,
  );
});

const getMatchingScopes = asyncHandler(async (req, res) => {
  const data = await MatchingConsentService.getScopes(req.user.userId);
  res.set('Cache-Control', 'no-store');
  return ApiResponse.success(res, 200, 'Success', data);
});

const updateMatchingScope = asyncHandler(async (req, res) => {
  const data = await MatchingConsentService.updateScope(req.user.userId, req.body);
  res.set('Cache-Control', 'no-store');
  return ApiResponse.success(res, 200, 'Đã lưu quyền dữ liệu cho AI Matching.', data);
});

const getMatchingInterests = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  return withMatchingInterests(req.user.userId,
    profile => ApiResponse.success(res, 200, 'Success', profile));
});

const updateMatchingInterest = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const profile = await updateInterestControl(req.user.userId, req.body);
  return ApiResponse.success(res, 200, 'Đã lưu lựa chọn sở thích.', profile);
});

module.exports = { getConsent, updateConsent, getMatchingScopes, updateMatchingScope, getMatchingInterests, updateMatchingInterest };

