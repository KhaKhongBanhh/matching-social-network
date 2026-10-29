const DatingProfileService = require('../services/datingProfile.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');

/**
 * GET /api/v1/dating/profile
 */
const getMyProfile = asyncHandler(async (req, res) => {
  const data = await DatingProfileService.getMyProfile(req.user.userId);
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * PUT /api/v1/dating/profile (multipart: bio, is_active, media[] <= 6)
 */
const upsertProfile = asyncHandler(async (req, res) => {
  const data = await DatingProfileService.upsertProfile(req.user.userId, req.body, req.files || []);
  return ApiResponse.success(res, 200, 'Đã cập nhật dating profile.', data);
});

/**
 * GET /api/v1/dating/profiles/:userId
 */
const getUserProfile = asyncHandler(async (req, res) => {
  const data = await DatingProfileService.getUserProfile(req.user.userId, req.params.userId);
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * DELETE /api/v1/dating/profile/media/:mediaId
 */
const deleteMedia = asyncHandler(async (req, res) => {
  await DatingProfileService.deleteMedia(req.user.userId, req.params.mediaId);
  return ApiResponse.success(res, 200, 'Đã xóa media.');
});

/**
 * PUT /api/v1/dating/profile/media/:mediaId/primary
 */
const setPrimaryMedia = asyncHandler(async (req, res) => {
  const data = await DatingProfileService.setPrimaryMedia(req.user.userId, req.params.mediaId);
  return ApiResponse.success(res, 200, 'Đã đặt ảnh chính.', data);
});

/**
 * GET /api/v1/dating/preferences
 */
const getPreferences = asyncHandler(async (req, res) => {
  const data = await DatingProfileService.getPreferences(req.user.userId);
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * PUT /api/v1/dating/preferences
 */
const updatePreferences = asyncHandler(async (req, res) => {
  const data = await DatingProfileService.updatePreferences(req.user.userId, req.body);
  return ApiResponse.success(res, 200, 'Đã cập nhật sở thích hẹn hò.', data);
});

module.exports = {
  getMyProfile,
  upsertProfile,
  getUserProfile,
  deleteMedia,
  setPrimaryMedia,
  getPreferences,
  updatePreferences,
};

