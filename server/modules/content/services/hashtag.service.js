const { Op } = require('sequelize');
const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { getPaginationMeta } = require('../../../utils/pagination');
const {
  normalizeHashtagName,
  getViewerContext,
  buildVisiblePostWhere,
  fetchPostsByIds,
} = require('../helpers/content.helper');

const { Post, Hashtag, PostHashtag } = models;

class HashtagService {
  /**
   * Hashtag phổ biến (theo post_count)
   */
  static async getTrending(limit = 10) {
    const hashtags = await Hashtag.findAll({
      where: { post_count: { [Op.gt]: 0 } },
      attributes: ['hashtag_id', 'name', 'post_count'],
      order: [['post_count', 'DESC'], ['name', 'ASC']],
      limit,
    });
    return hashtags.map((h) => ({ hashtag_id: h.hashtag_id, name: h.name, post_count: h.post_count }));
  }

  /**
   * Danh sách bài viết theo hashtag (có visibility + block check)
   */
  static async getPostsByHashtag(hashtagName, viewerId, { page, limit, offset }) {
    const name = normalizeHashtagName(hashtagName);
    if (!name) {
      throw ApiError.badRequest('Tên hashtag không hợp lệ');
    }

    const hashtag = await Hashtag.findOne({ where: { name } });
    if (!hashtag) {
      throw ApiError.notFound('Không tìm thấy hashtag');
    }

    const links = await PostHashtag.findAll({
      where: { hashtag_id: hashtag.hashtag_id },
      attributes: ['post_id'],
      raw: true,
    });
    const linkedIds = links.map((l) => l.post_id);

    const hashtagInfo = { hashtag_id: hashtag.hashtag_id, name: hashtag.name, post_count: hashtag.post_count };
    if (!linkedIds.length) {
      return { data: { hashtag: hashtagInfo, posts: [] }, meta: getPaginationMeta(page, limit, 0) };
    }

    const context = await getViewerContext(viewerId);
    const { rows, count } = await Post.findAndCountAll({
      where: {
        [Op.and]: [
          { post_id: { [Op.in]: linkedIds } },
          buildVisiblePostWhere(viewerId, context),
        ],
      },
      attributes: ['post_id'],
      order: [['createdAt', 'DESC'], ['post_id', 'DESC']],
      limit,
      offset,
    });

    const posts = await fetchPostsByIds(rows.map((r) => r.post_id), viewerId);
    return {
      data: { hashtag: hashtagInfo, posts },
      meta: getPaginationMeta(page, limit, count),
    };
  }
}

module.exports = HashtagService;
