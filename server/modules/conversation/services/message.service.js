const { Op } = require('sequelize');
const { models, sequelize } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { saveFiles } = require('../../../utils/fileStorage');
const {
  requireMembership,
  formatMessage,
  populateMessage,
  determineMessageType,
} = require('../helpers/conversation.helper');
const { isBlockedEither, USER_BASIC_ATTRIBUTES } = require('../../friend/helpers/friend.helper');
const { withAccess } = require('../helpers/conversationAccess');
const { notifyConversation } = require('../helpers/conversationEvents');

const {
  Conversation, ConversationMember, Message, MessageAttachment,
  MessageReadReceipt, User,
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
    });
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
  static async sendMediaMessage(conversationId, userId, { content }, files) {
    await requireMembership(conversationId, userId);

    if (!files || !files.length) {
      throw ApiError.badRequest('Cần ít nhất 1 file đính kèm');
    }

    // Kiểm tra block cho DIRECT conversation
    const conversation = await Conversation.findByPk(conversationId);
    if (conversation && conversation.type === 'DIRECT') {
      const members = await ConversationMember.findAll({
        where: { conversation_id: conversationId },
        attributes: ['user_id'],
        raw: true,
      });
      const otherUser = members.find((m) => m.user_id !== userId);
      if (otherUser) {
        const blocked = await isBlockedEither(userId, otherUser.user_id);
        if (blocked) {
          throw ApiError.forbidden('Không thể gửi tin nhắn cho người dùng này');
        }
      }
    }

    // Upload files
    const savedFiles = await saveFiles(files, 'messages');
    const messageType = determineMessageType(files);

    const transaction = await sequelize.transaction();
    try {
      const message = await Message.create({
        conversation_id: conversationId,
        sender_id: userId,
        content: content || null,
        type: messageType,
      }, { transaction });

      const attachments = savedFiles.map((file, index) => ({
        message_id: message.message_id,
        url: file.url,
        file_name: files[index].originalname,
        file_size: files[index].size,
        mime_type: files[index].mimetype,
      }));

      await MessageAttachment.bulkCreate(attachments, { transaction });

      // Cập nhật updated_at conversation
      conversation.changed('updatedAt', true);
      await conversation.save({ fields: ['updatedAt'], transaction });

      await transaction.commit();
      await notifyConversation(conversationId);

      // Populate full message
      const fullMessage = await populateMessage(message.message_id);

      // Emit qua Socket.IO
      try {
        const { getIO } = require('../../../sockets');
        getIO().to(`conversation:${conversationId}`).emit('new_message', formatMessage(fullMessage));
      } catch (e) {
        // Socket chưa sẵn sàng
      }

      return formatMessage(fullMessage);
    } catch (error) {
      if (!transaction.finished) await transaction.rollback();
      throw error;
    }
  }

  /**
   * Lấy danh sách media trong conversation
   * GET /api/v1/conversations/:id/media?page=1&limit=20
   */
  static async getMedia(conversationId, userId, { page, limit, offset }) {
    await requireMembership(conversationId, userId);

    const { count, rows } = await MessageAttachment.findAndCountAll({
      include: [{
        model: Message,
        as: 'message',
        attributes: [],
        where: { conversation_id: conversationId },
      }],
      order: [['created_at', 'DESC']],
      limit,
      offset,
    });

    const items = rows.map((a) => ({
      attachment_id: a.attachment_id,
      url: a.url,
      file_name: a.file_name,
      file_size: a.file_size,
      mime_type: a.mime_type,
      created_at: a.createdAt,
    }));

    const totalPages = Math.ceil(count / limit);
    return {
      items,
      meta: {
        current_page: page,
        per_page: limit,
        total_items: count,
        total_pages: totalPages,
        has_next: page < totalPages,
        has_prev: page > 1,
      },
    };
  }
}

module.exports = MessageService;
