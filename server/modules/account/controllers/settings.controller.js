const SettingsService = require('../services/settings.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');

const getRefreshCookie = (req) => (req.cookies ? req.cookies.refreshToken : undefined);

/**
 * GET /api/v1/settings
 */
const getSettings = asyncHandler(async (req, res) => {
  const { userId, accountId } = req.user;
  const data = await SettingsService.getSettings(userId, accountId, getRefreshCookie(req));
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * GET /api/v1/settings/sessions
 */
const getSessions = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const data = await SettingsService.getSessions(req.user.accountId, getRefreshCookie(req));
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * DELETE /api/v1/settings/sessions/:tokenId
 */
const revokeSession = asyncHandler(async (req, res) => {
  await SettingsService.revokeSession(req.user.accountId, req.params.tokenId, getRefreshCookie(req));
  return ApiResponse.success(res, 200, 'Đã thu hồi phiên đăng nhập.');
});

/**
 * DELETE /api/v1/settings/sessions
 */
const revokeAllOtherSessions = asyncHandler(async (req, res) => {
  const data = await SettingsService.revokeAllOtherSessions(req.user.accountId, getRefreshCookie(req));
  return ApiResponse.success(res, 200, 'Đã thu hồi tất cả phiên đăng nhập khác.', data);
});

/**
 * GET /api/v1/settings/verification
 */
const getVerificationStatus = asyncHandler(async (req, res) => {
  const data = await SettingsService.getVerificationStatus(req.user.accountId, req.user.userId);
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * POST /api/v1/settings/verification/resend
 */
const resendVerification = asyncHandler(async (req, res) => {
  const data = await SettingsService.resendVerification(req.user.accountId);
  return ApiResponse.success(res, 200, data.message || 'Đã gửi lại email xác thực.');
});

module.exports = {
  getSettings,
  getSessions,
  revokeSession,
  revokeAllOtherSessions,
  getVerificationStatus,
  resendVerification,
};

