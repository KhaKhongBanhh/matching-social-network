const { notifyUsers, notifyConversation } = require('../helpers/conversationEvents');
const { Op, fn, col, literal } = require('sequelize');
const { models, sequelize } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const {
  areFriends,
  isBlockedEither,
  USER_BASIC_ATTRIBUTES,
} = require('../../friend/helpers/friend.helper');
const {
  requireMembership,
  getConversationOrThrow,
  isMessageRequest,
  formatMember,
  getLastMessage,
  getUnreadCount,
} = require('../helpers/conversation.helper');

const {
  Conversation, ConversationMember, Message, MessageAttachment, MessageReadReceipt, User,
} = models;

class ConversationService {
  /**
   * Tạo conversation (DIRECT hoặc GROUP)
   */
  static async createConversation(userId, body) {
    const { type, participant_id, participant_ids, name } = body;

    if (type === 'DIRECT') {
      return ConversationService.createDirect(userId, participant_id);
    }
    return ConversationService.createGroup(userId, participant_ids, name);
  }

  /**
   * Tạo DIRECT conversation (chat 1:1)
   */
  static async createDirect(userId, participantId) {
    if (userId === participantId) {
      throw ApiError.badRequest('Không thể tạo conversation với chính mình');
    }

    // Kiểm tra participant tồn tại
    const participant = await User.findByPk(participantId, { attributes: ['user_id'] });
    if (!participant) {
      throw ApiError.notFound('Người dùng không tồn tại');
    }

    // Kiểm tra block status
    const blocked = await isBlockedEither(userId, participantId);
    if (blocked) {
      throw ApiError.forbidden('Không thể tạo cuộc hội thoại với người dùng này');
    }

    // Kiểm tra đã có DIRECT conversation chưa
    const existingMemberships = await ConversationMember.findAll({
      where: { user_id: { [Op.in]: [userId, participantId] } },
      attributes: ['conversation_id', 'user_id'],
      raw: true,
    });

    // Group theo conversation_id, tìm conversation có cả 2 user
    const convCounts = {};
    for (const m of existingMemberships) {
      convCounts[m.conversation_id] = (convCounts[m.conversation_id] || new Set()).add(m.user_id);
    }

    for (const [convId, userSet] of Object.entries(convCounts)) {
      if (userSet.size === 2 && userSet.has(userId) && userSet.has(participantId)) {
        // Kiểm tra conversation đó có phải DIRECT không
        const existing = await Conversation.findOne({
          where: { conversation_id: convId, type: 'DIRECT' },
        });
        if (existing) {
          // Trả về conversation cũ kèm members
          return ConversationService.getConversationDetail(existing.conversation_id, userId);
        }
      }
    }

    // Tạo mới
    const transaction = await sequelize.transaction();
    try {
      const conversation = await Conversation.create({
        type: 'DIRECT',
        created_by: userId,
      }, { transaction });

      await ConversationMember.bulkCreate([
        { conversation_id: conversation.conversation_id, user_id: userId, role: 'MEMBER' },
        { conversation_id: conversation.conversation_id, user_id: participantId, role: 'MEMBER' },
      ], { transaction });

      await transaction.commit();

      return ConversationService.getConversationDetail(conversation.conversation_id, userId);
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  /**
   * Tạo GROUP conversation
   */
  static async createGroup(userId, participantIds, name) {
    if (!participantIds || participantIds.length < 2) {
      throw ApiError.badRequest('GROUP cần ít nhất 2 thành viên khác (tổng ít nhất 3)');
    }

    // Loại bỏ trùng lặp và loại bỏ chính mình
    const uniqueIds = [...new Set(participantIds)].filter((id) => id !== userId);
    if (uniqueIds.length < 2) {
      throw ApiError.badRequest('GROUP cần ít nhất 2 thành viên khác ngoài bạn');
    }

    // Kiểm tra tất cả participants tồn tại
    const existingUsers = await User.findAll({
      where: { user_id: { [Op.in]: uniqueIds } },
      attributes: ['user_id'],
      raw: true,
    });

    if (existingUsers.length !== uniqueIds.length) {
      throw ApiError.badRequest('Một số người dùng không tồn tại');
    }

    const transaction = await sequelize.transaction();
    try {
      const conversation = await Conversation.create({
        type: 'GROUP',
        name: name || null,
        created_by: userId,
      }, { transaction });

      const members = [
        { conversation_id: conversation.conversation_id, user_id: userId, role: 'ADMIN' },
        ...uniqueIds.map((id) => ({
          conversation_id: conversation.conversation_id,
          user_id: id,
          role: 'MEMBER',
        })),
      ];

      await ConversationMember.bulkCreate(members, { transaction });

      await transaction.commit();

      return ConversationService.getConversationDetail(conversation.conversation_id, userId);
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  /**
   * Lấy chi tiết 1 conversation
   */
  static async getConversationDetail(conversationId, userId) {
    const conversation = await Conversation.findByPk(conversationId, {
      include: [{
        model: ConversationMember,
        as: 'members',
        include: [{ model: User, as: 'user', attributes: USER_BASIC_ATTRIBUTES }],
      }],
    });

    if (!conversation) throw ApiError.notFound('Cuộc hội thoại không tồn tại');

    const isMember = conversation.members.some((m) => m.user_id === userId);
    if (!isMember) throw ApiError.notFound('Cuộc hội thoại không tồn tại');

    return {
      conversation_id: conversation.conversation_id,
      type: conversation.type,
      name: conversation.name,
      avatar_url: conversation.avatar_url,
      members: conversation.members.map(formatMember),
      created_at: conversation.createdAt,
      updated_at: conversation.updatedAt,
    };
  }

  /**
   * Danh sách conversations của user
   */
  static async getConversations(userId, { page, limit, offset }) {
    // Lấy tất cả conversation IDs mà user là member
    const memberships = await ConversationMember.findAll({
      where: { user_id: userId },
      attributes: ['conversation_id', 'cleared_at'],
      raw: true,
    });

    if (!memberships.length) {
      return { items: [], meta: { current_page: page, per_page: limit, total_items: 0, total_pages: 0, has_next: false, has_prev: false } };
    }

    const conversationIds = memberships.map((m) => m.conversation_id);
    const clearedAtMap = new Map(memberships.map((m) => [m.conversation_id, m.cleared_at]));

    // Đếm tổng
    const total = conversationIds.length;

    // Lấy conversations kèm members, sắp xếp theo updated_at mới nhất
    const conversations = await Conversation.findAll({
      where: { conversation_id: { [Op.in]: conversationIds } },
      include: [{
        model: ConversationMember,
        as: 'members',
        include: [{ model: User, as: 'user', attributes: USER_BASIC_ATTRIBUTES }],
      }],
      order: [['updatedAt', 'DESC'], ['conversation_id', 'DESC']],
      limit,
      offset,
    });

    // Lấy last_message và unread_count cho mỗi conversation
    const items = await Promise.all(conversations.map(async (conv) => {
      const clearedAt = clearedAtMap.get(conv.conversation_id);
      const lastMessage = await getLastMessage(conv.conversation_id, clearedAt);
      const unreadCount = await getUnreadCount(conv.conversation_id, userId, clearedAt);

      // other_member cho DIRECT
      let otherMember = null;
      if (conv.type === 'DIRECT') {
        const other = conv.members.find((m) => m.user_id !== userId);
        if (other && other.user) {
          otherMember = {
            user_id: other.user.user_id,
            full_name: other.user.full_name,
            avatar_url: other.user.avatar_url,
          };
        }
      }

      const msgRequest = await isMessageRequest(conv, userId);

      return {
        conversation_id: conv.conversation_id,
        type: conv.type,
        name: conv.name,
        avatar_url: conv.avatar_url,
        other_member: otherMember,
        members: conv.type === 'GROUP' ? conv.members.map(formatMember) : undefined,
        last_message: lastMessage,
        unread_count: unreadCount,
        is_message_request: msgRequest,
        updated_at: conv.updatedAt,
      };
    }));

    const totalPages = Math.ceil(total / limit);
    return {
      items,
      meta: {
        current_page: page,
        per_page: limit,
        total_items: total,
        total_pages: totalPages,
        has_next: page < totalPages,
        has_prev: page > 1,
      },
    };
  }

  /**
   * Danh sách message requests (conversation DIRECT với người chưa kết bạn)
   */
  static async getMessageRequests(userId, { page, limit, offset }) {
    // Lấy tất cả DIRECT conversations
    const memberships = await ConversationMember.findAll({
      where: { user_id: userId },
      attributes: ['conversation_id'],
      raw: true,
    });
    const convIds = memberships.map((m) => m.conversation_id);

    if (!convIds.length) {
      return { items: [], meta: { current_page: page, per_page: limit, total_items: 0, total_pages: 0, has_next: false, has_prev: false } };
    }

    const directConvs = await Conversation.findAll({
      where: { conversation_id: { [Op.in]: convIds }, type: 'DIRECT' },
      include: [{
        model: ConversationMember,
        as: 'members',
        include: [{ model: User, as: 'user', attributes: USER_BASIC_ATTRIBUTES }],
      }],
      order: [['updated_at', 'DESC']],
    });

    // Lọc những conversation là message request
    const requestConvs = [];
    for (const conv of directConvs) {
      const isMsgReq = await isMessageRequest(conv, userId);
      if (isMsgReq) requestConvs.push(conv);
    }

    const total = requestConvs.length;
    const paged = requestConvs.slice(offset, offset + limit);

    const items = await Promise.all(paged.map(async (conv) => {
      const lastMessage = await getLastMessage(conv.conversation_id);
      const other = conv.members.find((m) => m.user_id !== userId);

      return {
        conversation_id: conv.conversation_id,
        type: conv.type,
        other_member: other && other.user ? {
          user_id: other.user.user_id,
          full_name: other.user.full_name,
          avatar_url: other.user.avatar_url,
        } : null,
        last_message: lastMessage,
        updated_at: conv.updatedAt,
      };
    }));

    const totalPages = Math.ceil(total / limit);
    return {
      items,
      meta: {
        current_page: page,
        per_page: limit,
        total_items: total,
        total_pages: totalPages,
        has_next: page < totalPages,
        has_prev: page > 1,
      },
    };
  }

  /**
   * Chấp nhận message request (gửi 1 tin nhắn hệ thống + đánh dấu đã chấp nhận)
   */
  static async acceptMessageRequest(conversationId, userId) {
    const conversation = await getConversationOrThrow(conversationId);
    await requireMembership(conversationId, userId);

    if (conversation.type !== 'DIRECT') {
      throw ApiError.badRequest('Chỉ áp dụng cho DIRECT conversation');
    }

    const isMsgReq = await isMessageRequest(conversation, userId);
    if (!isMsgReq) {
      throw ApiError.badRequest('Đây không phải message request');
    }

    // Tạo tin nhắn hệ thống đánh dấu đã chấp nhận
    await Message.create({
      conversation_id: conversationId,
      sender_id: userId,
      content: 'Đã chấp nhận tin nhắn',
      type: 'SYSTEM',
    });

    conversation.changed('updatedAt', true);
    await conversation.save({ fields: ['updatedAt'] });

    await notifyConversation(conversationId);
    return { conversation_id: conversationId, accepted: true };
  }

  /**
   * Từ chối message request (xóa conversation)
   */
  static async rejectMessageRequest(conversationId, userId) {
    const conversation = await getConversationOrThrow(conversationId);
    await requireMembership(conversationId, userId);

    if (conversation.type !== 'DIRECT') {
      throw ApiError.badRequest('Chỉ áp dụng cho DIRECT conversation');
    }

    const isMsgReq = await isMessageRequest(conversation, userId);
    if (!isMsgReq) {
      throw ApiError.badRequest('Đây không phải message request');
    }

    // Xóa conversation và tất cả dữ liệu liên quan
    const recipients = await ConversationMember.findAll({ where: { conversation_id: conversationId }, attributes: ['user_id'], raw: true });
    const transaction = await sequelize.transaction();
    try {
      await MessageAttachment.destroy({
        where: {
          message_id: {
            [Op.in]: literal(`(SELECT message_id FROM conversation.messages WHERE conversation_id = '${conversationId}')`),
          },
        },
        transaction,
      });
      await MessageReadReceipt.destroy({ where: { message_id: { [Op.in]: literal(`(SELECT message_id FROM conversation.messages WHERE conversation_id = '${conversationId}')`) } }, transaction });
      await Message.destroy({ where: { conversation_id: conversationId }, transaction });
      await ConversationMember.destroy({ where: { conversation_id: conversationId }, transaction });
      await Conversation.destroy({ where: { conversation_id: conversationId }, transaction });

      await transaction.commit();
      notifyUsers(recipients.map(row => row.user_id), conversationId, 'access');
      return { conversation_id: conversationId, rejected: true };
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  /**
   * Đánh dấu đã đọc (REST fallback)
   */
  static async markAsRead(conversationId, userId, messageIds) {
    const result = await sequelize.transaction(async transaction => {
      const member = await ConversationMember.findOne({
        where: { conversation_id: conversationId, user_id: userId },
        transaction, lock: transaction.LOCK.UPDATE,
      });
      if (!member) throw ApiError.notFound('Cuộc hội thoại không tồn tại');
      const scoped = messageIds !== undefined;
      if (scoped && (!Array.isArray(messageIds) || messageIds.length > 50 ||
        messageIds.some(id => typeof id !== 'string' || !id || id.length > 50))) {
        throw ApiError.badRequest('Danh sách tin nhắn không hợp lệ');
      }
      const where = { conversation_id: conversationId, sender_id: { [Op.ne]: userId } };
      if (member.cleared_at) where.createdAt = { [Op.gt]: member.cleared_at };
      if (scoped) where.message_id = { [Op.in]: messageIds };
      const rows = await Message.findAll({
        where, attributes: ['message_id'], order: [['createdAt', 'DESC'], ['message_id', 'DESC']],
        limit: scoped ? 50 : 1, transaction,
      });
      const ids = rows.map(row => row.message_id);
      const existing = await MessageReadReceipt.findAll({
        where: { user_id: userId, message_id: { [Op.in]: ids } }, attributes: ['message_id'], transaction,
      });
      const seen = new Set(existing.map(row => row.message_id));
      const fresh = ids.filter(id => !seen.has(id));
      await MessageReadReceipt.bulkCreate(fresh.map(id => ({
        message_id: id, user_id: userId,
      })), { transaction });
      return { changed: fresh.length > 0, data: scoped ? { marked: ids.length > 0, message_ids: ids }
        : ids.length ? { marked: true, message_id: ids[0] } : { marked: false } };
    });
    if (result.changed) notifyUsers([userId], conversationId, 'read');
    return result.data;
  }

  /**
   * Xóa đoạn chat (cho mình) - lưu cleared_at timestamp
   */
  static async clearChat(conversationId, userId) {
    const membership = await requireMembership(conversationId, userId);

    await ConversationMember.update(
      { cleared_at: new Date() },
      { where: { conversation_id: conversationId, user_id: userId } },
    );

    notifyUsers([userId], conversationId, 'reset');
    return { conversation_id: conversationId, cleared: true };
  }
}

module.exports = ConversationService;
