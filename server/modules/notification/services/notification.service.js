const { models } = require('../../../utils/modelRegistry');

const { Notification, User } = models;

/**
 * Notification Service (bản tối thiểu cho Phase 3 & 4)
 *
 * Được các module Friend/Content gọi khi có sự kiện (kết bạn, like, comment,...).
 * Phase 7 sẽ mở rộng thêm: danh sách thông báo, đánh dấu đã đọc,
 * kiểm tra user_notification_settings, delivery logs, push notification,...
 */
class NotificationService {
  /**
   * Tạo notification và đẩy realtime qua Socket.IO (nếu có)
   * @param {object} payload
   * @param {string} payload.recipientId - Người nhận
   * @param {string} [payload.senderId] - Người gửi (người tạo ra sự kiện)
   * @param {string} payload.type - FRIEND_REQUEST | FRIEND_ACCEPT | POST_LIKE | POST_COMMENT | COMMENT_LIKE | POST_SHARE | ...
   * @param {string} payload.title - Tiêu đề, có thể chứa placeholder `{sender}` (thay bằng tên người gửi)
   * @param {string} [payload.body]
   * @param {object} [payload.data] - Dữ liệu bổ sung (post_id, comment_id,...)
   */
  static async create({ recipientId, senderId = null, type, title, body = null, data = null }) {
    // Không tự gửi thông báo cho chính mình
    if (!recipientId || recipientId === senderId) return null;

    let finalTitle = title;
    if (title.includes('{sender}')) {
      let senderName = 'Ai đó';
      if (senderId) {
        const sender = await User.findByPk(senderId, { attributes: ['full_name'] });
        if (sender) senderName = sender.full_name;
      }
      finalTitle = title.replace('{sender}', senderName);
    }

    const notification = await Notification.create({
      recipient_id: recipientId,
      sender_id: senderId,
      type,
      title: finalTitle.slice(0, 255),
      body,
      data,
    });

    NotificationService.emitToUser(recipientId, 'notification:new', {
      notification_id: notification.notification_id,
      recipient_id: notification.recipient_id,
      sender_id: notification.sender_id,
      type: notification.type,
      title: notification.title,
      body: notification.body,
      data: notification.data,
      is_read: notification.is_read,
      created_at: notification.createdAt,
    });

    return notification;
  }

  /**
   * Tạo notification dạng fire-and-forget:
   * không block response và không làm hỏng request chính nếu lỗi.
   */
  static notify(payload) {
    NotificationService.create(payload).catch((error) => {
      console.error('[Notification] Không thể tạo thông báo:', error.message);
    });
  }

  /**
   * Emit event tới room cá nhân của user (room: `user:<userId>`)
   */
  static emitToUser(userId, event, payload) {
    try {
      // Require lazy để tránh lỗi khi Socket.IO chưa khởi tạo (VD: chạy script, test)
      const { getIO } = require('../../../sockets');
      getIO().to(`user:${userId}`).emit(event, payload);
    } catch (error) {
      // Socket.IO chưa sẵn sàng -> bỏ qua, notification vẫn được lưu DB
    }
  }
}

module.exports = NotificationService;
