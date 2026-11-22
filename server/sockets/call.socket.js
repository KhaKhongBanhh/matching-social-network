/**
 * Socket.IO call signaling handler
 * Xử lý realtime call events: incoming_call, call_answered, call_declined, call_ended, WebRTC signaling
 */
module.exports = (io) => {
  io.on('connection', (socket) => {

    // Đảm bảo socket tham gia vào room cuộc gọi của conversation
    socket.on('call_join', (data) => {
      if (data && data.conversation_id) {
        socket.join(`conversation:${data.conversation_id}`);
      }
    });

    // ===== CALL ANSWER =====
    socket.on('call_answer', (data) => {
      if (!data || !data.conversation_id || !data.call_id) return;
      socket.join(`conversation:${data.conversation_id}`);
      socket.to(`conversation:${data.conversation_id}`).emit('call_answered', {
        call_id: data.call_id,
        conversation_id: data.conversation_id,
        user_id: socket.userId,
      });
    });

    // ===== CALL DECLINE =====
    socket.on('call_decline', (data) => {
      if (!data || !data.conversation_id || !data.call_id) return;
      socket.join(`conversation:${data.conversation_id}`);
      socket.to(`conversation:${data.conversation_id}`).emit('call_declined', {
        call_id: data.call_id,
        conversation_id: data.conversation_id,
        user_id: socket.userId,
      });
    });

    // ===== CALL END =====
    socket.on('call_end', (data) => {
      if (!data || !data.conversation_id || !data.call_id) return;
      socket.join(`conversation:${data.conversation_id}`);
      io.to(`conversation:${data.conversation_id}`).emit('call_ended', {
        call_id: data.call_id,
        conversation_id: data.conversation_id,
        user_id: socket.userId,
      });
    });

    // ===== ICE CANDIDATE (WebRTC signaling) =====
    socket.on('ice_candidate', (data) => {
      if (!data || !data.conversation_id) return;
      socket.join(`conversation:${data.conversation_id}`);
      socket.to(`conversation:${data.conversation_id}`).emit('ice_candidate', {
        candidate: data.candidate,
        user_id: socket.userId,
      });
    });

    // ===== SDP OFFER/ANSWER (WebRTC signaling) =====
    socket.on('sdp_offer', (data) => {
      if (!data || !data.conversation_id) return;
      socket.join(`conversation:${data.conversation_id}`);
      socket.to(`conversation:${data.conversation_id}`).emit('sdp_offer', {
        sdp: data.sdp,
        user_id: socket.userId,
      });
    });

    socket.on('sdp_answer', (data) => {
      if (!data || !data.conversation_id) return;
      socket.join(`conversation:${data.conversation_id}`);
      socket.to(`conversation:${data.conversation_id}`).emit('sdp_answer', {
        sdp: data.sdp,
        user_id: socket.userId,
      });
    });
  });
};
