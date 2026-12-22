const path = require('node:path');
const sharp = require('sharp');
const StoryService = require('../services/story.service');
const ApiResponse = require('../../../utils/ApiResponse');
const ApiError = require('../../../utils/ApiError');
const asyncHandler = require('../../../utils/asyncHandler');
const { parsePagination } = require('../../../utils/pagination');

/**
 * Tạo story
 * POST /api/v1/stories (multipart/form-data: media, caption)
 */
const createStory = asyncHandler(async (req, res) => {
  const data = await StoryService.createStory(req.user.userId, req.file, req.body.caption, req.body.music);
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

const getStoryMedia = asyncHandler(async (req, res, next) => {
  const file = await StoryService.getStoryMedia(req.params.storyId, req.user.userId);
  res.set('X-Content-Type-Options', 'nosniff');
  res.type(file.mime);
  return res.sendFile(path.basename(file.path), { root: path.dirname(file.path), cacheControl: false, lastModified: false }, error => {
    if (error && !res.headersSent) next(ApiError.notFound('Không tìm thấy ảnh hoặc video của story'));
  });
});

const getStoryPreview = asyncHandler(async (req, res) => {
  const file = await StoryService.getStoryMedia(req.params.storyId, req.user.userId);
  if (!file.mime.startsWith('image/')) throw ApiError.notFound('Tin này không có ảnh xem trước');
  let preview;
  try {
    preview = await sharp(file.path, { limitInputPixels: 25_000_000 })
      .rotate().resize(288, 440, { fit: 'cover', withoutEnlargement: true })
      .webp({ quality: 76 }).toBuffer();
  } catch {
    throw ApiError.notFound('Không tải được ảnh xem trước');
  }
  return res.type('image/webp').send(preview);
});

/**
 * Đánh dấu đã xem
 * POST /api/v1/stories/:storyId/view
 */
const markViewed = asyncHandler(async (req, res) => {
  const data = await StoryService.markViewed(req.params.storyId, req.user.userId);
  return ApiResponse.success(res, 200, 'Đã xem story.', data);
});

const replyToStory = asyncHandler(async (req, res) => {
  const { data, created } = await StoryService.reply(req.params.storyId, req.user.userId, req.body);
  return ApiResponse.success(res, created ? 201 : 200, 'Đã gửi phản hồi.', data);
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
  getStoryMedia,
  getStoryPreview,
  markViewed,
  replyToStory,
  getViewers,
  deleteStory,
};
