const { Op } = require('sequelize');
const { models, sequelize } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const {
  requireMembership,
  formatMessage,
} = require('../helpers/conversation.helper');
const { USER_BASIC_ATTRIBUTES } = require('../../friend/helpers/friend.helper');
const { withAccess } = require('../helpers/conversationAccess');

const {
  ConversationMember, Message, MessageAttachment, User,
} = models;

class MessageService {
  static async syncMessages(conversationId, userId, { after, limit }) {
    return withAccess(conversationId, userId, async transaction => {
      const membership = await ConversationMember.findOne({ where: { conversation_id: conversationId, user_id: userId }, transaction });
      const where = { conversation_id: conversationId };
      if (membership.cleared_at) where.created_at = { [Op.gt]: membership.cleared_at };
      if (after) {
        if (!await Message.findOne({ where: { ...where, message_id: after }, attributes: ['message_id'], transaction })) {
          throw ApiError.badRequest('Mốc đồng bộ không còn hợp lệ');
        }
        where[Op.and] = sequelize.literal(`("Message"."created_at", "Message"."message_id") > (SELECT created_at, message_id FROM "conversation"."messages" WHERE message_id = ${sequelize.escape(after)})`);
      }
      const rows = await Message.findAll({ where, transaction,
        include: [{ model: User, as: 'sender', attributes: USER_BASIC_ATTRIBUTES }, { model: MessageAttachment, as: 'attachments' }],
        order: [['createdAt', 'ASC'], ['message_id', 'ASC']], limit: limit + 1 });
      const items = rows.slice(0, limit);
      return { items: items.map(formatMessage), meta: { has_more: rows.length > limit, next_after: items.at(-1)?.message_id || after || null,
        cleared_at: membership.cleared_at || null } };
    }, { allowDatingHistory: true });
  }
  /**
   * Lấy lịch sử tin nhắn (cursor-based pagination)
   * GET /api/v1/conversations/:id/messages?cursor=<message_id>&limit=30
   */
  static async getMessages(conversationId, userId, { cursor, limit }) {
    const membership = await requireMembership(conversationId, userId);

    const whereClause = { conversation_id: conversationId };

    // Filter messages after cleared_at
    if (membership.cleared_at) {
      whereClause.created_at = { [Op.gt]: membership.cleared_at };
    }

    // Cursor-based: lấy messages cũ hơn cursor
    if (cursor) {
      const anchor = await Message.findOne({
        where: { ...whereClause, message_id: cursor }, attributes: ['message_id'],
      });
      if (!anchor) throw ApiError.badRequest('Con trỏ tin nhắn không hợp lệ');
      // Compare in PostgreSQL to retain timestamp precision and break ties by ID.
      whereClause[Op.and] = sequelize.literal(
        `("Message"."created_at", "Message"."message_id") < (SELECT created_at, message_id FROM "conversation"."messages" WHERE message_id = ${sequelize.escape(cursor)})`,
      );
    }

    const messages = await Message.findAll({
      where: whereClause,
      include: [
        { model: User, as: 'sender', attributes: USER_BASIC_ATTRIBUTES },
        { model: MessageAttachment, as: 'attachments' },
      ],
      order: [['createdAt', 'DESC'], ['message_id', 'DESC']],
      limit: limit + 1,
    });

    const hasMore = messages.length > limit;
    const items = hasMore ? messages.slice(0, limit) : messages;

    // Reverse: hiển thị cũ -> mới
    const formatted = items.reverse().map(formatMessage);

    return {
      items: formatted,
      meta: {
        has_more: hasMore,
        next_cursor: hasMore ? items[0].message_id : null,
      },
    };
  }

  /**
   * Gửi media message qua REST API
   * POST /api/v1/conversations/:id/messages/media
   */
  static async sendMediaMessage(conversationId, userId, body, files) {
    return require('./mediaMessage.service').send(conversationId, userId, body, files);
  }

  static async getMedia(conversationId, userId, pagination) {
    return require('./mediaMessage.service').list(conversationId, userId, pagination);
  }
}
module.exports = MessageService;
