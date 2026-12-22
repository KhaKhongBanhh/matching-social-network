const { withAccess } = require('../modules/conversation/helpers/conversationAccess');

/**
 * Socket.IO call signaling handler
 * Xử lý realtime call events: incoming_call, call_answered, call_declined, call_ended, WebRTC signaling
 */
module.exports = (io) => {
  io.on('connection', (socket) => {

    const onCall = (event, handle) => socket.on(event, async data => {
      if (typeof data?.conversation_id !== 'string') return;
      try {
        await withAccess(data.conversation_id, socket.userId, async () => handle(data));
      } catch { /* Access may have changed since the call started. */ }
    });

    // Đảm bảo socket tham gia vào room cuộc gọi của conversation
    onCall('call_join', (data) => {
      if (data && data.conversation_id) {
        socket.join(`conversation:${data.conversation_id}`);
      }
    });

    // ===== CALL ANSWER =====
    onCall('call_answer', (data) => {
      if (!data || !data.conversation_id || !data.call_id) return;
      socket.join(`conversation:${data.conversation_id}`);
      socket.to(`conversation:${data.conversation_id}`).emit('call_answered', {
        call_id: data.call_id,
        conversation_id: data.conversation_id,
        user_id: socket.userId,
      });
    });

    // ===== CALL DECLINE =====
    onCall('call_decline', (data) => {
      if (!data || !data.conversation_id || !data.call_id) return;
      socket.join(`conversation:${data.conversation_id}`);
      socket.to(`conversation:${data.conversation_id}`).emit('call_declined', {
        call_id: data.call_id,
        conversation_id: data.conversation_id,
        user_id: socket.userId,
      });
    });

    // ===== CALL END =====
    onCall('call_end', (data) => {
      if (!data || !data.conversation_id || !data.call_id) return;
      socket.join(`conversation:${data.conversation_id}`);
      io.to(`conversation:${data.conversation_id}`).emit('call_ended', {
        call_id: data.call_id,
        conversation_id: data.conversation_id,
        user_id: socket.userId,
      });
    });

    // ===== ICE CANDIDATE (WebRTC signaling) =====
    onCall('ice_candidate', (data) => {
      if (!data || !data.conversation_id) return;
      socket.join(`conversation:${data.conversation_id}`);
      socket.to(`conversation:${data.conversation_id}`).emit('ice_candidate', {
        conversation_id: data.conversation_id,
        call_id: data.call_id,
        candidate: data.candidate,
        user_id: socket.userId,
      });
    });

    // ===== SDP OFFER/ANSWER (WebRTC signaling) =====
    onCall('sdp_offer', (data) => {
      if (!data || !data.conversation_id) return;
      socket.join(`conversation:${data.conversation_id}`);
      socket.to(`conversation:${data.conversation_id}`).emit('sdp_offer', {
        conversation_id: data.conversation_id,
        call_id: data.call_id,
        sdp: data.sdp,
        user_id: socket.userId,
      });
    });

    onCall('sdp_answer', (data) => {
      if (!data || !data.conversation_id) return;
      socket.join(`conversation:${data.conversation_id}`);
      socket.to(`conversation:${data.conversation_id}`).emit('sdp_answer', {
        conversation_id: data.conversation_id,
        call_id: data.call_id,
        sdp: data.sdp,
        user_id: socket.userId,
      });
    });
  });
};
