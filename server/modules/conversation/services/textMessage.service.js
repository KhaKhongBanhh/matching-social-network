const { Op } = require('sequelize');
const { models, sequelize } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { withUserPair, isBlockedEither, USER_BASIC_ATTRIBUTES } = require('../../friend/helpers/friend.helper');
const { formatMessage } = require('../helpers/conversation.helper');
const { validSendKey, validateText } = require('../helpers/textMessage.helper');
const { Conversation, ConversationMember, Message, MessageAttachment, User } = models;

// DIRECT writes use the same ordered User locks as block/unblock, before locking
// the conversation. Recheck membership under that lock; never trust the pre-read.
async function withAccess(id, userId, work) {
  if (typeof id !== 'string' || !id || id.length > 50) throw ApiError.notFound('Hội thoại không khả dụng');
  const initial = await Conversation.findByPk(id, { attributes: ['type'] });
  const initialMembers = initial ? await ConversationMember.findAll({ where: { conversation_id: id }, attributes: ['user_id'], raw: true }) : [];
  if (!initialMembers.some(row => row.user_id === userId)) throw ApiError.notFound('Hội thoại không khả dụng');
  const otherId = initialMembers.find(row => row.user_id !== userId)?.user_id;
  async function locked(transaction) {
    const conversation = await Conversation.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    const members = await ConversationMember.findAll({ where: { conversation_id: id }, attributes: ['user_id'], transaction, raw: true });
    if (!conversation || !members.some(row => row.user_id === userId)) throw ApiError.notFound('Hội thoại không khả dụng');
    if (conversation.type === 'DIRECT') {
      if (!otherId || members.length !== 2 || !members.some(row => row.user_id === otherId)) throw ApiError.notFound('Hội thoại không khả dụng');
      if (await isBlockedEither(userId, otherId, { transaction })) throw ApiError.forbidden('Không thể gửi tin nhắn trong hội thoại này');
    }
    return work(transaction, conversation);
  }
  return initial.type === 'DIRECT' && otherId
    ? withUserPair(userId, otherId, locked, true)
    : sequelize.transaction(locked);
}
const include = () => [
  { model: User, as: 'sender', attributes: USER_BASIC_ATTRIBUTES },
  { model: MessageAttachment, as: 'attachments' },
];
const formatOwn = message => ({ ...formatMessage(message), conversation_id: message.conversation_id, client_message_id: message.client_message_id });

class TextMessageService {
  static async send(id, userId, body, { requireKey = true } = {}) {
    const payload = validateText(body, requireKey);
    const result = await withAccess(id, userId, async (transaction, conversation) => {
      const where = { conversation_id: id, sender_id: userId, client_message_id: payload.client_message_id };
      const existing = payload.client_message_id && await Message.findOne({ where, include: include(), transaction });
      if (existing) {
        if (existing.type !== 'TEXT' || existing.content !== payload.content) throw ApiError.conflict('Mã gửi tin đã được dùng cho nội dung khác');
        return { data: formatOwn(existing), created: false };
      }
      const message = await Message.create({ ...payload, conversation_id: id, sender_id: userId, type: 'TEXT' }, { transaction });
      // Model.update silently skips timestamp-only updates in Sequelize 6.
      conversation.changed('updatedAt', true);
      await conversation.save({ fields: ['updatedAt'], transaction });
      const full = await Message.findByPk(message.message_id, { include: include(), transaction });
      return { data: formatOwn(full), created: true };
    });
    // Side effects happen only after commit, once per newly created message.
    if (result.created) {
      try { require('../../../sockets').getIO().to(`conversation:${id}`).emit('new_message', result.data); } catch { /* Socket may be unavailable. */ }
      try {
        const NotificationService = require('../../notification/services/notification.service');
        const members = await ConversationMember.findAll({ where: { conversation_id: id, user_id: { [Op.ne]: userId } }, attributes: ['user_id'], raw: true });
        for (const member of members) {
          await NotificationService.notify({ recipientId: member.user_id, senderId: userId, type: 'MESSAGE',
            title: '{sender} đã gửi tin nhắn cho bạn', body: payload.content.slice(0, 100),
            data: { conversation_id: id, message_id: result.data.message_id } });
        }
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
    });
  }
}
module.exports = TextMessageService;
