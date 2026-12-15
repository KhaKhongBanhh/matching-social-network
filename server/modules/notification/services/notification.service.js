const { Op } = require('sequelize');
const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { getPaginationMeta } = require('../../../utils/pagination');
const {
  NOTIFICATION_TYPES,
  SETTING_BY_TYPE,
  SETTING_FIELDS,
  DEFAULT_SETTINGS,
  SENDER_ATTRIBUTES,
  formatNotification,
} = require('../helpers/notification.helper');

const {
  Notification,
  NotificationDeliveryLog,
  UserNotificationSetting,
  UserDeviceToken,
  User,
} = models;

// A stored comment snippet must respect later moderation of the comment,
// its parent and its post. Batch the check for each inbox page.
async function filterPreviews(items) {
  const previews = items.filter(n => n.type === 'POST_COMMENT' && n.body && n.data?.comment_id);
  if (!previews.length) return;
  const visible = await models.Comment.findAll({
    attributes: ['comment_id'], where: { comment_id: previews.map(n => n.data.comment_id) },
    include: [{ model: models.Post, as: 'post', attributes: [], required: true }], raw: true,
  });
  const ids = new Set(visible.map(row => row.comment_id));
  for (const n of previews) if (!ids.has(n.data.comment_id)) n.body = null;
}

/**
 * Notification Service (Phase 7)
 *
 * Service trung tâm - các module khác (friend, content, dating, conversation)
 * gọi `create()` / `notify()` khi có sự kiện. Ngoài ra cung cấp:
 * danh sách thông báo, đánh dấu đã đọc, cài đặt thông báo, device token.
 */
class NotificationService {
  // ==================== TẠO & PHÂN PHỐI ====================

  /**
   * Tạo notification và đẩy realtime qua Socket.IO
   * - Không tạo cho chính mình
   * - Bỏ qua nếu user đã tắt loại thông báo này trong settings
   * @param {object} payload
   * @param {string} payload.recipientId - Người nhận
   * @param {string} [payload.senderId] - Người gửi (null cho SYSTEM)
   * @param {string} payload.type - Loại thông báo (xem NOTIFICATION_TYPES)
   * @param {string} payload.title - Tiêu đề, có thể chứa placeholder `{sender}` (thay bằng tên người gửi)
   * @param {string} [payload.body]
   * @param {object} [payload.data] - Dữ liệu bổ sung (post_id, comment_id,...)
   * @returns {Promise<Notification|null>} null nếu bị bỏ qua
   */
  static async create({ recipientId, senderId = null, type, title, body = null, data = null }) {
    // 1. Không tự gửi thông báo cho chính mình
    if (!recipientId || recipientId === senderId) return null;

    // 2. Kiểm tra cài đặt thông báo của người nhận
    const settings = await UserNotificationSetting.findOne({ where: { user_id: recipientId } });
    if (settings && !NotificationService.isTypeEnabled(settings, type)) return null;

    // 3. Thay placeholder {sender}
    let finalTitle = title;
    if (title.includes('{sender}')) {
      let senderName = 'Ai đó';
      if (senderId) {
        const sender = await User.findByPk(senderId, { attributes: ['full_name'] });
        if (sender) senderName = sender.full_name;
      }
      finalTitle = title.replace('{sender}', senderName);
    }

    // 4. Lưu DB
    const notification = await Notification.create({
      recipient_id: recipientId,
      sender_id: senderId,
      type,
      title: finalTitle.slice(0, 255),
      body,
      data,
    });

    await NotificationService.publish(notification);
    return notification;
  }

  // Call only after the notification has committed.
  static async publish(notification) {
    const recipientId = notification.recipient_id;
    const detail = await NotificationService.getNotificationDetail(notification.notification_id);
    const payload = formatNotification(detail || notification);
    await filterPreviews([payload]);
    const delivered = NotificationService.emitToUser(recipientId, 'notification:new', payload);
    // Alias theo tài liệu Phase 7 (client có thể lắng nghe một trong hai event)
    NotificationService.emitToUser(recipientId, 'new_notification', payload);

    // Xóa cache unread-count trên Redis để người nhận cập nhật số đỏ ngay lập tức
    try {
      const { cache } = require('../../../config/redis');
      await cache.del(`cache:unread:${recipientId}`);
    } catch (_) {}

    NotificationService.logDelivery(notification.notification_id, 'IN_APP', delivered);

    // 6. Push notification (FCM/APNs) - chưa tích hợp provider, chỉ để điểm mở rộng
    // await NotificationService.sendPushNotification(recipientId, finalTitle, body, data);

    return notification;
  }

  /**
   * Fire-and-forget: không block response, không làm hỏng request chính nếu lỗi
   */
  static notify(payload) {
    NotificationService.create(payload).catch((error) => {
      console.error('[Notification] Không thể tạo thông báo:', error.message);
    });
  }

  /**
   * Gửi 1 thông báo cho nhiều người (VD: SYSTEM). Có tôn trọng settings.
   * @param {string[]} recipientIds
   * @param {object} payload - { senderId, type, title, body, data }
   * @returns {Promise<number>} số thông báo đã tạo
   */
  static async createBatch(recipientIds, { senderId = null, type = 'SYSTEM', title, body = null, data = null }) {
    const ids = [...new Set(recipientIds)].filter((id) => id && id !== senderId);
    if (ids.length === 0) return 0;

    const settings = await UserNotificationSetting.findAll({ where: { user_id: ids } });
    const settingByUser = new Map(settings.map((s) => [s.user_id, s]));
    const allowedIds = ids.filter((id) => {
      const setting = settingByUser.get(id);
      return !setting || NotificationService.isTypeEnabled(setting, type);
    });
    if (allowedIds.length === 0) return 0;

    const created = await Notification.bulkCreate(allowedIds.map((recipientId) => ({
      recipient_id: recipientId,
      sender_id: senderId,
      type,
      title: title.slice(0, 255),
      body,
      data,
    })));

    const payloads = created.map(formatNotification);
    await filterPreviews(payloads);
    payloads.forEach(payload => {
      const delivered = NotificationService.emitToUser(payload.recipient_id, 'notification:new', payload);
      NotificationService.emitToUser(payload.recipient_id, 'new_notification', payload);
      NotificationService.logDelivery(payload.notification_id, 'IN_APP', delivered);
    });
    return created.length;
  }

  /**
   * Notification kèm thông tin sender
   */
  static getNotificationDetail(notificationId) {
    return Notification.findByPk(notificationId, {
      include: [{ model: User, as: 'sender', attributes: SENDER_ATTRIBUTES }],
    });
  }

  /**
   * User có bật loại thông báo này không
   */
  static isTypeEnabled(settings, type) {
    const field = SETTING_BY_TYPE[type];
    return !(field && settings[field] === false);
  }

  /**
   * Emit event tới room cá nhân của user (room: `user:<userId>`)
   * @returns {boolean} true nếu emit thành công (Socket.IO sẵn sàng)
   */
  static emitToUser(userId, event, payload) {
    try {
      // Require lazy để tránh lỗi vòng lặp / khi Socket.IO chưa khởi tạo (script, test)
      const { getIO } = require('../../../sockets');
      getIO().to(`user:${userId}`).emit(event, payload);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Ghi notification_delivery_logs (fire-and-forget)
   */
  static logDelivery(notificationId, channel, success, errorMessage = null) {
    NotificationDeliveryLog.create({
      notification_id: notificationId,
      channel,
      status: success ? 'SENT' : 'PENDING',
      sent_at: success ? new Date() : null,
      error_message: errorMessage,
    }).catch((error) => {
      console.error('[Notification] Không thể ghi delivery log:', error.message);
    });
  }

  // ==================== DANH SÁCH ====================

  /**
   * Danh sách thông báo (offset pagination, lọc theo type) + unread_count
   */
  static async getNotifications(userId, { page, limit, offset, type, unreadOnly = false }) {
    const where = { recipient_id: userId };
    if (type && type !== 'all') where.type = type;
    if (unreadOnly) where.is_read = false;

    const [{ count, rows }, unreadCount] = await Promise.all([
      Notification.findAndCountAll({
        where,
        include: [{ model: User, as: 'sender', attributes: SENDER_ATTRIBUTES }],
        order: [['createdAt', 'DESC'], ['notification_id', 'DESC']],
        limit,
        offset,
      }),
      Notification.count({ where: { recipient_id: userId, is_read: false } }),
    ]);

    const items = rows.map(formatNotification);
    await filterPreviews(items);
    return {
      items,
      meta: { ...getPaginationMeta(page, limit, count), unread_count: unreadCount },
    };
  }

  static async getUnreadCount(userId) {
    const unreadCount = await Notification.count({ where: { recipient_id: userId, is_read: false } });
    return { unread_count: unreadCount };
  }

  // ==================== ĐÁNH DẤU ĐÃ ĐỌC ====================

  static async markAsRead(userId, notificationId) {
    const notification = await Notification.findByPk(notificationId);
    if (!notification || notification.recipient_id !== userId) {
      throw ApiError.notFound('Không tìm thấy thông báo');
    }
    if (!notification.is_read) await notification.update({ is_read: true });
    try { const { cache } = require('../../../config/redis'); await cache.del(`cache:unread:${userId}`); } catch (_) {}
    NotificationService.emitToUser(userId, 'notification_changed', { kind: 'read', notification_id: notificationId });
    const payload = formatNotification(notification);
    await filterPreviews([payload]);
    return payload;
  }

  static async markAllAsRead(userId) {
    const [updated] = await Notification.update(
      { is_read: true },
      { where: { recipient_id: userId, is_read: false } },
    );
    try { const { cache } = require('../../../config/redis'); await cache.del(`cache:unread:${userId}`); } catch (_) {}
    NotificationService.emitToUser(userId, 'notification_changed', { kind: 'read_all' });
    return { updated_count: updated };
  }

  /**
   * Dùng cho Socket (mark_notification_read): trả true nếu có cập nhật
   */
  static async markAsReadSilent(userId, notificationId) {
    const [updated] = await Notification.update(
      { is_read: true },
      { where: { notification_id: notificationId, recipient_id: userId, is_read: false } },
    );
    if (updated) {
      try { const { cache } = require('../../../config/redis'); await cache.del(`cache:unread:${userId}`); } catch (_) {}
      NotificationService.emitToUser(userId, 'notification_changed', { kind: 'read', notification_id: notificationId });
    }
    return updated > 0;
  }

  /**
   * Xóa 1 thông báo của mình
   */
  static async deleteNotification(userId, notificationId) {
    const deleted = await Notification.destroy({
      where: { notification_id: notificationId, recipient_id: userId },
    });
    if (!deleted) throw ApiError.notFound('Không tìm thấy thông báo');
    try { const { cache } = require('../../../config/redis'); await cache.del(`cache:unread:${userId}`); } catch (_) {}
    NotificationService.emitToUser(userId, 'notification_changed', { kind: 'delete', notification_id: notificationId });
  }

  // ==================== CÀI ĐẶT THÔNG BÁO ====================

  static async getSettings(userId) {
    const [settings] = await UserNotificationSetting.findOrCreate({
      where: { user_id: userId },
      defaults: { user_id: userId, ...DEFAULT_SETTINGS },
    });
    return NotificationService.formatSettings(settings);
  }

  /**
   * Partial update - chỉ cập nhật các field hợp lệ được gửi lên
   */
  static async updateSettings(userId, payload) {
    const [settings] = await UserNotificationSetting.findOrCreate({
      where: { user_id: userId },
      defaults: { user_id: userId, ...DEFAULT_SETTINGS },
    });

    const updateFields = {};
    SETTING_FIELDS.forEach((field) => {
      if (typeof payload[field] === 'boolean') updateFields[field] = payload[field];
    });
    if (Object.keys(updateFields).length > 0) await settings.update(updateFields);

    return NotificationService.formatSettings(settings);
  }

  static formatSettings(settings) {
    return SETTING_FIELDS.reduce((acc, field) => {
      acc[field] = settings[field];
      return acc;
    }, {});
  }

  // ==================== DEVICE TOKEN ====================

  static async registerDeviceToken(userId, { device_token: deviceToken, platform }) {
    const [token, created] = await UserDeviceToken.findOrCreate({
      where: { user_id: userId, device_token: deviceToken },
      defaults: { user_id: userId, device_token: deviceToken, platform, is_active: true },
    });

    if (!created && (!token.is_active || token.platform !== platform)) {
      await token.update({ is_active: true, platform });
    }

    // Token FCM thuộc về thiết bị -> vô hiệu hóa token này của các user khác (tránh gửi nhầm người)
    await UserDeviceToken.update(
      { is_active: false },
      { where: { device_token: deviceToken, user_id: { [Op.ne]: userId }, is_active: true } },
    );

    return {
      token_id: token.token_id,
      platform: token.platform,
      is_active: token.is_active,
      created,
    };
  }

  static async removeDeviceToken(userId, deviceToken) {
    const token = await UserDeviceToken.findOne({ where: { user_id: userId, device_token: deviceToken } });
    if (!token) throw ApiError.notFound('Không tìm thấy device token');
    await token.destroy();
  }
}

NotificationService.NOTIFICATION_TYPES = NOTIFICATION_TYPES;

module.exports = NotificationService;
