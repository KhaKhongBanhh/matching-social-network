const { Op, QueryTypes } = require('sequelize');
const { models, sequelize } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const {
  USER_BASIC_ATTRIBUTES,
  areFriends,
  isBlockedEither,
  getBlockedUserIds,
} = require('../../friend/helpers/friend.helper');

const {
  Conversation, ConversationMember, Message,
  MessageAttachment, CallLog, CallParticipant, User,
} = models;

// ==========================================================
// MEMBERSHIP
// ==========================================================

/**
 * Kiểm tra user có phải member của conversation không
 * @returns {Promise<ConversationMember|null>}
 */
const getMembership = (conversationId, userId) => ConversationMember.findOne({
  where: { conversation_id: conversationId, user_id: userId },
});

/**
 * Kiểm tra membership, throw 404 nếu không phải member
 */
const requireMembership = async (conversationId, userId) => {
  const membership = await getMembership(conversationId, userId);
  if (!membership) {
    throw ApiError.notFound('Cuộc hội thoại không tồn tại hoặc bạn không phải thành viên');
  }
  return membership;
};

/**
 * Kiểm tra conversation tồn tại
 */
const getConversationOrThrow = async (conversationId) => {
  const conversation = await Conversation.findByPk(conversationId);
  if (!conversation) {
    throw ApiError.notFound('Cuộc hội thoại không tồn tại');
  }
  return conversation;
};

// ==========================================================
// MESSAGE REQUEST
// ==========================================================

/**
 * Kiểm tra conversation có phải message request không
 * Là message request khi: DIRECT + 2 user chưa bạn bè + chưa có tin nhắn từ cả 2 phía
 */
const isMessageRequest = async (conversation, userId) => {
  if (conversation.type !== 'DIRECT' || conversation.dating_match_id) return false;

  // Lấy thành viên còn lại
  const members = await ConversationMember.findAll({
    where: { conversation_id: conversation.conversation_id },
    attributes: ['user_id'],
    raw: true,
  });
  const otherUserId = members.find((m) => m.user_id !== userId)?.user_id;
  if (!otherUserId) return false;

  // Nếu đã bạn bè → không phải message request
  const friends = await areFriends(userId, otherUserId);
  if (friends) return false;

  // Kiểm tra đã có tin nhắn từ NGƯỜI NHẬN (userId) chưa
  // Nếu userId chưa gửi tin nhắn nào → vẫn là message request đối với userId
  const userSentMsg = await Message.findOne({
    where: { conversation_id: conversation.conversation_id, sender_id: userId },
    attributes: ['message_id'],
  });
  return !userSentMsg;
};

// ==========================================================
// FORMAT
// ==========================================================

/**
 * Format user cơ bản cho conversation response
 */
const formatMember = (member) => {
  if (!member || !member.user) return null;
  return {
    user_id: member.user.user_id,
    full_name: member.user.full_name,
    avatar_url: member.user.avatar_url,
    role: member.role,
  };
};

/**
 * Format message cơ bản
 */
const formatMessage = (message) => {
  if (!message) return null;
  return {
    message_id: message.message_id,
    content: message.is_deleted ? null : message.content,
    type: message.type,
    sender_id: message.sender_id,
    sender: message.sender ? {
      user_id: message.sender.user_id,
      full_name: message.sender.full_name,
      avatar_url: message.sender.avatar_url,
    } : null,
    attachments: (message.is_deleted ? [] : message.attachments || []).map((a) => ({
      attachment_id: a.attachment_id,
      url: require('./privateAttachments').attachmentUrl(message.conversation_id, a.attachment_id),
      file_name: a.file_name,
      file_size: a.file_size,
      mime_type: a.mime_type,
    })),
    is_deleted: message.is_deleted,
    edit_version: message.edit_version ?? 0,
    edited_at: message.is_deleted ? null : message.edited_at ?? null,
    moderation_status: message.moderation_status || 'SAFE',
    moderation_label: message.moderation_label || null,
    moderation_score: message.moderation_score !== null && message.moderation_score !== undefined ? Number(message.moderation_score) : null,
    moderation_warning: message.moderation_warning || null,
    created_at: message.createdAt || message.created_at,
  };
};

/**
 * Lấy tin nhắn cuối cùng của conversation
 */
const getLastMessage = async (conversationId, clearedAt = null) => {
  const message = await Message.findOne({
    where: { conversation_id: conversationId, ...(clearedAt ? { createdAt: { [Op.gt]: clearedAt } } : {}) },
    include: [{
      model: User,
      as: 'sender',
      attributes: USER_BASIC_ATTRIBUTES,
    }],
    order: [['createdAt', 'DESC'], ['message_id', 'DESC']],
  });
  if (!message) return null;
  const preview = formatMessage(message);
  if (!preview.is_deleted && preview.moderation_status === 'BLOCKED') preview.content = 'Tin nhắn đã được ẩn';
  return preview;
};

/**
 * Đếm tin nhắn chưa đọc của user trong conversation
 */
const getUnreadCount = async (userId, conversationId = null) => {
  const [{ count }] = await sequelize.query(`
    SELECT COUNT(*) AS count
    FROM conversation.conversation_members AS member
    JOIN conversation.messages AS message ON message.conversation_id = member.conversation_id
    WHERE member.user_id = $userId
      ${conversationId === null ? '' : 'AND member.conversation_id = $conversationId'}
      AND message.sender_id <> member.user_id
      AND message.is_deleted = false
      AND (member.cleared_at IS NULL OR message.created_at > member.cleared_at)
      AND NOT EXISTS (
        SELECT 1 FROM conversation.message_read_receipts AS receipt
        WHERE receipt.message_id = message.message_id AND receipt.user_id = member.user_id
      )`, {
    type: QueryTypes.SELECT,
    bind: conversationId === null ? { userId } : { userId, conversationId },
  });
  return Number(count);
};

/**
 * Populate full message với sender info và attachments
 */
const populateMessage = async (messageId) => {
  const message = await Message.findByPk(messageId, {
    include: [
      { model: User, as: 'sender', attributes: USER_BASIC_ATTRIBUTES },
      { model: MessageAttachment, as: 'attachments' },
    ],
  });
  return message;
};

/**
 * Xác định type message từ danh sách file
 */
const determineMessageType = (files) => {
  if (!files || !files.length) return 'TEXT';
  const hasVideo = files.some((f) => f.mimetype && f.mimetype.startsWith('video/'));
  const allImages = files.every((f) => f.mimetype && f.mimetype.startsWith('image/'));
  if (allImages) return 'IMAGE';
  if (hasVideo) return 'VIDEO';
  return 'FILE';
};

module.exports = {
  getMembership,
  requireMembership,
  getConversationOrThrow,
  isMessageRequest,
  formatMember,
  formatMessage,
  getLastMessage,
  getUnreadCount,
  populateMessage,
  determineMessageType,
};
