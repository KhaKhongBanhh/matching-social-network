const NotificationService = require('../services/notification.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');
const { parsePagination } = require('../../../utils/pagination');
const { cache } = require('../../../config/redis');

/**
 * GET /api/v1/notifications?page&limit&type&unread_only
 */
const getNotifications = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const { items, meta } = await NotificationService.getNotifications(req.user.userId, {
    ...parsePagination(req.query),
    type: req.query.type,
    unreadOnly: req.query.unread_only === 'true',
  });
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

/**
 * GET /api/v1/notifications/unread-count
 */
const getUnreadCount = asyncHandler(async (req, res) => {
  const cacheKey = `cache:unread:${req.user.userId}`;
  const cached = await cache.get(cacheKey);
  if (cached !== null && cached !== undefined) {
    res.setHeader('X-Cache', 'HIT');
    return ApiResponse.success(res, 200, 'Success (Redis Cache)', cached);
  }

  const data = await NotificationService.getUnreadCount(req.user.userId);
  await cache.set(cacheKey, data, 15); // Cache 15s (giảm spam truy vấn DB)
  res.setHeader('X-Cache', 'MISS');
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * PUT /api/v1/notifications/:notificationId/read
 */
const markAsRead = asyncHandler(async (req, res) => {
  const data = await NotificationService.markAsRead(req.user.userId, req.params.notificationId);
  await cache.del(`cache:unread:${req.user.userId}`);
  return ApiResponse.success(res, 200, 'Đã đánh dấu đã đọc.', data);
});

/**
 * PUT /api/v1/notifications/read-all
 */
const markAllAsRead = asyncHandler(async (req, res) => {
  const data = await NotificationService.markAllAsRead(req.user.userId);
  await cache.del(`cache:unread:${req.user.userId}`);
  return ApiResponse.success(res, 200, 'Đã đánh dấu tất cả đã đọc.', data);
});

/**
 * DELETE /api/v1/notifications/:notificationId
 */
const deleteNotification = asyncHandler(async (req, res) => {
  await NotificationService.deleteNotification(req.user.userId, req.params.notificationId);
  return ApiResponse.success(res, 200, 'Đã xóa thông báo.');
});

/**
 * GET /api/v1/notifications/settings
 */
const getSettings = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const data = await NotificationService.getSettings(req.user.userId);
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * PUT /api/v1/notifications/settings
 */
const updateSettings = asyncHandler(async (req, res) => {
  const data = await NotificationService.updateSettings(req.user.userId, req.body);
  return ApiResponse.success(res, 200, 'Đã cập nhật cài đặt thông báo.', data);
});

/**
 * POST /api/v1/notifications/device-tokens
 */
const registerDeviceToken = asyncHandler(async (req, res) => {
  const data = await NotificationService.registerDeviceToken(req.user.userId, req.body);
  return ApiResponse.success(res, data.created ? 201 : 200, 'Đã đăng ký device token.', data);
});

/**
 * DELETE /api/v1/notifications/device-tokens
 */
const removeDeviceToken = asyncHandler(async (req, res) => {
  await NotificationService.removeDeviceToken(req.user.userId, req.body.device_token);
  return ApiResponse.success(res, 200, 'Đã xóa device token.');
});

module.exports = {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  getSettings,
  updateSettings,
  registerDeviceToken,
  removeDeviceToken,
};

