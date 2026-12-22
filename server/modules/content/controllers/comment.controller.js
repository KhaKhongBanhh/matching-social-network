const CommentService = require('../services/comment.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');
const { parsePagination } = require('../../../utils/pagination');

// A single safe read lets the client reconcile a lost mutation response
// without scanning every page of comments/replies.
const getComment = asyncHandler(async (req, res) => {
  const data = await CommentService.getCommentById(req.params.commentId, req.user.userId);
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * Sửa comment
 * PUT /api/v1/comments/:commentId
 */
const updateComment = asyncHandler(async (req, res) => {
  const data = await CommentService.updateComment(req.params.commentId, req.user.userId, req.body.content);
  return ApiResponse.success(res, 200, 'Đã cập nhật bình luận.', data);
});

/**
 * Xóa comment (soft delete)
 * DELETE /api/v1/comments/:commentId
 */
const deleteComment = asyncHandler(async (req, res) => {
  const data = await CommentService.deleteComment(req.params.commentId, req.user);
  return ApiResponse.success(res, 200, 'Đã xóa bình luận.', data);
});

/**
 * Like / unlike comment
 * POST /api/v1/comments/:commentId/likes
 */
const toggleLike = asyncHandler(async (req, res) => {
  const data = await CommentService.toggleLike(req.params.commentId, req.user.userId);
  return ApiResponse.success(res, 200, data.is_liked ? 'Đã thích bình luận.' : 'Đã bỏ thích bình luận.', data);
});

const getLikes = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  const { data, meta } = await CommentService.getLikes(
    req.params.commentId,
    req.user.userId,
    parsePagination(req.query),
  );
  return ApiResponse.success(res, 200, 'Success', data, meta);
});

/**
 * Danh sách replies
 * GET /api/v1/comments/:commentId/replies
 */
const getReplies = asyncHandler(async (req, res) => {
  const { items, meta } = await CommentService.getReplies(
    req.params.commentId,
    req.user.userId,
    parsePagination(req.query, 10),
  );
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

module.exports = {
  getComment,
  updateComment,
  deleteComment,
  toggleLike,
  getLikes,
  getReplies,
};
