const { Op } = require('sequelize');
const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { getPaginationMeta } = require('../../../utils/pagination');
const { saveFile, deleteFile } = require('../../../utils/fileStorage');
const {
  USER_BASIC_ATTRIBUTES,
  getFriendIds,
  areFriends,
  isBlockedEither,
  formatUser,
} = require('../../friend/helpers/friend.helper');

const { User, Story, StoryViewer } = models;

const STORY_DURATION_MS = 24 * 60 * 60 * 1000; // 24h

const formatStory = (story, extra = {}) => ({
  story_id: story.story_id,
  user_id: story.user_id,
  media_url: story.media_url,
  media_type: story.media_type,
  caption: story.caption,
  expires_at: story.expires_at,
  created_at: story.createdAt,
  ...extra,
});

/**
 * Lấy story còn hạn + kiểm tra quyền xem (chủ story hoặc bạn bè, không bị chặn)
 */
const getViewableStory = async (storyId, viewerId) => {
  const story = await Story.findOne({
    where: { story_id: storyId, expires_at: { [Op.gt]: new Date() } },
  });
  if (!story) {
    throw ApiError.notFound('Story không tồn tại hoặc đã hết hạn');
  }
  if (story.user_id !== viewerId) {
    const allowed = !(await isBlockedEither(story.user_id, viewerId))
      && (await areFriends(story.user_id, viewerId));
    if (!allowed) {
      throw ApiError.notFound('Story không tồn tại hoặc đã hết hạn');
    }
  }
  return story;
};

class StoryService {
  /**
   * Tạo story (hết hạn sau 24h)
   */
  static async createStory(userId, file, caption) {
    if (!file) {
      throw ApiError.badRequest('Vui lòng chọn hình ảnh hoặc video cho story');
    }

    const saved = await saveFile(file, 'stories');
    try {
      const story = await Story.create({
        user_id: userId,
        media_url: saved.url,
        media_type: saved.type,
        caption: caption && caption.trim() ? caption.trim() : null,
        expires_at: new Date(Date.now() + STORY_DURATION_MS),
      });
      return formatStory(story, { views_count: 0 });
    } catch (error) {
      await deleteFile(saved.url);
      throw error;
    }
  }

  /**
   * Story feed: story còn hạn của mình + bạn bè, group theo user.
   * Sắp xếp: story của mình đầu tiên, sau đó user còn story chưa xem, rồi mới nhất trước.
   */
  static async getStoryFeed(userId) {
    const friendIds = await getFriendIds(userId);
    const userIds = [userId, ...friendIds];

    const stories = await Story.findAll({
      where: {
        user_id: { [Op.in]: userIds },
        expires_at: { [Op.gt]: new Date() },
      },
      include: [{ model: User, as: 'user', attributes: USER_BASIC_ATTRIBUTES }],
      order: [['createdAt', 'ASC']],
    });
    if (!stories.length) return [];

    const viewed = await StoryViewer.findAll({
      where: { viewer_id: userId, story_id: { [Op.in]: stories.map((s) => s.story_id) } },
      attributes: ['story_id'],
      raw: true,
    });
    const viewedSet = new Set(viewed.map((v) => v.story_id));

    const groups = new Map();
    for (const story of stories) {
      if (!groups.has(story.user_id)) {
        groups.set(story.user_id, { user: formatUser(story.user), stories: [] });
      }
      groups.get(story.user_id).stories.push(formatStory(story, {
        is_viewed: story.user_id === userId || viewedSet.has(story.story_id),
      }));
    }

    const result = [...groups.values()].map((g) => ({
      ...g,
      is_mine: g.user.user_id === userId,
      has_unviewed: g.stories.some((s) => !s.is_viewed),
      latest_at: g.stories[g.stories.length - 1].created_at,
    }));

    result.sort((a, b) => {
      if (a.is_mine !== b.is_mine) return a.is_mine ? -1 : 1;
      if (a.has_unviewed !== b.has_unviewed) return a.has_unviewed ? -1 : 1;
      return new Date(b.latest_at) - new Date(a.latest_at);
    });

    return result;
  }

  /**
   * Danh sách story còn hạn của 1 user
   */
  static async getUserStories(viewerId, targetUserId) {
    if (viewerId !== targetUserId) {
      const allowed = !(await isBlockedEither(viewerId, targetUserId))
        && (await areFriends(viewerId, targetUserId));
      if (!allowed) return [];
    }

    const stories = await Story.findAll({
      where: { user_id: targetUserId, expires_at: { [Op.gt]: new Date() } },
      order: [['createdAt', 'ASC']],
    });

    const viewed = stories.length ? await StoryViewer.findAll({
      where: { viewer_id: viewerId, story_id: { [Op.in]: stories.map((s) => s.story_id) } },
      attributes: ['story_id'],
      raw: true,
    }) : [];
    const viewedSet = new Set(viewed.map((v) => v.story_id));

    return stories.map((s) => formatStory(s, {
      is_viewed: s.user_id === viewerId || viewedSet.has(s.story_id),
    }));
  }

  /**
   * Đánh dấu đã xem story (idempotent, không ghi nhận chủ story)
   */
  static async markViewed(storyId, userId) {
    const story = await getViewableStory(storyId, userId);

    if (story.user_id !== userId) {
      await StoryViewer.findOrCreate({
        where: { story_id: storyId, viewer_id: userId },
        defaults: { story_id: storyId, viewer_id: userId, viewed_at: new Date() },
      });
    }

    return { story_id: storyId, is_viewed: true };
  }

  /**
   * Danh sách người xem story (chỉ chủ story)
   */
  static async getViewers(storyId, userId, { page, limit, offset }) {
    const story = await Story.findByPk(storyId);
    if (!story) {
      throw ApiError.notFound('Story không tồn tại');
    }
    if (story.user_id !== userId) {
      throw ApiError.forbidden('Chỉ chủ story mới xem được danh sách người xem');
    }

    const { rows, count } = await StoryViewer.findAndCountAll({
      where: { story_id: storyId },
      include: [{ model: User, as: 'viewer', attributes: USER_BASIC_ATTRIBUTES }],
      order: [['viewed_at', 'DESC']],
      limit,
      offset,
    });

    return {
      items: rows.map((v) => ({
        view_id: v.view_id,
        viewer: formatUser(v.viewer),
        viewed_at: v.viewed_at,
      })),
      meta: getPaginationMeta(page, limit, count),
    };
  }

  /**
   * Xóa story (hard delete, story_viewers bị cascade ở DB)
   */
  static async deleteStory(storyId, userId) {
    const story = await Story.findByPk(storyId);
    if (!story) {
      throw ApiError.notFound('Story không tồn tại');
    }
    if (story.user_id !== userId) {
      throw ApiError.forbidden('Bạn không có quyền xóa story này');
    }

    const mediaUrl = story.media_url;
    await StoryViewer.destroy({ where: { story_id: storyId } });
    await story.destroy();
    await deleteFile(mediaUrl);

    return { story_id: storyId };
  }
}

module.exports = StoryService;
