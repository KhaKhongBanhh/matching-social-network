const { sequelize, models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { getPaginationMeta } = require('../../../utils/pagination');
const NotificationService = require('../../notification/services/notification.service');
const { USER_BASIC_ATTRIBUTES, formatUser, getBlockedUserIds } = require('../../friend/helpers/friend.helper');
const {
  getAccessiblePost,
  lockVisiblePost,
  canViewPost,
  enrichComments,
} = require('../helpers/content.helper');

const { Op, Transaction } = require('sequelize');
const { User, Account, Post, Comment, CommentLike } = models;

const COMMENT_INCLUDES = () => [
  { model: User, as: 'user', attributes: USER_BASIC_ATTRIBUTES },
];

/**
 * Lấy comment (chưa bị xóa) + bài viết chứa nó, kiểm tra quyền xem bài viết
 */
const unavailableComment = () => ApiError.notFound('Bình luận không tồn tại hoặc bạn không có quyền xem');

const getAccessibleComment = async (commentId, viewerId, { transaction, blockedIds, requireVisibleParent = false } = {}) => {
  const comment = await Comment.findOne({
    where: { comment_id: commentId, is_deleted: false },
    include: [{ model: Post, as: 'post' }, ...COMMENT_INCLUDES()],
    transaction,
  });
  if (!comment || !(await canViewPost(comment.post, viewerId, { transaction }))) throw unavailableComment();
  const hiddenAuthors = blockedIds ?? await getBlockedUserIds(viewerId, { transaction });
  if (hiddenAuthors.includes(comment.user_id)) throw unavailableComment();
  if (comment.parent_comment_id) {
    const parent = await Comment.findOne({
      where: { comment_id: comment.parent_comment_id, post_id: comment.post_id, is_deleted: false },
      attributes: ['user_id'],
      transaction,
    });
    if (!parent || (requireVisibleParent && hiddenAuthors.includes(parent.user_id))) throw unavailableComment();
  }
  return comment;
};

// A post row is the common lock for comment writes. Creating a reply must
// serialize with deleting its root; otherwise a reply can survive the deletion.
// No external notification work is performed while holding the lock.
const withPostWriteLock = (postId, viewerId, work, deleting = false) => sequelize.transaction(async transaction => {
  const post = await lockVisiblePost(postId, transaction, deleting);
  if (!post || !(await canViewPost(post, viewerId, { transaction }))) {
    throw ApiError.notFound('Bài viết không tồn tại hoặc bạn không có quyền xem');
  }
  return work(post, transaction);
});

const withCommentWriteLock = async (commentId, viewerId, work, deleting = false) => {
  const source = deleting ? Comment.unscoped() : Comment;
  const identity = await source.findByPk(commentId, { attributes: ['post_id'] });
  if (!identity) throw ApiError.notFound('Bình luận không tồn tại');
  return withPostWriteLock(identity.post_id, viewerId, async (post, transaction) => {
    const comment = await source.findOne({ where: { comment_id: commentId, post_id: post.post_id, is_deleted: false }, transaction });
    if (!comment) throw ApiError.notFound('Bình luận không tồn tại');
    if (!(deleting && post.user_id === viewerId)
      && (await getBlockedUserIds(viewerId, { transaction })).includes(comment.user_id)) {
      throw ApiError.notFound('Bình luận không tồn tại');
    }
    if (comment.parent_comment_id && !(await source.findOne({ where: {
      comment_id: comment.parent_comment_id, post_id: post.post_id, is_deleted: false,
    }, transaction }))) throw ApiError.notFound('Bình luận không tồn tại');
    return work(comment, post, transaction);
  }, deleting);
};

/**
 * Điều kiện ẩn bình luận của những người có quan hệ chặn với viewer
 */
const blockedFilter = async (viewerId) => {
  const blockedIds = await getBlockedUserIds(viewerId);
  return blockedIds.length ? { user_id: { [Op.notIn]: blockedIds } } : {};
};

class CommentService {
  static async getCommentById(commentId, viewerId) {
    const comment = await getAccessibleComment(commentId, viewerId);
    const [result] = await enrichComments([comment], viewerId);
    return result;
  }

  static async getLikes(commentId, viewerId, { page, limit, offset }) {
    // Access checks, people, and the visible total must describe one read snapshot.
    return sequelize.transaction({ isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ }, async transaction => {
      const blockedIds = await getBlockedUserIds(viewerId, { transaction });
      await getAccessibleComment(commentId, viewerId, { transaction, blockedIds, requireVisibleParent: true });
      const { rows, count } = await CommentLike.findAndCountAll({
        where: { comment_id: commentId, ...(blockedIds.length ? { user_id: { [Op.notIn]: blockedIds } } : {}) },
        attributes: ['like_id', 'createdAt'],
        include: [{
          model: User, as: 'user', required: true, attributes: USER_BASIC_ATTRIBUTES,
          include: [{ model: Account, as: 'account', required: true, attributes: [], where: { is_active: true } }],
        }],
        order: [['createdAt', 'DESC'], ['like_id', 'DESC']],
        limit,
        offset,
        transaction,
      });
      return {
        data: {
          reactions_count: { total: count, LIKE: count },
          reactions: rows.map(row => ({
            reaction_id: row.like_id,
            type: 'LIKE',
            user: formatUser(row.user),
            created_at: row.createdAt,
          })),
        },
        meta: getPaginationMeta(page, limit, count),
      };
    });
  }

  /**
   * Tạo comment (hỗ trợ reply qua parent_comment_id)
   */
  static async createComment(postId, userId, { content, parent_comment_id: parentId }) {
    const { post, parent, comment } = await withPostWriteLock(postId, userId, async (post, transaction) => {
      let parent = null;
      if (parentId) {
        parent = await Comment.findOne({ where: { comment_id: parentId, post_id: postId, is_deleted: false }, transaction });
        if (parent?.parent_comment_id) {
          parent = await Comment.findOne({ where: { comment_id: parent.parent_comment_id, post_id: postId, is_deleted: false }, transaction });
        }
        if (!parent) throw ApiError.badRequest('Bình luận cha không tồn tại hoặc không thuộc bài viết này');
      }
      const comment = await Comment.create({ post_id: postId, user_id: userId,
        parent_comment_id: parent ? parent.comment_id : null, content: content.trim() }, { transaction });
      return { post, parent, comment };
    });

    // Thông báo
    const notifyData = { post_id: postId, comment_id: comment.comment_id };
    if (parent) {
      NotificationService.notify({
        recipientId: parent.user_id,
        senderId: userId,
        type: 'POST_COMMENT',
        title: '{sender} đã trả lời bình luận của bạn',
        body: comment.content.slice(0, 200),
        data: { ...notifyData, parent_comment_id: parent.comment_id },
      });
    }
    if (!parent || parent.user_id !== post.user_id) {
      NotificationService.notify({
        recipientId: post.user_id,
        senderId: userId,
        type: 'POST_COMMENT',
        title: '{sender} đã bình luận về bài viết của bạn',
        body: comment.content.slice(0, 200),
        data: notifyData,
      });
    }

    const created = await Comment.findByPk(comment.comment_id, { include: COMMENT_INCLUDES() });
    const [result] = await enrichComments([created], userId);
    return result;
  }

  /**
   * Danh sách comment gốc của bài viết (không load replies, chỉ trả replies_count)
   */
  static async getPostComments(postId, viewerId, { page, limit, offset }) {
    await getAccessiblePost(postId, viewerId);

    const { rows, count } = await Comment.findAndCountAll({
      where: {
        post_id: postId,
        parent_comment_id: null,
        is_deleted: false,
        ...(await blockedFilter(viewerId)),
      },
      include: COMMENT_INCLUDES(),
      order: [['createdAt', 'DESC'], ['comment_id', 'DESC']],
      limit,
      offset,
    });

    return {
      items: await enrichComments(rows, viewerId),
      meta: getPaginationMeta(page, limit, count),
    };
  }

  /**
   * Danh sách replies của 1 comment (cũ nhất trước - giống thứ tự hội thoại)
   */
  static async getReplies(commentId, viewerId, { page, limit, offset }) {
    await getAccessibleComment(commentId, viewerId);

    const { rows, count } = await Comment.findAndCountAll({
      where: {
        parent_comment_id: commentId,
        is_deleted: false,
        ...(await blockedFilter(viewerId)),
      },
      include: COMMENT_INCLUDES(),
      order: [['createdAt', 'ASC'], ['comment_id', 'ASC']],
      limit,
      offset,
    });

    return {
      items: await enrichComments(rows, viewerId),
      meta: getPaginationMeta(page, limit, count),
    };
  }

  /**
   * Sửa comment (chỉ chủ comment)
   */
  static async updateComment(commentId, userId, content) {
    await withCommentWriteLock(commentId, userId, async (comment, post, transaction) => {
      if (comment.user_id !== userId) throw ApiError.forbidden('Bạn không có quyền sửa bình luận này');
      await comment.update({ content: content.trim() }, { transaction });
    });

    const updated = await Comment.findByPk(commentId, { include: COMMENT_INCLUDES() });
    const [result] = await enrichComments([updated], userId);
    return result;
  }

  /**
   * Xóa comment (soft delete) - chủ comment hoặc chủ bài viết
   */
  static async deleteComment(commentId, currentUser) {
    return withCommentWriteLock(commentId, currentUser.userId, async (comment, post, transaction) => {
      if (comment.user_id !== currentUser.userId && post.user_id !== currentUser.userId) {
        throw ApiError.forbidden('Bạn không có quyền xóa bình luận này');
      }
      const where = { post_id: post.post_id, is_deleted: false, ...(comment.parent_comment_id
        ? { comment_id: commentId }
        : { [Op.or]: [{ comment_id: commentId }, { parent_comment_id: commentId }] }) };
      const [deletedCount] = await Comment.unscoped().update({ is_deleted: true }, { where, transaction });
      return { comment_id: commentId, parent_comment_id: comment.parent_comment_id, deleted_count: deletedCount };
    }, true);
  }

  /**
   * Like / unlike comment (toggle)
   */
  static async toggleLike(commentId, userId) {
    const { comment, isLiked, likesCount } = await withCommentWriteLock(commentId, userId, async (comment, post, transaction) => {
      const existing = await CommentLike.findOne({ where: { comment_id: commentId, user_id: userId }, transaction });
      if (existing) await existing.destroy({ transaction });
      else await CommentLike.create({ comment_id: commentId, user_id: userId }, { transaction });
      return { comment, isLiked: !existing, likesCount: await CommentLike.count({ where: { comment_id: commentId }, transaction }) };
    });
    if (isLiked) {
      NotificationService.notify({
        recipientId: comment.user_id,
        senderId: userId,
        type: 'COMMENT_LIKE',
        title: '{sender} đã thích bình luận của bạn',
        data: { post_id: comment.post_id, comment_id: commentId },
      });
    }

    return { comment_id: commentId, is_liked: isLiked, likes_count: likesCount };
  }
}

module.exports = CommentService;
