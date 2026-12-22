const FriendService = require('../services/friend.service');
const FriendSuggestionService = require('../services/friendSuggestion.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');
const { parsePagination } = require('../../../utils/pagination');

/**
 * Danh sách bạn bè của mình
 * GET /api/v1/friends?page=1&limit=20&search=john&sort=recent|name
 */
const getMyFriends = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const pagination = parsePagination(req.query);
  const { items, meta } = await FriendService.getMyFriends(req.user.userId, {
    ...pagination,
    search: req.query.search,
    sort: req.query.sort,
  });
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

/**
 * Danh sách bạn bè của user khác
 * GET /api/v1/friends/users/:userId
 */
const getUserFriends = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const pagination = parsePagination(req.query);
  const { items, meta } = await FriendService.getUserFriends(req.user.userId, req.params.userId, {
    ...pagination,
    search: req.query.search,
    sort: req.query.sort,
  });
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

/**
 * Trạng thái quan hệ với user khác
 * GET /api/v1/friends/status/:userId
 */
const getFriendshipStatus = asyncHandler(async (req, res) => {
  const data = await FriendService.getFriendshipStatus(req.user.userId, req.params.userId);
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * Gửi lời mời kết bạn
 * POST /api/v1/friends/requests
 */
const sendRequest = asyncHandler(async (req, res) => {
  const { receiver_id, message } = req.body;
  const data = await FriendService.sendRequest(req.user.userId, receiver_id, message);
  return ApiResponse.success(res, 201, 'Đã gửi lời mời kết bạn.', data);
});

/**
 * Danh sách lời mời đã nhận
 * GET /api/v1/friends/requests/received
 */
const getReceivedRequests = asyncHandler(async (req, res) => {
  const { items, meta } = await FriendService.getReceivedRequests(req.user.userId, parsePagination(req.query));
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

/**
 * Danh sách lời mời đã gửi
 * GET /api/v1/friends/requests/sent
 */
const getSentRequests = asyncHandler(async (req, res) => {
  const { items, meta } = await FriendService.getSentRequests(req.user.userId, parsePagination(req.query));
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

/**
 * Chấp nhận lời mời
 * PUT /api/v1/friends/requests/:requestId/accept
 */
const acceptRequest = asyncHandler(async (req, res) => {
  const data = await FriendService.acceptRequest(req.params.requestId, req.user.userId);
  return ApiResponse.success(res, 200, 'Đã chấp nhận lời mời kết bạn.', data);
});

/**
 * Từ chối lời mời
 * PUT /api/v1/friends/requests/:requestId/reject
 */
const rejectRequest = asyncHandler(async (req, res) => {
  const data = await FriendService.rejectRequest(req.params.requestId, req.user.userId);
  return ApiResponse.success(res, 200, 'Đã từ chối lời mời kết bạn.', data);
});

/**
 * Hủy lời mời đã gửi
 * PUT /api/v1/friends/requests/:requestId/cancel
 */
const cancelRequest = asyncHandler(async (req, res) => {
  const data = await FriendService.cancelRequest(req.params.requestId, req.user.userId);
  return ApiResponse.success(res, 200, 'Đã hủy lời mời kết bạn.', data);
});

/**
 * Hủy kết bạn
 * DELETE /api/v1/friends/:friendshipId
 */
const unfriend = asyncHandler(async (req, res) => {
  const data = await FriendService.unfriend(req.params.friendshipId, req.user.userId);
  require('../../conversation/helpers/conversationEvents').notifyUsers([req.user.userId, data.friend_id], null, 'access');
  return ApiResponse.success(res, 200, 'Đã hủy kết bạn.', data);
});

/**
 * Chặn người dùng
 * POST /api/v1/friends/block
 */
const blockUser = asyncHandler(async (req, res) => {
  const data = await FriendService.blockUser(req.user.userId, req.body.blocked_id);
  require('../../conversation/helpers/conversationEvents').notifyUsers([req.user.userId, req.body.blocked_id], null, 'access');
  return ApiResponse.success(res, 201, 'Đã chặn người dùng.', data);
});

/**
 * Bỏ chặn người dùng
 * DELETE /api/v1/friends/block/:blockedId
 */
const unblockUser = asyncHandler(async (req, res) => {
  const data = await FriendService.unblockUser(req.user.userId, req.params.blockedId, req.body?.block_id);
  require('../../conversation/helpers/conversationEvents').notifyUsers([req.user.userId, req.params.blockedId], null, 'access');
  return ApiResponse.success(res, 200, 'Đã bỏ chặn người dùng.', data);
});

/**
 * Danh sách người bị chặn
 * GET /api/v1/friends/blocked
 */
const getBlockedUsers = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const { items, meta } = await FriendService.getBlockedUsers(req.user.userId, {
    ...parsePagination(req.query), blockedId: req.query.user_id,
  });
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

const getSuggestions = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const { items, meta } = await FriendSuggestionService.list(req.user.userId, parsePagination(req.query));
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

const dismissSuggestion = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const data = await FriendSuggestionService.dismiss(req.user.userId, req.params.userId);
  return ApiResponse.success(res, 200, 'Đã ẩn gợi ý.', data);
});

module.exports = {
  getSuggestions,
  dismissSuggestion,
  getMyFriends,
  getUserFriends,
  getFriendshipStatus,
  sendRequest,
  getReceivedRequests,
  getSentRequests,
  acceptRequest,
  rejectRequest,
  cancelRequest,
  unfriend,
  blockUser,
  unblockUser,
  getBlockedUsers,
};
