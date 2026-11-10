const AccountService = require('../services/account.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');

/**
 * Lấy thông tin profile của mình
 * GET /api/v1/account/me
 */
const getMyProfile = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const data = await AccountService.getMyProfile(req.user.accountId);
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * Cập nhật thông tin user
 * PUT /api/v1/account/me
 */
const updateUser = asyncHandler(async (req, res) => {
  const data = await AccountService.updateUser(req.user.userId, req.body);
  return ApiResponse.success(res, 200, 'Cập nhật thông tin thành công.', data);
});

/**
 * Cập nhật avatar
 * PUT /api/v1/account/me/avatar
 */
const updateAvatar = asyncHandler(async (req, res) => {
  if (!req.file) {
    return ApiResponse.error(res, 400, 'Vui lòng chọn file ảnh');
  }

  const data = await AccountService.updateAvatar(req.user.userId, req.file);
  return ApiResponse.success(res, 200, 'Cập nhật avatar thành công.', data);
});

/**
 * Cập nhật ảnh bìa
 * PUT /api/v1/account/me/cover
 */
const updateCover = asyncHandler(async (req, res) => {
  if (!req.file) {
    return ApiResponse.error(res, 400, 'Vui lòng chọn file ảnh');
  }

  const data = await AccountService.updateCover(req.user.userId, req.file);
  return ApiResponse.success(res, 200, 'Cập nhật ảnh bìa thành công.', data);
});

const removeAvatar = asyncHandler(async (req, res) => {
  const data = await AccountService.updateAvatar(req.user.userId, null);
  return ApiResponse.success(res, 200, 'Đã gỡ avatar.', data);
});
const removeCover = asyncHandler(async (req, res) => {
  const data = await AccountService.updateCover(req.user.userId, null);
  return ApiResponse.success(res, 200, 'Đã gỡ ảnh bìa.', data);
});

/**
 * Cập nhật profile mở rộng
 * PUT /api/v1/account/me/profile
 */
const updateProfile = asyncHandler(async (req, res) => {
  const data = await AccountService.updateProfile(req.user.userId, req.body);
  return ApiResponse.success(res, 200, 'Cập nhật profile thành công.', data);
});

/**
 * Cập nhật cài đặt riêng tư
 * PUT /api/v1/account/me/privacy
 */
const updatePrivacy = asyncHandler(async (req, res) => {
  const { privacy_level } = req.body;
  const data = await AccountService.updatePrivacy(req.user.userId, privacy_level);
  return ApiResponse.success(res, 200, 'Cập nhật cài đặt riêng tư thành công.', data);
});

/**
 * Xem trang cá nhân user khác
 * GET /api/v1/account/users/:userId
 */
const getUserProfile = asyncHandler(async (req, res) => {
  const { userId } = req.params;
  res.set('Cache-Control', 'private, no-store');
  const data = await AccountService.getUserProfile(userId, req.user.userId);
  return ApiResponse.success(res, 200, 'Success', data);
});

module.exports = {
  removeAvatar,
  removeCover,
  getMyProfile,
  updateUser,
  updateAvatar,
  updateCover,
  updateProfile,
  updatePrivacy,
  getUserProfile,
};
