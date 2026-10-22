const { models } = require('../utils/modelRegistry');
const { isBlockedEither, USER_BASIC_ATTRIBUTES } = require('../modules/friend/helpers/friend.helper');
const { formatMessage, populateMessage } = require('../modules/conversation/helpers/conversation.helper');

const {
  ConversationMember, Conversation, Message, MessageReadReceipt, User,
} = models;

/**
 * Socket.IO message handler
 * Xử lý realtime messaging: join rooms, send/receive messages, typing, read receipts
 */
module.exports = (io) => {
  io.on('connection', (socket) => {

    // ===== JOIN ALL CONVERSATION ROOMS =====
    socket.on('join_conversations', async () => {
      try {
        const memberships = await ConversationMember.findAll({
          where: { user_id: socket.userId },
          attributes: ['conversation_id'],
          raw: true,
        });
        memberships.forEach((m) => {
          socket.join(`conversation:${m.conversation_id}`);
        });
        socket.emit('joined_conversations', {
          count: memberships.length,
          conversation_ids: memberships.map((m) => m.conversation_id),
        });
      } catch (error) {
        socket.emit('error', { message: 'Không thể join conversations' });
      }
    });

    // ===== SEND MESSAGE =====
    socket.on('send_message', async (data, callback) => {
      try {
        const { conversation_id, content, type = 'TEXT' } = data;

        if (!conversation_id || !content) {
          return callback && callback({ error: 'conversation_id và content là bắt buộc' });
        }

        // 1. Validate: user là member của conversation
        const membership = await ConversationMember.findOne({
          where: { conversation_id, user_id: socket.userId },
        });
        if (!membership) {
          return callback && callback({ error: 'Bạn không phải thành viên của cuộc hội thoại này' });
        }

        // 2. Kiểm tra block status (cho DIRECT conversation)
        const conversation = await Conversation.findByPk(conversation_id);
        if (conversation && conversation.type === 'DIRECT') {
          const members = await ConversationMember.findAll({
            where: { conversation_id },
            attributes: ['user_id'],
            raw: true,
          });
          const otherUser = members.find((m) => m.user_id !== socket.userId);
          if (otherUser) {
            const blocked = await isBlockedEither(socket.userId, otherUser.user_id);
            if (blocked) {
              return callback && callback({ error: 'Không thể gửi tin nhắn cho người dùng này' });
            }
          }
        }

        // 3. Save message to DB
        const message = await Message.create({
          conversation_id,
          sender_id: socket.userId,
          content,
          type,
        });

        // 4. Cập nhật updated_at của conversation
        await Conversation.update(
          { updated_at: new Date() },
          { where: { conversation_id } },
        );

        // 5. Populate sender info
        const fullMessage = await populateMessage(message.message_id);
        const formatted = formatMessage(fullMessage);

        // 6. Emit to all members in conversation room
        io.to(`conversation:${conversation_id}`).emit('new_message', formatted);

        // 7. Callback success to sender
        if (callback) callback({ success: true, data: formatted });

        // 8. Tạo notification cho offline members (fire-and-forget)
        setImmediate(async () => {
          try {
            const NotificationService = require('../modules/notification/services/notification.service');
            const members = await ConversationMember.findAll({
              where: { conversation_id, user_id: { [require('sequelize').Op.ne]: socket.userId } },
              attributes: ['user_id'],
              raw: true,
            });
            for (const member of members) {
              NotificationService.notify({
                recipientId: member.user_id,
                senderId: socket.userId,
                type: 'MESSAGE',
                title: '{sender} đã gửi tin nhắn cho bạn',
                body: content.length > 100 ? content.substring(0, 100) + '...' : content,
                data: { conversation_id, message_id: message.message_id },
              });
            }
          } catch (e) {
            // Fire-and-forget
          }
        });

      } catch (error) {
        if (callback) callback({ error: error.message });
      }
    });

    // ===== TYPING INDICATOR =====
    socket.on('typing_start', (data) => {
      if (!data || !data.conversation_id) return;
      socket.to(`conversation:${data.conversation_id}`).emit('user_typing', {
        conversation_id: data.conversation_id,
        user_id: socket.userId,
      });
    });

    socket.on('typing_stop', (data) => {
      if (!data || !data.conversation_id) return;
      socket.to(`conversation:${data.conversation_id}`).emit('user_stop_typing', {
        conversation_id: data.conversation_id,
        user_id: socket.userId,
      });
    });

    // ===== MARK AS READ =====
    socket.on('mark_read', async (data) => {
      try {
        if (!data || !data.conversation_id || !data.message_id) return;

        const { conversation_id, message_id } = data;

        // Tạo read receipt
        await MessageReadReceipt.findOrCreate({
          where: { message_id, user_id: socket.userId },
          defaults: { message_id, user_id: socket.userId },
        });

        // Notify others in conversation
        socket.to(`conversation:${conversation_id}`).emit('message_read', {
          conversation_id,
          message_id,
          reader_id: socket.userId,
          read_at: new Date(),
        });
      } catch (error) {
        // Silent fail for read receipts
      }
    });
  });
};
