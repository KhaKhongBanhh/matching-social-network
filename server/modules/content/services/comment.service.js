const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { getPaginationMeta } = require('../../../utils/pagination');
const NotificationService = require('../../notification/services/notification.service');
const { USER_BASIC_ATTRIBUTES, getBlockedUserIds } = require('../../friend/helpers/friend.helper');
const {
  getAccessiblePost,
  canViewPost,
  enrichComments,
} = require('../helpers/content.helper');

const { Op } = require('sequelize');
const { User, Post, Comment, CommentLike } = models;

const COMMENT_INCLUDES = () => [
  { model: User, as: 'user', attributes: USER_BASIC_ATTRIBUTES },
];

/**
 * Lấy comment (chưa bị xóa) + bài viết chứa nó, kiểm tra quyền xem bài viết
 */
const getAccessibleComment = async (commentId, viewerId) => {
  const comment = await Comment.findOne({
    where: { comment_id: commentId, is_deleted: false },
    include: [{ model: Post, as: 'post' }],
  });
  if (!comment || !(await canViewPost(comment.post, viewerId))) {
    throw ApiError.notFound('Bình luận không tồn tại hoặc bạn không có quyền xem');
  }
  return comment;
};

/**
 * Điều kiện ẩn bình luận của những người có quan hệ chặn với viewer
 */
const blockedFilter = async (viewerId) => {
  const blockedIds = await getBlockedUserIds(viewerId);
  return blockedIds.length ? { user_id: { [Op.notIn]: blockedIds } } : {};
};

class CommentService {
  /**
   * Tạo comment (hỗ trợ reply qua parent_comment_id)
   */
  static async createComment(postId, userId, { content, parent_comment_id: parentId }) {
    const post = await getAccessiblePost(postId, userId);

    let parent = null;
    if (parentId) {
      parent = await Comment.findOne({ where: { comment_id: parentId, is_deleted: false } });
      if (!parent || parent.post_id !== postId) {
        throw ApiError.badRequest('Bình luận cha không tồn tại hoặc không thuộc bài viết này');
      }
      // Giới hạn 2 cấp: reply vào 1 reply -> gắn vào comment gốc
      if (parent.parent_comment_id) {
        parent = await Comment.findByPk(parent.parent_comment_id) || parent;
      }
    }

    const comment = await Comment.create({
      post_id: postId,
      user_id: userId,
      parent_comment_id: parent ? parent.comment_id : null,
      content: content.trim(),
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
    const comment = await Comment.findOne({ where: { comment_id: commentId, is_deleted: false } });
    if (!comment) {
      throw ApiError.notFound('Bình luận không tồn tại');
    }
    if (comment.user_id !== userId) {
      throw ApiError.forbidden('Bạn không có quyền sửa bình luận này');
    }

    await comment.update({ content: content.trim() });

    const updated = await Comment.findByPk(commentId, { include: COMMENT_INCLUDES() });
    const [result] = await enrichComments([updated], userId);
    return result;
  }

  /**
   * Xóa comment (soft delete) - chủ comment, chủ bài viết hoặc ADMIN
   */
  static async deleteComment(commentId, currentUser) {
    const comment = await Comment.findOne({
      where: { comment_id: commentId, is_deleted: false },
      include: [{ model: Post, as: 'post', attributes: ['post_id', 'user_id'] }],
    });
    if (!comment) {
      throw ApiError.notFound('Bình luận không tồn tại');
    }

    const isOwner = comment.user_id === currentUser.userId;
    const isPostOwner = comment.post && comment.post.user_id === currentUser.userId;
    const isAdmin = currentUser.role === 'ADMIN';
    if (!isOwner && !isPostOwner && !isAdmin) {
      throw ApiError.forbidden('Bạn không có quyền xóa bình luận này');
    }

    await comment.update({ is_deleted: true });
    return { comment_id: commentId };
  }

  /**
   * Like / unlike comment (toggle)
   */
  static async toggleLike(commentId, userId) {
    const comment = await getAccessibleComment(commentId, userId);

    const existing = await CommentLike.findOne({ where: { comment_id: commentId, user_id: userId } });
    let isLiked;
    if (existing) {
      await existing.destroy();
      isLiked = false;
    } else {
      await CommentLike.create({ comment_id: commentId, user_id: userId });
      isLiked = true;

      NotificationService.notify({
        recipientId: comment.user_id,
        senderId: userId,
        type: 'COMMENT_LIKE',
        title: '{sender} đã thích bình luận của bạn',
        data: { post_id: comment.post_id, comment_id: commentId },
      });
    }

    const likesCount = await CommentLike.count({ where: { comment_id: commentId } });
    return { comment_id: commentId, is_liked: isLiked, likes_count: likesCount };
  }
}

module.exports = CommentService;
