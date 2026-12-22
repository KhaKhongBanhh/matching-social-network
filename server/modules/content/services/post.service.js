const { Op } = require('sequelize');
const { sequelize, models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { getPaginationMeta } = require('../../../utils/pagination');
const { saveFiles, deleteFiles } = require('../../../utils/fileStorage');
const NotificationService = require('../../notification/services/notification.service');
const { publishPostReactionChange } = require('../helpers/postReactionEvents');
const {
  lockSocialActor, syncPublicPost, capturePublicSave, withdrawPostEvidence, withdrawSaveEvidence,
} = require('../../ai_data/services/matchingSocialEvidence.service');
const { socialTopics } = require('../../ai_data/services/matchingSocialTopics');
const { prepareMusic, musicColumns } = require('./music.service');
const {
  USER_BASIC_ATTRIBUTES,
  areFriends,
  isBlockedEither,
  formatUser,
} = require('../../friend/helpers/friend.helper');
const {
  REACTION_TYPES,
  MAX_POST_MEDIA,
  extractHashtags,
  getViewerContext,
  buildVisiblePostWhere,
  canViewPost,
  getAccessiblePost,
  lockVisiblePost,
  POST_INCLUDES,
  enrichPosts,
  fetchPostsByIds,
  getReactionSummary,
  parseIdList,
} = require('../helpers/content.helper');

const {
  User, Post, PostMedia, PostReaction, Hashtag, PostHashtag, SavedPost, PostShare,
} = models;

// Lock the parent even when no reaction exists yet. This serializes toggles,
// explicit removal and post edit/delete across tabs and API processes.
const withReactionWriteLock = (postId, userId, work) => sequelize.transaction(async transaction => {
  const post = await lockVisiblePost(postId, transaction);
  if (!post || !(await canViewPost(post, userId, { transaction }))) {
    throw ApiError.notFound('Bài viết không tồn tại hoặc bạn không có quyền xem');
  }
  return work(post, transaction);
});

// ==========================================================
// HASHTAG SYNC (dùng nội bộ trong transaction)
// ==========================================================

/**
 * Gắn danh sách hashtag cho bài viết + tăng post_count
 */
const attachHashtags = async (postId, names, transaction) => {
  for (const name of names) {
    const [hashtag] = await Hashtag.findOrCreate({
      where: { name },
      defaults: { name, post_count: 0 },
      transaction,
    });
    await PostHashtag.findOrCreate({
      where: { post_id: postId, hashtag_id: hashtag.hashtag_id },
      transaction,
    });
    await hashtag.increment('post_count', { transaction });
  }
};

/**
 * Gỡ hashtag khỏi bài viết + giảm post_count
 */
const detachHashtags = async (postId, hashtagIds, transaction) => {
  if (!hashtagIds.length) return;
  await PostHashtag.destroy({
    where: { post_id: postId, hashtag_id: { [Op.in]: hashtagIds } },
    transaction,
  });
  await decrementHashtagCounts(hashtagIds, transaction);
};

/**
 * Giảm post_count (không cho âm)
 */
const decrementHashtagCounts = async (hashtagIds, transaction) => {
  if (!hashtagIds.length) return;
  await Hashtag.decrement('post_count', {
    by: 1,
    where: { hashtag_id: { [Op.in]: hashtagIds }, post_count: { [Op.gt]: 0 } },
    transaction,
  });
};

/**
 * Lấy danh sách hashtag hiện tại của bài viết
 * @returns {Promise<{hashtag_id: string, name: string}[]>}
 */
const getPostHashtags = async (postId, transaction) => {
  const links = await PostHashtag.findAll({
    where: { post_id: postId },
    attributes: ['hashtag_id'],
    raw: true,
    transaction,
  });
  if (!links.length) return [];
  return Hashtag.findAll({
    where: { hashtag_id: { [Op.in]: links.map((l) => l.hashtag_id) } },
    attributes: ['hashtag_id', 'name'],
    raw: true,
    transaction,
  });
};

class PostService {
  // ==========================================================
  // CRUD BÀI VIẾT
  // ==========================================================

  /**
   * Tạo bài viết (kèm media + hashtag)
   * @param {string} userId
   * @param {object} data - { content, visibility }
   * @param {object[]} files - req.files từ multer
   */
  static async createPost(userId, { content, visibility, music }, files = []) {
    const text = typeof content === 'string' && content.trim() ? content.trim() : null;

    if (!text && files.length === 0) {
      throw ApiError.badRequest('Bài viết phải có nội dung hoặc ít nhất 1 hình ảnh/video');
    }
    if (files.length > MAX_POST_MEDIA) {
      throw ApiError.badRequest(`Tối đa ${MAX_POST_MEDIA} hình ảnh/video cho mỗi bài viết`);
    }

    // Lưu file trước, nếu transaction lỗi sẽ xóa file
    const selectedMusic = await prepareMusic(music);
    const savedFiles = await saveFiles(files, 'posts');
    const names = extractHashtags(text);
    const selectedVisibility = visibility || 'PUBLIC';

    let postId;
    try {
      postId = await sequelize.transaction(async (transaction) => {
        const capture = selectedVisibility === 'PUBLIC' && socialTopics(names).length > 0;
        if (capture) await lockSocialActor(userId, transaction);
        const post = await Post.create({
          user_id: userId,
          content: text,
          visibility: selectedVisibility,
          ...musicColumns(selectedMusic),
        }, { transaction });

        if (savedFiles.length) {
          await PostMedia.bulkCreate(savedFiles.map((file, index) => ({
            post_id: post.post_id,
            url: file.url,
            type: file.type,
            order_index: index,
          })), { transaction });
        }

        if (names.length) await attachHashtags(post.post_id, names, transaction);
        if (capture) await syncPublicPost(post, null, [], names, transaction);

        return post.post_id;
      });
    } catch (error) {
      await deleteFiles(savedFiles.map((f) => f.url));
      throw error;
    }

    return PostService.getPostById(postId, userId);
  }

  /**
   * Sửa bài viết
   * @param {object} data - { content, visibility, remove_media_ids }
   */
  static async updatePost(postId, userId, data, files = []) {
    // Fast permission check before writing uploads. All mutable state is read
    // again under the post lock below, shared with comment writes/deletion.
    const post = await Post.findOne({
      where: { post_id: postId, is_deleted: false },
    });
    if (!post) {
      throw ApiError.notFound('Bài viết không tồn tại');
    }
    if (post.user_id !== userId) {
      throw ApiError.forbidden('Bạn không có quyền sửa bài viết này');
    }

    const requestedRemoveIds = parseIdList(data.remove_media_ids);
    const selectedMusic = await prepareMusic(data.music);
    const savedFiles = await saveFiles(files, 'posts');
    let mediaToRemove;
    try {
      mediaToRemove = await sequelize.transaction(async (transaction) => {
        const updateSocialSource = data.content !== undefined || data.visibility !== undefined;
        if (updateSocialSource) await lockSocialActor(userId, transaction);
        const post = await lockVisiblePost(postId, transaction);
        if (!post) throw ApiError.notFound('Bài viết không tồn tại');
        if (post.user_id !== userId) throw ApiError.forbidden('Bạn không có quyền sửa bài viết này');
        const media = await PostMedia.findAll({ where: { post_id: postId }, transaction });
        const mediaToRemove = media.filter(m => requestedRemoveIds.includes(m.media_id));
        const remainingMedia = media.filter(m => !requestedRemoveIds.includes(m.media_id));
        if (remainingMedia.length + savedFiles.length > MAX_POST_MEDIA) {
          throw ApiError.badRequest(`Tối đa ${MAX_POST_MEDIA} hình ảnh/video cho mỗi bài viết`);
        }
        const contentChanged = data.content !== undefined;
        const previousVisibility = post.visibility;
        const newContent = contentChanged
          ? (typeof data.content === 'string' && data.content.trim() ? data.content.trim() : null) : post.content;
        if (!newContent && remainingMedia.length + savedFiles.length === 0) {
          throw ApiError.badRequest('Bài viết phải có nội dung hoặc ít nhất 1 hình ảnh/video');
        }
        // 1. Cập nhật content, visibility
        const updateData = {};
        if (selectedMusic !== undefined) Object.assign(updateData, musicColumns(selectedMusic));
        if (contentChanged) updateData.content = newContent;
        if (data.visibility) updateData.visibility = data.visibility;
        // Luôn cập nhật updated_at khi có chỉnh sửa
        post.changed('updatedAt', true);
        await post.update(updateData, { transaction });

        // 2. Xóa media theo remove_media_ids
        if (mediaToRemove.length) {
          await PostMedia.destroy({
            where: { post_id: postId, media_id: { [Op.in]: mediaToRemove.map((m) => m.media_id) } },
            transaction,
          });
        }

        // 3. Thêm media mới (order_index nối tiếp media còn lại)
        if (savedFiles.length) {
          const maxOrder = remainingMedia.reduce((max, m) => Math.max(max, m.order_index), -1);
          await PostMedia.bulkCreate(savedFiles.map((file, index) => ({
            post_id: postId,
            url: file.url,
            type: file.type,
            order_index: maxOrder + 1 + index,
          })), { transaction });
        }

        // 4. Đồng bộ hashtag nếu content thay đổi
        if (updateSocialSource) {
          const current = await getPostHashtags(postId, transaction);
          const currentNames = new Set(current.map((h) => h.name));
          const nextNames = contentChanged ? new Set(extractHashtags(newContent)) : currentNames;
          if (contentChanged) {
            const toRemove = current.filter((h) => !nextNames.has(h.name)).map((h) => h.hashtag_id);
            const toAdd = [...nextNames].filter((name) => !currentNames.has(name));
            await detachHashtags(postId, toRemove, transaction);
            await attachHashtags(postId, toAdd, transaction);
          }
          await syncPublicPost(post, previousVisibility, [...currentNames], [...nextNames], transaction);
        }
        return mediaToRemove;
      });
    } catch (error) {
      await deleteFiles(savedFiles.map((f) => f.url));
      throw error;
    }

    if (data.visibility !== undefined) void publishPostReactionChange(postId, 'access');
    // Xóa file vật lý của media đã gỡ (sau khi commit thành công)
    await deleteFiles(mediaToRemove.map((m) => m.url));

    return PostService.getPostById(postId, userId);
  }

  /**
   * Xóa bài viết của chính tác giả, kể cả khi đang bị ẩn.
   * Không xóa reactions, comments, media (giữ lại data)
   */
  static async deletePost(postId, currentUser) {
    await sequelize.transaction(async (transaction) => {
      const post = await Post.unscoped().findOne({ where: { post_id: postId, is_deleted: false },
        transaction, lock: transaction.LOCK.UPDATE });
      if (!post) throw ApiError.notFound('Bài viết không tồn tại');
      if (post.user_id !== currentUser.userId) {
        throw ApiError.forbidden('Bạn không có quyền xóa bài viết này');
      }
      const visible = await Post.findByPk(postId, { attributes: ['post_id'], transaction });
      await post.update({ is_deleted: true }, { transaction });
      if (!visible) return; // Already withdrawn and deducted by the moderation action.
      if (post.visibility === 'PUBLIC') await withdrawPostEvidence(postId, transaction);

      // Giảm post_count cho các hashtag liên quan
      const links = await PostHashtag.findAll({
        where: { post_id: postId },
        attributes: ['hashtag_id'],
        raw: true,
        transaction,
      });
      await decrementHashtagCounts(links.map((l) => l.hashtag_id), transaction);
    });

    void publishPostReactionChange(postId, 'access');
    return { post_id: postId };
  }

  /**
   * Xem chi tiết bài viết
   */
  static async getPostById(postId, viewerId) {
    const post = await Post.findOne({
      where: { post_id: postId, is_deleted: false },
      include: POST_INCLUDES(),
    });

    if (!post || !(await canViewPost(post, viewerId))) {
      throw ApiError.notFound('Bài viết không tồn tại hoặc bạn không có quyền xem');
    }

    const [result] = await enrichPosts([post], viewerId);
    return result;
  }

  // ==========================================================
  // DANH SÁCH BÀI VIẾT
  // ==========================================================

  /**
   * News Feed - cursor-based pagination
   * @param {object} options - { cursor: post_id cuối cùng của trang trước, limit }
   */
  static async getFeed(userId, { cursor, limit }) {
    const context = await getViewerContext(userId);
    const conditions = [buildVisiblePostWhere(userId, context)];

    if (cursor) {
      const cursorPost = await Post.unscoped().findByPk(cursor, { attributes: ['post_id', 'createdAt'] });
      if (!cursorPost) {
        throw ApiError.badRequest('Cursor không hợp lệ');
      }
      // (created_at, post_id) < (cursor.created_at, cursor.post_id)
      conditions.push({
        [Op.or]: [
          { createdAt: { [Op.lt]: cursorPost.createdAt } },
          { createdAt: cursorPost.createdAt, post_id: { [Op.lt]: cursorPost.post_id } },
        ],
      });
    }

    const rows = await Post.findAll({
      where: { [Op.and]: conditions },
      attributes: ['post_id'],
      order: [['createdAt', 'DESC'], ['post_id', 'DESC']],
      limit: limit + 1, // Lấy thêm 1 để biết còn trang sau không
      raw: true,
    });

    const hasNext = rows.length > limit;
    const pageIds = rows.slice(0, limit).map((r) => r.post_id);
    const posts = await fetchPostsByIds(pageIds, userId);

    return {
      items: posts,
      meta: {
        per_page: limit,
        has_next: hasNext,
        next_cursor: hasNext ? pageIds[pageIds.length - 1] : null,
      },
    };
  }

  /**
   * Danh sách bài viết của 1 user
   * - Chính mình: thấy tất cả
   * - Bạn bè: PUBLIC + FRIENDS
   * - Người khác: PUBLIC
   */
  static async getUserPosts(viewerId, targetUserId, { page, limit, offset }) {
    const target = await User.findByPk(targetUserId, { attributes: ['user_id'] });
    if (!target) {
      throw ApiError.notFound('Không tìm thấy người dùng');
    }

    const where = { user_id: targetUserId, is_deleted: false };

    if (viewerId !== targetUserId) {
      if (await isBlockedEither(viewerId, targetUserId)) {
        throw ApiError.notFound('Không tìm thấy người dùng');
      }
      const isFriend = await areFriends(viewerId, targetUserId);
      where.visibility = isFriend ? { [Op.in]: ['PUBLIC', 'FRIENDS'] } : 'PUBLIC';
    }

    const { rows, count } = await Post.findAndCountAll({
      where,
      attributes: ['post_id'],
      order: [['createdAt', 'DESC'], ['post_id', 'DESC']],
      limit,
      offset,
    });

    const posts = await fetchPostsByIds(rows.map((r) => r.post_id), viewerId);
    return { items: posts, meta: getPaginationMeta(page, limit, count) };
  }

  /**
   * Danh sách bài viết đã lưu (chỉ những bài còn được phép xem)
   */
  static async getSavedPosts(userId, { page, limit, offset }) {
    const context = await getViewerContext(userId);

    const { rows, count } = await SavedPost.findAndCountAll({
      where: { user_id: userId },
      attributes: ['post_id', [sequelize.fn('MAX', sequelize.col('SavedPost.created_at')), 'saved_at']],
      include: [{
        model: Post,
        as: 'post',
        attributes: [],
        required: true,
        where: buildVisiblePostWhere(userId, context),
      }],
      group: ['SavedPost.post_id'],
      order: [[sequelize.literal('"saved_at"'), 'DESC'], ['post_id', 'DESC']],
      limit,
      offset,
    });

    const posts = await fetchPostsByIds(rows.map((r) => r.post_id), userId);
    const savedAtMap = new Map(rows.map((r) => [r.post_id, r.get('saved_at')]));

    return {
      items: posts.map((p) => ({ ...p, saved_at: savedAtMap.get(p.post_id) })),
      meta: getPaginationMeta(page, limit, count.length),
    };
  }

  // ==========================================================
  // REACTION
  // ==========================================================

  /**
   * Tạo / đổi / toggle reaction
   * - Chưa có: tạo mới
   * - Đã có cùng type: xóa (toggle off)
   * - Đã có khác type: cập nhật type
   */
  static async toggleReaction(postId, userId, type) {
    const { post, result } = await withReactionWriteLock(postId, userId, async (post, transaction) => {
      const existing = await PostReaction.findOne({ where: { post_id: postId, user_id: userId }, transaction });
      let myReaction = type;
      let action;

      if (!existing) {
        await PostReaction.create({ post_id: postId, user_id: userId, type }, { transaction });
        action = 'CREATED';
      } else if (existing.type === type) {
        await existing.destroy({ transaction });
        myReaction = null;
        action = 'REMOVED';
      } else {
        await existing.update({ type }, { transaction });
        action = 'UPDATED';
      }

      return { post, result: { action, my_reaction: myReaction,
        reactions_count: await getReactionSummary(postId, { transaction }) } };
    });

    void publishPostReactionChange(postId);
    // Chỉ thông báo khi tạo mới reaction
    if (result.action === 'CREATED') {
      NotificationService.notify({
        recipientId: post.user_id,
        senderId: userId,
        type: 'POST_LIKE',
        title: '{sender} đã bày tỏ cảm xúc về bài viết của bạn',
        data: { post_id: postId, reaction_type: type },
      });
    }

    return result;
  }

  /**
   * Xóa reaction của mình
   */
  static async removeReaction(postId, userId) {
    const result = await withReactionWriteLock(postId, userId, async (post, transaction) => {
      const existing = await PostReaction.findOne({ where: { post_id: postId, user_id: userId }, transaction });
      if (!existing) {
        throw ApiError.notFound('Bạn chưa bày tỏ cảm xúc về bài viết này');
      }
      await existing.destroy({ transaction });

      return {
        my_reaction: null,
        reactions_count: await getReactionSummary(postId, { transaction }),
      };
    });
    void publishPostReactionChange(postId);
    return result;
  }

  /**
   * Danh sách người đã reaction (lọc theo type)
   */
  static async getReactions(postId, viewerId, { type, page, limit, offset }) {
    await getAccessiblePost(postId, viewerId);

    const where = { post_id: postId };
    if (type) {
      if (!REACTION_TYPES.includes(type)) {
        throw ApiError.badRequest('Loại reaction không hợp lệ');
      }
      where.type = type;
    }

    const { rows, count } = await PostReaction.findAndCountAll({
      where,
      include: [{ model: User, as: 'user', attributes: USER_BASIC_ATTRIBUTES }],
      order: [['createdAt', 'DESC'], ['reaction_id', 'DESC']],
      limit,
      offset,
    });

    return {
      data: {
        reactions_count: await getReactionSummary(postId),
        reactions: rows.map((r) => ({
          reaction_id: r.reaction_id,
          type: r.type,
          user: formatUser(r.user),
          created_at: r.createdAt,
        })),
      },
      meta: getPaginationMeta(page, limit, count),
    };
  }

  // ==========================================================
  // LƯU & CHIA SẺ
  // ==========================================================

  /**
   * Lưu / bỏ lưu bài viết (toggle)
   */
  static async toggleSave(postId, userId) {
    return PostService.setSaved(postId, userId, null);
  }

  static async setSaved(postId, userId, desired) {
    // Serialize all supported save writers, including absent rows and legacy toggle.
    // Explicit removal needs no read permission and can clean up a now-hidden post.
    return sequelize.transaction(async transaction => {
      const viewer = await User.findByPk(userId, { transaction, lock: transaction.LOCK.UPDATE });
      if (!viewer) throw ApiError.notFound('Không tìm thấy người dùng');
      let post;
      if (desired !== false) {
        post = await lockVisiblePost(postId, transaction);
        if (!post || !(await canViewPost(post, userId, { transaction }))) {
          throw ApiError.notFound('Bài viết không tồn tại hoặc bạn không có quyền xem');
        }
      }
      const where = { post_id: postId, user_id: userId };
      const rows = await SavedPost.findAll({ where, transaction, order: [['createdAt', 'DESC'], ['save_id', 'DESC']] });
      const saved = desired === null ? rows.length === 0 : desired;
      if (!saved) {
        await SavedPost.destroy({ where, transaction });
        if (rows.length) await withdrawSaveEvidence(postId, userId, transaction);
      } else if (!rows.length) {
        const row = await SavedPost.create(where, { transaction });
        await capturePublicSave(post, userId, row.createdAt, transaction);
      }
      else if (rows.length > 1) await SavedPost.destroy({ where: { ...where, save_id: { [Op.ne]: rows[0].save_id } }, transaction });
      return { post_id: postId, is_saved: saved };
    });
  }

  /**
   * Chia sẻ bài viết
   */
  static async sharePost(postId, userId, message) {
    const post = await getAccessiblePost(postId, userId);

    if (post.visibility === 'PRIVATE') {
      throw ApiError.badRequest('Không thể chia sẻ bài viết riêng tư');
    }

    const share = await PostShare.create({
      post_id: postId,
      user_id: userId,
      message: message || null,
    });

    NotificationService.notify({
      recipientId: post.user_id,
      senderId: userId,
      type: 'POST_SHARE',
      title: '{sender} đã chia sẻ bài viết của bạn',
      body: share.message,
      data: { post_id: postId, share_id: share.share_id },
    });

    const sharesCount = await PostShare.count({ where: { post_id: postId } });

    return {
      share_id: share.share_id,
      post_id: share.post_id,
      user_id: share.user_id,
      message: share.message,
      created_at: share.createdAt,
      shares_count: sharesCount,
    };
  }
}

module.exports = PostService;
