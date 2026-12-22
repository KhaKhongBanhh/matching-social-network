const { Op } = require('sequelize');
const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { USER_BASIC_ATTRIBUTES } = require('../../friend/helpers/friend.helper');
const { formatMessage } = require('../helpers/conversation.helper');
const { validSendKey, validateText, textSendHash } = require('../helpers/textMessage.helper');
const { ConversationMember, Message, MessageAttachment, User } = models;

const { withAccess } = require('../helpers/conversationAccess');
const { notifyConversation } = require('../helpers/conversationEvents');
const AiModerationService = require('./aiModeration.service');
const AiGraphRagService = require('../../ai_data/services/aiGraphRag.service');
const { recordHumanMessage } = require('../../ai_data/services/matchingOutcome.service');
const include = () => [
  { model: User, as: 'sender', attributes: USER_BASIC_ATTRIBUTES },
  { model: MessageAttachment, as: 'attachments' },
];
const formatOwn = message => ({ ...formatMessage(message), conversation_id: message.conversation_id, client_message_id: message.client_message_id });

class TextMessageService {
  static async send(id, userId, body, { requireKey = true, beforeCreate, sourceId } = {}) {
    const payload = validateText(body, requireKey);
    const fingerprint = textSendHash(sourceId ? JSON.stringify([sourceId, payload.content]) : payload.content);
    const moderation = await AiModerationService.moderateContent(payload.content, userId);
    const result = await withAccess(id, userId, async (transaction, conversation) => {
      const where = { conversation_id: id, sender_id: userId, client_message_id: payload.client_message_id };
      const existing = payload.client_message_id && await Message.findOne({ where, include: include(), transaction });
      if (existing) {
        if (existing.type !== 'TEXT' || (existing.text_send_hash || textSendHash(existing.content)) !== fingerprint) throw ApiError.conflict('Mã gửi tin đã được dùng cho nội dung khác');
        return { data: formatOwn(existing), created: false };
      }
      await beforeCreate?.(transaction);
      const message = await Message.create({
        ...payload,
        text_send_hash: fingerprint,
        conversation_id: id,
        sender_id: userId,
        type: 'TEXT',
        moderation_status: moderation.moderation_status,
        moderation_label: moderation.moderation_label,
        moderation_score: moderation.moderation_score,
        moderation_warning: moderation.moderation_warning,
      }, { transaction });
      await recordHumanMessage(conversation, {
        messageId: message.message_id, senderId: userId, type: 'TEXT', sentAt: message.createdAt,
      }, transaction);
      // Model.update silently skips timestamp-only updates in Sequelize 6.
      conversation.changed('updatedAt', true);
      await conversation.save({ fields: ['updatedAt'], transaction });
      const full = await Message.findByPk(message.message_id, { include: include(), transaction });
      return { data: formatOwn(full), created: true };
    });
    // Side effects happen only after commit, once per newly created message.
    if (result.created) {
      AiModerationService.logCensorship({
        messageId: result.data.message_id,
        userId,
        moderationResult: moderation,
      }).catch(() => {});
      await notifyConversation(id);
      try { require('../../../sockets').getIO().to(`conversation:${id}`).emit('new_message', result.data); } catch { /* Socket may be unavailable. */ }
      try {
        const NotificationService = require('../../notification/services/notification.service');
        // Serialize notification creation with recall so a late send side effect
        // cannot recreate an old preview after a recall or edit.
        await withAccess(id, userId, async transaction => {
          const current = await Message.findByPk(result.data.message_id, { transaction });
          if (!current || current.is_deleted) return;
          const members = await ConversationMember.findAll({ where: { conversation_id: id, user_id: { [Op.ne]: userId } }, attributes: ['user_id'], raw: true, transaction });
          for (const member of members) {
            // notify() returns immediately. Wait for the insert while edits are serialized.
            await NotificationService.create({ recipientId: member.user_id, senderId: userId, type: 'MESSAGE',
              title: '{sender} đã gửi tin nhắn cho bạn', body: current.moderation_status === 'BLOCKED' ? 'Tin nhắn đã được ẩn' : current.content.slice(0, 100),
              data: { conversation_id: id, message_id: result.data.message_id } })
              .catch(() => console.warn('[Notification] Could not save message notification'));
          }
          const primaryPeer = members[0]?.user_id || null;
          AiGraphRagService.recordChatInteraction({
            messageId: result.data.message_id,
            senderId: userId,
            senderName: result.data.sender?.full_name || null,
            recipientId: primaryPeer,
            content: current.content,
            moderation,
          }).catch(() => {});
        });
      } catch { /* Notification failure must not turn a committed send into a failure. */ }
    }
    return result;
  }

  static async lookup(id, userId, key) {
    if (!validSendKey(key)) throw ApiError.badRequest('Mã gửi tin không hợp lệ');
    return withAccess(id, userId, async transaction => {
      const message = await Message.findOne({ where: { conversation_id: id, sender_id: userId, client_message_id: key.toLowerCase() }, include: include(), transaction });
      // null is not proof an earlier in-flight POST will never commit. Retry must
      // still use the same key and payload.
      return message ? formatOwn(message) : null;
    }, { allowDatingHistory: true });
  }
}
module.exports = TextMessageService;
