const NotificationService = require('../modules/notification/services/notification.service');

/**
 * Socket handlers cho notification (Phase 7)
 * - Server -> Client: `notification:new` (và alias `new_notification`) do NotificationService emit
 * - Client -> Server: `notification_received`, `mark_notification_read`, `mark_all_notifications_read`
 *
 * Room cá nhân `user:<userId>` đã được join trong sockets/index.js
 */
module.exports = (io) => {
  io.on('connection', (socket) => {
    // Client xác nhận đã nhận notification -> cập nhật delivery log (nếu có)
    socket.on('notification_received', (data = {}) => {
      if (!data.notification_id) return;
      // Hiện tại chỉ ghi nhận; delivery log IN_APP đã được tạo khi emit
    });

    // Đánh dấu đã đọc realtime
    socket.on('mark_notification_read', async (data = {}) => {
      try {
        if (!data.notification_id) return;
        const updated = await NotificationService.markAsReadSilent(socket.userId, data.notification_id);
        if (updated) {
          // Đồng bộ các tab/thiết bị khác của cùng user
          io.to(`user:${socket.userId}`).emit('notification_read', { notification_id: data.notification_id });
          const { unread_count: unreadCount } = await NotificationService.getUnreadCount(socket.userId);
          io.to(`user:${socket.userId}`).emit('unread_count', { unread_count: unreadCount });
        }
      } catch (error) {
        socket.emit('error', { message: 'Không thể đánh dấu thông báo đã đọc' });
      }
    });

    socket.on('mark_all_notifications_read', async () => {
      try {
        await NotificationService.markAllAsRead(socket.userId);
        io.to(`user:${socket.userId}`).emit('unread_count', { unread_count: 0 });
      } catch (error) {
        socket.emit('error', { message: 'Không thể đánh dấu thông báo đã đọc' });
      }
    });
  });
};

