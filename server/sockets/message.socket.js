const { models } = require('../utils/modelRegistry');
const TextMessageService = require('../modules/conversation/services/textMessage.service');
const ConversationService = require('../modules/conversation/services/conversation.service');
const { withAccess } = require('../modules/conversation/helpers/conversationAccess');

const {
  ConversationMember,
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
        const { data: message } = await TextMessageService.send(data?.conversation_id, socket.userId, data, { requireKey: false });
        if (typeof callback === 'function') callback({ success: true, data: message });

      } catch (error) {
        if (typeof callback === 'function') callback({ error: error.message });
      }
    });

    // ===== TYPING INDICATOR =====
    socket.on('typing_start', async (data) => {
      if (!data || !data.conversation_id) return;
      try { await withAccess(data.conversation_id, socket.userId, async () => {}); } catch { return; }
      socket.to(`conversation:${data.conversation_id}`).emit('user_typing', {
        conversation_id: data.conversation_id,
        user_id: socket.userId,
      });
    });

    socket.on('typing_stop', async (data) => {
      if (!data || !data.conversation_id) return;
      try { await withAccess(data.conversation_id, socket.userId, async () => {}); } catch { return; }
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
        await withAccess(conversation_id, socket.userId, async () => {});
        const result = await ConversationService.markAsRead(conversation_id, socket.userId, [message_id]);
        if (!result.message_ids.includes(message_id)) return;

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
