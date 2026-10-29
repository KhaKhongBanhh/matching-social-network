const AiConsentService = require('../services/aiConsent.service');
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

module.exports = { getConsent, updateConsent };

