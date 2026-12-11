const path = require('node:path');
const DatingProfileService = require('../services/datingProfile.service');
const { UPLOAD_ROOT } = require('../../../utils/fileStorage');
const ApiError = require('../../../utils/ApiError');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');
const { regionOptions } = require('../helpers/datingRegions');
const { datingCatalog } = require('../helpers/datingCatalog');
const { canOfferBioConsentOnCreation } = require('../../ai_data/services/matchingConsent.service');

const getRegions = (_req, res) => ApiResponse.success(res, 200, 'Success', regionOptions);
const getCatalog = asyncHandler(async (req, res) => {
  const offer = await canOfferBioConsentOnCreation(req.user.userId);
  return ApiResponse.success(res, 200, 'Success', datingCatalog, offer ? { offer_bio_gemini_consent: true } : null);
});

/**
 * GET /api/v1/dating/profile
 */
const getMyProfile = asyncHandler(async (req, res) => {
  const data = await DatingProfileService.getMyProfile(req.user.userId);
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * PUT /api/v1/dating/profile (optional fields; multipart interest_tags is a JSON array)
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

const getMedia = asyncHandler(async (req, res, next) => {
  const filename = await DatingProfileService.getMediaFilename(req.user.userId, req.params.mediaId);
  res.sendFile(filename, { root: path.join(UPLOAD_ROOT, 'dating'), cacheControl: false }, error => {
    if (error) next(error.status === 404 ? ApiError.notFound('Không tìm thấy ảnh hoặc video.') : error);
  });
});

module.exports = {
  getRegions,
  getCatalog,
  getMedia,
  getMyProfile,
  upsertProfile,
  getUserProfile,
  deleteMedia,
  setPrimaryMedia,
  getPreferences,
  updatePreferences,
};

