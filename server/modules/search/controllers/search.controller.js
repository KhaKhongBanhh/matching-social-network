const SearchService = require('../services/search.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');
const { parsePagination } = require('../../../utils/pagination');

/**
 * Tìm kiếm tổng hợp
 * GET /api/v1/search?q=john&type=all&limit=5
 */
const search = asyncHandler(async (req, res) => {
  const { q, type = 'all' } = req.query;
  const pagination = parsePagination(req.query);

  const data = await SearchService.searchAll(q, req.user.userId, type, pagination);

  // Lưu lịch sử tìm kiếm (fire-and-forget)
  const totalResults = (data.users ? data.users.length : 0)
    + (data.posts ? data.posts.length : 0)
    + (data.hashtags ? data.hashtags.length : 0);
  SearchService.saveSearchLog(req.user.userId, q, totalResults);

  return ApiResponse.success(res, 200, 'Success', data, data.meta || null);
});

/**
 * Tìm kiếm người dùng
 * GET /api/v1/search/users?q=john&page=1&limit=20
 */
const searchUsers = asyncHandler(async (req, res) => {
  const { q, suggest } = req.query;
  if (suggest === '1') {
    res.setHeader('Cache-Control', 'private, no-store');
    const items = await SearchService.suggestUsers(q, req.user.userId);
    return ApiResponse.success(res, 200, 'Success', items);
  }
  const pagination = parsePagination(req.query);

  const { items, meta } = await SearchService.searchUsers(q, req.user.userId, pagination);

  SearchService.saveSearchLog(req.user.userId, q, meta.total_items);

  return ApiResponse.success(res, 200, 'Success', items, meta);
});

/**
 * Tìm kiếm bài viết
 * GET /api/v1/search/posts?q=nodejs&page=1&limit=10
 */
const searchPosts = asyncHandler(async (req, res) => {
  const { q } = req.query;
  const pagination = parsePagination(req.query, 10);

  const { items, meta } = await SearchService.searchPosts(q, req.user.userId, pagination);

  SearchService.saveSearchLog(req.user.userId, q, meta.total_items);

  return ApiResponse.success(res, 200, 'Success', items, meta);
});

/**
 * Tìm kiếm hashtag
 * GET /api/v1/search/hashtags?q=nodejs&limit=10
 */
const searchHashtags = asyncHandler(async (req, res) => {
  const { q } = req.query;
  const limit = parseInt(req.query.limit) || 10;

  const data = await SearchService.searchHashtags(q, { limit });

  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * Lịch sử tìm kiếm gần đây
 * GET /api/v1/search/history?limit=10
 */
const getSearchHistory = asyncHandler(async (req, res) => {
  const limit = parseInt(req.query.limit) || 10;
  const data = await SearchService.getSearchHistory(req.user.userId, { limit });
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * Xóa tất cả lịch sử tìm kiếm
 * DELETE /api/v1/search/history
 */
const clearSearchHistory = asyncHandler(async (req, res) => {
  const data = await SearchService.clearSearchHistory(req.user.userId);
  return ApiResponse.success(res, 200, 'Đã xóa lịch sử tìm kiếm.', data);
});

/**
 * Xóa 1 lịch sử tìm kiếm
 * DELETE /api/v1/search/history/:logId
 */
const deleteSearchLog = asyncHandler(async (req, res) => {
  const data = await SearchService.deleteSearchLog(req.params.logId, req.user.userId);
  return ApiResponse.success(res, 200, 'Đã xóa.', data);
});

module.exports = {
  search,
  searchUsers,
  searchPosts,
  searchHashtags,
  getSearchHistory,
  clearSearchHistory,
  deleteSearchLog,
};
