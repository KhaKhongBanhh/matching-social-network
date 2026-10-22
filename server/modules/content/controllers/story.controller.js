const StoryService = require('../services/story.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');
const { parsePagination } = require('../../../utils/pagination');

/**
 * Tạo story
 * POST /api/v1/stories (multipart/form-data: media, caption)
 */
const createStory = asyncHandler(async (req, res) => {
  const data = await StoryService.createStory(req.user.userId, req.file, req.body.caption);
  return ApiResponse.success(res, 201, 'Đã đăng story.', data);
});

/**
 * Story feed (mình + bạn bè)
 * GET /api/v1/stories/feed
 */
const getStoryFeed = asyncHandler(async (req, res) => {
  const data = await StoryService.getStoryFeed(req.user.userId);
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * Story còn hạn của 1 user
 * GET /api/v1/stories/users/:userId
 */
const getUserStories = asyncHandler(async (req, res) => {
  const data = await StoryService.getUserStories(req.user.userId, req.params.userId);
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * Đánh dấu đã xem
 * POST /api/v1/stories/:storyId/view
 */
const markViewed = asyncHandler(async (req, res) => {
  const data = await StoryService.markViewed(req.params.storyId, req.user.userId);
  return ApiResponse.success(res, 200, 'Đã xem story.', data);
});

/**
 * Danh sách người xem
 * GET /api/v1/stories/:storyId/viewers
 */
const getViewers = asyncHandler(async (req, res) => {
  const { items, meta } = await StoryService.getViewers(
    req.params.storyId,
    req.user.userId,
    parsePagination(req.query),
  );
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

/**
 * Xóa story
 * DELETE /api/v1/stories/:storyId
 */
const deleteStory = asyncHandler(async (req, res) => {
  const data = await StoryService.deleteStory(req.params.storyId, req.user.userId);
  return ApiResponse.success(res, 200, 'Đã xóa story.', data);
});

module.exports = {
  createStory,
  getStoryFeed,
  getUserStories,
  markViewed,
  getViewers,
  deleteStory,
};
