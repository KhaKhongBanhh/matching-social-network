# 🔔 PHASE 7: NOTIFICATION SYSTEM

> Xây dựng hệ thống thông báo realtime, cài đặt thông báo

---

## 📌 TỔNG QUAN

Phase này xây dựng hệ thống thông báo:
- Notification Service (tạo & phân phối thông báo khi có event)
- Danh sách thông báo (pagination)
- Realtime notification qua Socket.IO
- Cài đặt thông báo (bật/tắt từng loại)
- Device token cho push notification

### Database tables liên quan

| Schema | Table | Mục đích |
|---|---|---|
| `notification` | `notifications` | Thông báo (type, title, body, is_read) |
| `notification` | `user_notification_settings` | Cài đặt thông báo từng user |
| `notification` | `user_device_tokens` | Device token cho push notification |
| `notification` | `notification_delivery_logs` | Log gửi thông báo |

### Loại thông báo (notification types)

| Type | Trigger | Mô tả |
|---|---|---|
| `FRIEND_REQUEST` | Gửi lời mời kết bạn | "X đã gửi lời mời kết bạn" |
| `FRIEND_ACCEPT` | Chấp nhận lời mời | "X đã chấp nhận lời mời kết bạn" |
| `POST_LIKE` | Like bài viết | "X đã thích bài viết của bạn" |
| `POST_COMMENT` | Comment bài viết | "X đã bình luận bài viết của bạn" |
| `COMMENT_LIKE` | Like comment | "X đã thích bình luận của bạn" |
| `POST_SHARE` | Chia sẻ bài viết | "X đã chia sẻ bài viết của bạn" |
| `DATING_MATCH` | Match dating | "Bạn có một match mới!" |
| `MESSAGE` | Tin nhắn mới (offline) | "X đã gửi tin nhắn cho bạn" |
| `CALL` | Cuộc gọi nhỡ | "Bạn có cuộc gọi nhỡ từ X" |
| `SYSTEM` | Hệ thống | "Cập nhật điều khoản sử dụng" |

### Cấu trúc module

```
modules/notification/
├── config/
├── models/                    (đã tạo ở Phase 1)
├── controllers/
│   └── notification.controller.js
├── services/
│   └── notification.service.js     ← Service trung tâm
├── routes/
│   └── notification.routes.js
├── validators/
│   └── notification.validator.js
└── helpers/
    └── notification.helper.js

sockets/
├── index.js
├── message.socket.js
└── notification.socket.js         ← MỚI
```

---

## 📦 BƯỚC 7.1: NOTIFICATION SERVICE (TẠO & PHÂN PHỐI)

### Mục tiêu
Tạo một **Notification Service trung tâm** mà tất cả module khác gọi khi cần tạo thông báo.

### File `modules/notification/services/notification.service.js`

```javascript
const { models } = require('../../../utils/modelRegistry');
const { getIO } = require('../../../sockets');

const { Notification, UserNotificationSetting } = models;

class NotificationService {

  /**
   * Tạo và gửi notification
   * @param {Object} params
   * @param {string} params.recipientId - User ID người nhận
   * @param {string} params.senderId - User ID người gửi (null cho SYSTEM)
   * @param {string} params.type - Loại notification
   * @param {string} params.title - Tiêu đề
   * @param {string} params.body - Nội dung
   * @param {Object} params.data - Dữ liệu thêm (post_id, comment_id,...)
   */
  static async create({ recipientId, senderId, type, title, body, data = null }) {
    // 1. Không tạo notification cho chính mình
    if (recipientId === senderId) return null;

    // 2. Kiểm tra user notification settings
    const settings = await UserNotificationSetting.findOne({
      where: { user_id: recipientId },
    });

    if (settings) {
      // Map type -> setting field
      const settingMap = {
        'FRIEND_REQUEST': 'friend_requests',
        'FRIEND_ACCEPT': 'friend_requests',
        'POST_LIKE': 'post_likes',
        'POST_COMMENT': 'post_comments',
        'COMMENT_LIKE': 'post_comments',
        'POST_SHARE': 'post_likes',
        'DATING_MATCH': 'dating_matches',
        'MESSAGE': 'messages',
        'CALL': 'messages',
      };

      const settingField = settingMap[type];
      if (settingField && settings[settingField] === false) {
        return null; // User đã tắt loại notification này
      }
    }

    // 3. Tạo notification record trong DB
    const notification = await Notification.create({
      recipient_id: recipientId,
      sender_id: senderId,
      type,
      title,
      body,
      data,
      is_read: false,
    });

    // 4. Gửi realtime notification qua Socket.IO
    try {
      const io = getIO();
      const fullNotification = await this.getNotificationDetail(notification.notification_id);
      io.to(`user:${recipientId}`).emit('new_notification', fullNotification);
    } catch (error) {
      console.error('Failed to emit realtime notification:', error.message);
    }

    // 5. (Optional) Push notification qua FCM/APNs
    // await this.sendPushNotification(recipientId, title, body, data);

    // 6. Log delivery
    // await NotificationDeliveryLog.create({...});

    return notification;
  }

  /**
   * Tạo notification với thông tin đầy đủ (bao gồm sender info)
   */
  static async getNotificationDetail(notificationId) {
    return Notification.findByPk(notificationId, {
      include: [{
        model: models.User,
        as: 'sender',
        attributes: ['user_id', 'full_name', 'avatar_url'],
      }],
    });
  }

  /**
   * Batch create - gửi notification cho nhiều người
   * Ví dụ: Thông báo hệ thống cho tất cả user
   */
  static async createBatch(recipientIds, { senderId, type, title, body, data }) {
    const notifications = recipientIds.map((recipientId) => ({
      recipient_id: recipientId,
      sender_id: senderId,
      type,
      title,
      body,
      data,
      is_read: false,
    }));
    return Notification.bulkCreate(notifications);
  }
}

module.exports = NotificationService;
```

### Cách các module khác gọi Notification Service

```javascript
// Trong friend.service.js - khi gửi lời mời kết bạn
const NotificationService = require('../../notification/services/notification.service');

// Sau khi tạo friend_request
await NotificationService.create({
  recipientId: receiverId,
  senderId: senderId,
  type: 'FRIEND_REQUEST',
  title: 'Lời mời kết bạn',
  body: `${senderName} đã gửi lời mời kết bạn cho bạn`,
  data: { request_id: request.request_id, sender_id: senderId },
});
```

```javascript
// Trong post.service.js - khi like bài viết
await NotificationService.create({
  recipientId: post.user_id,
  senderId: userId,
  type: 'POST_LIKE',
  title: 'Lượt thích mới',
  body: `${userName} đã thích bài viết của bạn`,
  data: { post_id: postId, reaction_type: type },
});
```

```javascript
// Trong comment.service.js - khi comment
await NotificationService.create({
  recipientId: post.user_id,
  senderId: userId,
  type: 'POST_COMMENT',
  title: 'Bình luận mới',
  body: `${userName} đã bình luận bài viết của bạn`,
  data: { post_id: postId, comment_id: comment.comment_id },
});
```

### Danh sách đầy đủ các điểm tích hợp Notification

| Module | Action | Notification Type | Recipient |
|---|---|---|---|
| Friend | Gửi lời mời | `FRIEND_REQUEST` | Receiver |
| Friend | Chấp nhận lời mời | `FRIEND_ACCEPT` | Sender |
| Content | Like bài viết | `POST_LIKE` | Post owner |
| Content | Comment bài viết | `POST_COMMENT` | Post owner |
| Content | Reply comment | `POST_COMMENT` | Parent comment owner |
| Content | Like comment | `COMMENT_LIKE` | Comment owner |
| Content | Share bài viết | `POST_SHARE` | Post owner |
| Dating | Match thành công | `DATING_MATCH` | Cả 2 user |
| Conversation | Tin nhắn (user offline) | `MESSAGE` | Receiver |
| Conversation | Cuộc gọi nhỡ | `CALL` | Callee |

---

## 📦 BƯỚC 7.2: DANH SÁCH THÔNG BÁO (PAGINATION)

### API Endpoint

```
GET /api/v1/notifications?page=1&limit=20&type=all
```

Tham số `type`: `all`, `FRIEND_REQUEST`, `POST_LIKE`, `POST_COMMENT`, `DATING_MATCH`, `SYSTEM`,...

### Response (200 OK)

```json
{
  "success": true,
  "data": [
    {
      "notification_id": "uuid",
      "type": "POST_LIKE",
      "title": "Lượt thích mới",
      "body": "John đã thích bài viết của bạn",
      "data": { "post_id": "uuid", "reaction_type": "LIKE" },
      "is_read": false,
      "sender": {
        "user_id": "uuid",
        "full_name": "John Doe",
        "avatar_url": "..."
      },
      "created_at": "2026-10-13T..."
    }
  ],
  "meta": {
    "current_page": 1,
    "per_page": 20,
    "total_items": 45,
    "total_pages": 3,
    "has_next": true,
    "has_prev": false,
    "unread_count": 12
  }
}
```

### Business Logic

```javascript
const getNotifications = async (userId, { page, limit, type }) => {
  const whereClause = { recipient_id: userId };
  if (type && type !== 'all') {
    whereClause.type = type;
  }

  const { count, rows } = await Notification.findAndCountAll({
    where: whereClause,
    include: [{
      model: User,
      as: 'sender',
      attributes: ['user_id', 'full_name', 'avatar_url'],
    }],
    order: [['created_at', 'DESC']],
    limit,
    offset: (page - 1) * limit,
  });

  // Đếm unread
  const unreadCount = await Notification.count({
    where: { recipient_id: userId, is_read: false },
  });

  return { notifications: rows, total: count, unreadCount };
};
```

### API Endpoint - Đếm thông báo chưa đọc

```
GET /api/v1/notifications/unread-count
```

**Response:**
```json
{
  "success": true,
  "data": { "unread_count": 12 }
}
```

---

## 📦 BƯỚC 7.3: ĐÁNH DẤU ĐÃ ĐỌC

### API Endpoint - Đánh dấu 1 notification

```
PUT /api/v1/notifications/:notificationId/read
```

### Business Logic

```javascript
const notification = await Notification.findByPk(notificationId);
if (!notification || notification.recipient_id !== userId) {
  throw ApiError.notFound('Không tìm thấy thông báo');
}
await notification.update({ is_read: true });
```

### API Endpoint - Đánh dấu tất cả đã đọc

```
PUT /api/v1/notifications/read-all
```

### Business Logic

```javascript
await Notification.update(
  { is_read: true },
  { where: { recipient_id: userId, is_read: false } }
);
```

---

## 📦 BƯỚC 7.4: REALTIME NOTIFICATION (SOCKET.IO)

### File `sockets/notification.socket.js`

```javascript
module.exports = (io) => {
  io.on('connection', (socket) => {

    // User join room cá nhân để nhận notification
    socket.join(`user:${socket.userId}`);

    // Client xác nhận đã nhận notification
    socket.on('notification_received', async (data) => {
      const { notification_id } = data;
      // Optional: log delivery status
    });

    // Client đánh dấu đã đọc (realtime)
    socket.on('mark_notification_read', async (data) => {
      const { notification_id } = data;
      await Notification.update(
        { is_read: true },
        { where: { notification_id, recipient_id: socket.userId } }
      );
    });
  });
};
```

### Tích hợp vào `sockets/index.js`

```javascript
const messageSocket = require('./message.socket');
const notificationSocket = require('./notification.socket');

const initSocket = (server) => {
  // ... config ...

  io.on('connection', (socket) => {
    // Join user room
    socket.join(`user:${socket.userId}`);
  });

  // Register socket handlers
  messageSocket(io);
  notificationSocket(io);

  return io;
};
```

### Flow Realtime Notification

```
1. User A like bài viết của User B
2. Content Service gọi NotificationService.create()
3. NotificationService lưu DB + emit Socket.IO:
   io.to('user:B').emit('new_notification', notificationData)
4. Client B nhận event 'new_notification':
   - Hiển thị badge số thông báo
   - Hiển thị toast notification
   - Cập nhật danh sách thông báo nếu đang mở
```

---

## 📦 BƯỚC 7.5: CÀI ĐẶT THÔNG BÁO

### API Endpoint - Lấy cài đặt

```
GET /api/v1/notifications/settings
```

### Response (200 OK)

```json
{
  "success": true,
  "data": {
    "push_enabled": true,
    "email_enabled": false,
    "friend_requests": true,
    "messages": true,
    "post_likes": true,
    "post_comments": true,
    "dating_matches": true
  }
}
```

### API Endpoint - Cập nhật cài đặt

```
PUT /api/v1/notifications/settings
```

**Request Body (partial update):**
```json
{
  "post_likes": false,
  "email_enabled": true
}
```

### Business Logic

```javascript
// Tìm hoặc tạo settings mặc định
const [settings, created] = await UserNotificationSetting.findOrCreate({
  where: { user_id: userId },
  defaults: {
    user_id: userId,
    push_enabled: true,
    email_enabled: true,
    friend_requests: true,
    messages: true,
    post_likes: true,
    post_comments: true,
    dating_matches: true,
  },
});

// Cập nhật chỉ các fields được gửi
await settings.update(updateFields);
```

---

## 📦 BƯỚC 7.6: DEVICE TOKEN (PUSH NOTIFICATION)

### API Endpoint - Đăng ký device token

```
POST /api/v1/notifications/device-tokens
```

**Request Body:**
```json
{
  "device_token": "firebase-cloud-messaging-token-string",
  "platform": "WEB"
}
```

### Business Logic

```javascript
// Tìm hoặc tạo device token
const [token, created] = await UserDeviceToken.findOrCreate({
  where: { user_id: userId, device_token: deviceToken },
  defaults: {
    user_id: userId,
    device_token: deviceToken,
    platform: platform,
    is_active: true,
  },
});

if (!created && !token.is_active) {
  await token.update({ is_active: true });
}
```

### API Endpoint - Xóa device token (khi logout)

```
DELETE /api/v1/notifications/device-tokens
```

**Request Body:**
```json
{
  "device_token": "firebase-cloud-messaging-token-string"
}
```

---

## 📦 TỔNG HỢP API ENDPOINTS - PHASE 7

### Notification Routes (`/api/v1/notifications`)

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| GET | `/` | ✅ | Danh sách thông báo (pagination, filter) |
| GET | `/unread-count` | ✅ | Đếm thông báo chưa đọc |
| PUT | `/:notificationId/read` | ✅ | Đánh dấu 1 notification đã đọc |
| PUT | `/read-all` | ✅ | Đánh dấu tất cả đã đọc |
| GET | `/settings` | ✅ | Lấy cài đặt thông báo |
| PUT | `/settings` | ✅ | Cập nhật cài đặt thông báo |
| POST | `/device-tokens` | ✅ | Đăng ký device token |
| DELETE | `/device-tokens` | ✅ | Xóa device token |

### Socket Events

| Event | Direction | Mô tả |
|---|---|---|
| `new_notification` | Server → Client | Notification mới |
| `notification_received` | Client → Server | Client xác nhận đã nhận |
| `mark_notification_read` | Client → Server | Đánh dấu đã đọc (realtime) |

---

## ✅ CHECKLIST PHASE 7

- [ ] NotificationService.create() hoạt động từ tất cả module
- [ ] Notification không tạo khi user tắt loại đó trong settings
- [ ] Notification không tạo cho chính mình
- [ ] Danh sách thông báo có pagination, filter theo type
- [ ] Unread count API hoạt động
- [ ] Đánh dấu 1 / tất cả đã đọc hoạt động
- [ ] Realtime notification qua Socket.IO hoạt động
- [ ] Cài đặt thông báo CRUD hoạt động
- [ ] Device token đăng ký/xóa hoạt động
- [ ] Tích hợp notification vào: friend request, accept, like, comment, share, dating match
