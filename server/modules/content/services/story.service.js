const { Op } = require('sequelize');
const { sequelize, models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { getPaginationMeta } = require('../../../utils/pagination');
const { saveStoryMedia, readStoryMedia, removeStoryMedia, resolveStoryMedia, storyMediaUrl } = require('../helpers/storyMedia');
const { purgeStoryById } = require('./storyCleanup.service');
const ConversationService = require('../../conversation/services/conversation.service');
const TextMessageService = require('../../conversation/services/textMessage.service');
const { validateText } = require('../../conversation/helpers/textMessage.helper');
const { prepareMusic, musicColumns } = require('./music.service');
const { formatMusic } = require('../helpers/music');
const {
  USER_BASIC_ATTRIBUTES,
  getFriendIds,
  getBlockedUserIds,
  areFriends,
  isBlockedEither,
  formatUser,
} = require('../../friend/helpers/friend.helper');

const { User, Story, StoryViewer } = models;

const STORY_DURATION_MS = 24 * 60 * 60 * 1000; // 24h
const REACTION_EMOJI = new Map([
  ['LIKE', '👍'], ['LOVE', '❤️'], ['HAHA', '😆'], ['WOW', '😮'], ['SAD', '😢'], ['ANGRY', '😠'],
]);
const storyTime = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' });

const formatStory = (story, extra = {}) => ({
  music: formatMusic(story),
  story_id: story.story_id,
  user_id: story.user_id,
  media_url: storyMediaUrl(story.story_id),
  media_type: story.media_type,
  caption: story.caption,
  expires_at: story.expires_at,
  created_at: story.createdAt,
  ...extra,
});

/**
 * Lấy story còn hạn + kiểm tra quyền xem (chủ story hoặc bạn bè, không bị chặn)
 */
const getViewableStory = async (storyId, viewerId, options = {}) => {
  const story = await Story.findOne({
    where: { story_id: storyId, expires_at: { [Op.gt]: new Date() } },
    ...options,
  });
  if (!story) {
    throw ApiError.notFound('Story không tồn tại hoặc đã hết hạn');
  }
  if (story.user_id !== viewerId) {
    const { transaction } = options;
    const allowed = !(await isBlockedEither(story.user_id, viewerId, { transaction }))
      && (await areFriends(story.user_id, viewerId, { transaction }));
    if (!allowed) {
      throw ApiError.notFound('Story không tồn tại hoặc đã hết hạn');
    }
  }
  if (new Date(story.expires_at).getTime() <= Date.now()) {
    throw ApiError.notFound('Story không tồn tại hoặc đã hết hạn');
  }
  return story;
};

class StoryService {
  static async reply(storyId, userId, body) {
    const { content, reaction, client_message_id } = body || {};
    if (reaction !== undefined && (!REACTION_EMOJI.has(reaction) || content !== undefined)) {
      throw ApiError.badRequest('Cảm xúc không hợp lệ.');
    }
    const message = validateText({ content: reaction === undefined ? content : REACTION_EMOJI.get(reaction), client_message_id });
    if ([...message.content].length > 1000) throw ApiError.badRequest('Phản hồi tối đa 1.000 ký tự.');

    const story = await getViewableStory(storyId, userId);
    if (story.user_id === userId) throw ApiError.badRequest('Bạn chỉ có thể phản hồi tin của bạn bè.');
    const conversation = await ConversationService.createDirect(userId, story.user_id);
    const label = reaction === undefined ? 'Phản hồi tin 24 giờ' : 'Cảm xúc về tin 24 giờ';
    message.content = `${label} (${storyTime.format(story.createdAt)})\n${message.content}`;

    return TextMessageService.send(conversation.conversation_id, userId, message, {
      sourceId: story.story_id,
      beforeCreate: async transaction => {
        await getViewableStory(storyId, userId, { transaction, lock: transaction.LOCK.SHARE });
      },
    });
  }

  /**
   * Tạo story (hết hạn sau 24h)
   */
  static async createStory(userId, file, caption, music) {
    if (!file) {
      throw ApiError.badRequest('Vui lòng chọn hình ảnh hoặc video cho story');
    }

    const selectedMusic = await prepareMusic(music);
    const musicTrack = selectedMusic ? await models.MusicTrack.findByPk(selectedMusic.track_id) : null;
    const saved = await saveStoryMedia(file);
    try {
      const story = await Story.create({
        user_id: userId,
        media_url: saved.reference,
        media_type: saved.type,
        caption: caption && caption.trim() ? caption.trim() : null,
        expires_at: new Date(Date.now() + STORY_DURATION_MS),
        ...musicColumns(selectedMusic),
      });
      story.musicTrack = musicTrack;
      return formatStory(story, { views_count: 0 });
    } catch (error) {
      await removeStoryMedia(resolveStoryMedia(saved.reference))
        .catch(() => console.error('Story media could not be removed after a failed upload.'));
      throw error;
    }
  }

  /**
   * Story feed: story còn hạn của mình + bạn bè, group theo user.
   * Sắp xếp: story của mình đầu tiên, sau đó user còn story chưa xem, rồi mới nhất trước.
   */
  static async getStoryFeed(userId) {
    const [friendIds, blockedIds] = await Promise.all([getFriendIds(userId), getBlockedUserIds(userId)]);
    const blocked = new Set(blockedIds);
    const userIds = [userId, ...friendIds.filter(id => !blocked.has(id))];

    const rows = await Story.findAll({
      where: {
        user_id: { [Op.in]: userIds },
        expires_at: { [Op.gt]: new Date() },
      },
      include: [{ model: User, as: 'user', attributes: USER_BASIC_ATTRIBUTES }, { model: models.MusicTrack, as: 'musicTrack' }],
      order: [['createdAt', 'ASC']],
    });
    const stories = rows.filter(story => story.user && resolveStoryMedia(story.media_url));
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

    const rows = await Story.findAll({
      where: { user_id: targetUserId, expires_at: { [Op.gt]: new Date() } },
      include: [{ model: models.MusicTrack, as: 'musicTrack' }],
      order: [['createdAt', 'ASC']],
    });
    const stories = rows.filter(story => resolveStoryMedia(story.media_url));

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
    await sequelize.transaction(async transaction => {
      const story = await getViewableStory(storyId, userId, { transaction, lock: transaction.LOCK.SHARE });
      if (story.user_id !== userId) {
        await StoryViewer.findOrCreate({
          where: { story_id: storyId, viewer_id: userId },
          defaults: { story_id: storyId, viewer_id: userId, viewed_at: new Date() },
          transaction,
        });
      }
    });

    return { story_id: storyId, is_viewed: true };
  }

  /**
   * Danh sách người xem story (chỉ chủ story)
   */
  static async getViewers(storyId, userId, { page, limit, offset }) {
    const story = await Story.findOne({
      where: { story_id: storyId, expires_at: { [Op.gt]: new Date() } },
    });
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

  static async getStoryMedia(storyId, userId) {
    const story = await getViewableStory(storyId, userId);
    const file = await readStoryMedia(story.media_url, story.media_type);
    if (new Date(story.expires_at).getTime() <= Date.now()) {
      throw ApiError.notFound('Story không tồn tại hoặc đã hết hạn');
    }
    return file;
  }

  /**
   * Xóa story (hard delete, story_viewers bị cascade ở DB)
   */
  static async deleteStory(storyId, userId) {
    // Hide the story before removing storage so a storage failure cannot retain access.
    await sequelize.transaction(async transaction => {
      const story = await Story.findByPk(storyId, { transaction, lock: transaction.LOCK.UPDATE });
      if (!story) throw ApiError.notFound('Story không tồn tại');
      if (story.user_id !== userId) throw ApiError.forbidden('Bạn không có quyền xóa story này');

      await story.update({ expires_at: new Date(), cleanup_retry_at: null }, { transaction });
    });
    await purgeStoryById(storyId).catch(() => console.error('Deleted story cleanup will be retried.'));

    return { story_id: storyId };
  }
}

module.exports = StoryService;
