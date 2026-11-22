const HashtagService = require('../services/hashtag.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');
const { parsePagination } = require('../../../utils/pagination');

/**
 * Hashtag phổ biến
 * GET /api/v1/hashtags/trending?limit=10
 */
const getTrending = asyncHandler(async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit, 10) || 10, 50);
  const data = await HashtagService.getTrending(limit);
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * Bài viết theo hashtag
 * GET /api/v1/hashtags/:hashtagName/posts
 */
const getPostsByHashtag = asyncHandler(async (req, res) => {
  const { data, meta } = await HashtagService.getPostsByHashtag(
    req.params.hashtagName,
    req.user.userId,
    parsePagination(req.query, 10),
  );
  return ApiResponse.success(res, 200, 'Success', data, meta);
});

module.exports = {
  getTrending,
  getPostsByHashtag,
};
