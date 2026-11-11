const PostService = require('../services/post.service');
const CommentService = require('../services/comment.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');
const { parsePagination, parseCursorPagination } = require('../../../utils/pagination');
const { cache } = require('../../../config/redis');

/**
 * Tạo bài viết
 * POST /api/v1/posts (multipart/form-data: content, visibility, media[])
 */
const createPost = asyncHandler(async (req, res) => {
  const data = await PostService.createPost(req.user.userId, req.body, req.files || []);
  // Xóa cache feed để cập nhật bài mới
  await cache.delPattern('cache:feed:*');
  return ApiResponse.success(res, 201, 'Đã tạo bài viết.', data);
});

/**
 * News feed
 * GET /api/v1/posts/feed?cursor=<last_post_id>&limit=10
 */
const getFeed = asyncHandler(async (req, res) => {
  const { cursor, limit } = parseCursorPagination(req.query, 10);
  const cacheKey = `cache:feed:${req.user.userId}:${cursor || 'start'}:${limit}`;

  const cached = await cache.get(cacheKey);
  if (cached) {
    res.setHeader('X-Cache', 'HIT');
    return ApiResponse.success(res, 200, 'Success (Redis Cache)', cached.items, cached.meta);
  }

  const { items, meta } = await PostService.getFeed(req.user.userId, { cursor, limit });
  await cache.set(cacheKey, { items, meta }, 300); // Cache 5 phút (đủ thời gian demo và kiểm tra)
  res.setHeader('X-Cache', 'MISS');
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

/**
 * Danh sách bài viết đã lưu
 * GET /api/v1/posts/saved
 */
const getSavedPosts = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const { items, meta } = await PostService.getSavedPosts(req.user.userId, parsePagination(req.query));
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

/**
 * Bài viết của 1 user
 * GET /api/v1/posts/users/:userId
 */
const getUserPosts = asyncHandler(async (req, res) => {
  const { items, meta } = await PostService.getUserPosts(
    req.user.userId,
    req.params.userId,
    parsePagination(req.query, 10),
  );
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

/**
 * Chi tiết bài viết
 * GET /api/v1/posts/:postId
 */
const getPost = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const data = await PostService.getPostById(req.params.postId, req.user.userId);
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * Sửa bài viết
 * PUT /api/v1/posts/:postId
 */
const updatePost = asyncHandler(async (req, res) => {
  const data = await PostService.updatePost(req.params.postId, req.user.userId, req.body, req.files || []);
  return ApiResponse.success(res, 200, 'Đã cập nhật bài viết.', data);
});

/**
 * Xóa bài viết (soft delete)
 * DELETE /api/v1/posts/:postId
 */
const deletePost = asyncHandler(async (req, res) => {
  const data = await PostService.deletePost(req.params.postId, req.user);
  await cache.delPattern('cache:feed:*');
  return ApiResponse.success(res, 200, 'Đã xóa bài viết.', data);
});

/**
 * Tạo / toggle reaction
 * POST /api/v1/posts/:postId/reactions
 */
const toggleReaction = asyncHandler(async (req, res) => {
  const data = await PostService.toggleReaction(req.params.postId, req.user.userId, req.body.type);
  // Xóa cache reactions của bài viết và cache feed liên quan
  await cache.delPattern(`cache:reactions:${req.params.postId}:*`);
  await cache.delPattern('cache:feed:*');
  const messages = {
    CREATED: 'Đã bày tỏ cảm xúc.',
    UPDATED: 'Đã thay đổi cảm xúc.',
    REMOVED: 'Đã gỡ cảm xúc.',
  };
  return ApiResponse.success(res, 200, messages[data.action], data);
});

/**
 * Xóa reaction
 * DELETE /api/v1/posts/:postId/reactions
 */
const removeReaction = asyncHandler(async (req, res) => {
  const data = await PostService.removeReaction(req.params.postId, req.user.userId);
  await cache.delPattern(`cache:reactions:${req.params.postId}:*`);
  await cache.delPattern('cache:feed:*');
  return ApiResponse.success(res, 200, 'Đã gỡ cảm xúc.', data);
});

/**
 * Danh sách reactions
 * GET /api/v1/posts/:postId/reactions?type=LIKE
 */
const getReactions = asyncHandler(async (req, res) => {
  const cacheKey = `cache:reactions:${req.params.postId}:${req.query.type || 'ALL'}:${req.query.page || 1}`;
  const cached = await cache.get(cacheKey);
  if (cached) {
    res.setHeader('X-Cache', 'HIT');
    return ApiResponse.success(res, 200, 'Success (Redis Cache)', cached.data, cached.meta);
  }

  const { data, meta } = await PostService.getReactions(req.params.postId, req.user.userId, {
    type: req.query.type,
    ...parsePagination(req.query),
  });
  await cache.set(cacheKey, { data, meta }, 30); // Cache 30s
  res.setHeader('X-Cache', 'MISS');
  return ApiResponse.success(res, 200, 'Success', data, meta);
});

/**
 * Tạo comment
 * POST /api/v1/posts/:postId/comments
 */
const createComment = asyncHandler(async (req, res) => {
  const data = await CommentService.createComment(req.params.postId, req.user.userId, req.body);
  return ApiResponse.success(res, 201, 'Đã bình luận.', data);
});

/**
 * Danh sách comment gốc
 * GET /api/v1/posts/:postId/comments
 */
const getComments = asyncHandler(async (req, res) => {
  const { items, meta } = await CommentService.getPostComments(
    req.params.postId,
    req.user.userId,
    parsePagination(req.query),
  );
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

/**
 * Lưu / bỏ lưu bài viết
 * POST /api/v1/posts/:postId/save
 */
const toggleSave = asyncHandler(async (req, res) => {
  const data = await PostService.toggleSave(req.params.postId, req.user.userId);
  return ApiResponse.success(res, 200, data.is_saved ? 'Đã lưu bài viết.' : 'Đã bỏ lưu bài viết.', data);
});

const setSaved = asyncHandler(async (req, res) => {
  const data = await PostService.setSaved(req.params.postId, req.user.userId, req.method === 'PUT');
  return ApiResponse.success(res, 200, 'Đã cập nhật trạng thái lưu bài viết.', data);
});

/**
 * Chia sẻ bài viết
 * POST /api/v1/posts/:postId/share
 */
const sharePost = asyncHandler(async (req, res) => {
  const data = await PostService.sharePost(req.params.postId, req.user.userId, req.body.message);
  return ApiResponse.success(res, 201, 'Đã chia sẻ bài viết.', data);
});

module.exports = {
  createPost,
  getFeed,
  getSavedPosts,
  getUserPosts,
  getPost,
  updatePost,
  deletePost,
  toggleReaction,
  removeReaction,
  getReactions,
  createComment,
  getComments,
  toggleSave,
  setSaved,
  sharePost,
};
