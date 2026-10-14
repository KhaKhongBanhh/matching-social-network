# 💬 PHASE 5: CONVERSATION SYSTEM

> Xây dựng hệ thống tin nhắn realtime, file attachment, call log

---

## 📌 TỔNG QUAN

Phase này xây dựng hệ thống nhắn tin:
- Tạo/Lấy danh sách conversation (hộp thoại)
- Gửi/Nhận tin nhắn realtime qua Socket.IO
- Gửi hình ảnh/file trong tin nhắn
- Tin nhắn đang chờ (message request - chưa kết bạn)
- Read receipts (đánh dấu đã đọc)
- Xóa đoạn chat
- Call logs (nhật ký cuộc gọi)

### Database tables liên quan

| Schema | Table | Mục đích |
|---|---|---|
| `conversation` | `conversations` | Hội thoại (DIRECT/GROUP) |
| `conversation` | `conversation_members` | Thành viên trong hội thoại |
| `conversation` | `messages` | Tin nhắn (TEXT/IMAGE/VIDEO/FILE/AUDIO/SYSTEM) |
| `conversation` | `message_read_receipts` | Trạng thái đã đọc |
| `conversation` | `message_attachments` | File đính kèm tin nhắn |
| `conversation` | `call_logs` | Nhật ký cuộc gọi (AUDIO/VIDEO) |
| `conversation` | `call_participants` | Người tham gia cuộc gọi |

### Cấu trúc module

```
modules/conversation/
├── config/
├── models/                    (đã tạo ở Phase 1)
├── controllers/
│   ├── conversation.controller.js
│   ├── message.controller.js
│   └── call.controller.js
├── services/
│   ├── conversation.service.js
│   ├── message.service.js
│   └── call.service.js
├── routes/
│   ├── conversation.routes.js
│   └── call.routes.js
├── validators/
│   └── conversation.validator.js
└── helpers/
    └── conversation.helper.js

sockets/
├── index.js                   (đã có từ Phase 1)
├── message.socket.js          (MỚI - xử lý realtime message)
└── call.socket.js             (MỚI - xử lý signaling)
```

---

## 📦 BƯỚC 5.1: TẠO / LẤY DANH SÁCH CONVERSATION

### API Endpoint - Tạo Conversation

```
POST /api/v1/conversations
```

**Request Body (DIRECT - chat 1:1):**
```json
{
  "type": "DIRECT",
  "participant_id": "user-uuid"
}
```

**Request Body (GROUP):**
```json
{
  "type": "GROUP",
  "name": "Nhóm bạn thân",
  "participant_ids": ["user-uuid-1", "user-uuid-2", "user-uuid-3"]
}
```

### Response (201 Created)

```json
{
  "success": true,
  "data": {
    "conversation_id": "uuid",
    "type": "DIRECT",
    "name": null,
    "members": [
      { "user_id": "uuid", "full_name": "John", "avatar_url": "...", "role": "MEMBER" },
      { "user_id": "uuid", "full_name": "Jane", "avatar_url": "...", "role": "MEMBER" }
    ],
    "created_at": "..."
  }
}
```

### Business Logic (conversation.service.js)

#### Tạo DIRECT conversation:

1. **Kiểm tra participant_id tồn tại**
2. **Kiểm tra block status** (nếu bị block: không cho tạo)
3. **Kiểm tra đã có DIRECT conversation chưa**:
   ```javascript
   // Tìm conversation DIRECT giữa 2 user
   const existing = await Conversation.findOne({
     where: { type: 'DIRECT' },
     include: [{
       model: ConversationMember,
       as: 'members',
       where: {
         user_id: { [Op.in]: [userId, participantId] },
       },
       attributes: ['user_id'],
     }],
     group: ['Conversation.conversation_id'],
     having: sequelize.literal('COUNT(DISTINCT "members"."user_id") = 2'),
   });
   if (existing) return existing; // Trả về conversation cũ
   ```
4. **Nếu chưa có**: Transaction tạo conversation + 2 members:
   ```javascript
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
     return conversation;
   } catch (error) {
     await transaction.rollback();
     throw error;
   }
   ```

#### Tạo GROUP conversation:

1. Validate: `participant_ids` phải có ít nhất 2 người (tổng ít nhất 3 kể cả creator)
2. Kiểm tra tất cả participants tồn tại
3. Tạo conversation + members (creator có role = ADMIN)

### API Endpoint - Danh sách Conversations

```
GET /api/v1/conversations?page=1&limit=20
```

### Response (200 OK)

```json
{
  "success": true,
  "data": [
    {
      "conversation_id": "uuid",
      "type": "DIRECT",
      "name": null,
      "avatar_url": null,
      "other_member": {
        "user_id": "uuid",
        "full_name": "Jane Doe",
        "avatar_url": "..."
      },
      "last_message": {
        "message_id": "uuid",
        "content": "Hey, how are you?",
        "type": "TEXT",
        "sender_id": "uuid",
        "created_at": "..."
      },
      "unread_count": 3,
      "is_message_request": false,
      "updated_at": "..."
    }
  ],
  "meta": { ... }
}
```

### Business Logic

1. **Query conversations** của user:
   ```javascript
   const conversations = await ConversationMember.findAll({
     where: { user_id: userId },
     include: [{
       model: Conversation,
       as: 'conversation',
       include: [{
         model: ConversationMember,
         as: 'members',
         include: [{ model: User, as: 'user', attributes: [...] }],
       }],
     }],
     order: [[{ model: Conversation, as: 'conversation' }, 'updated_at', 'DESC']],
   });
   ```

2. **Với mỗi conversation**:
   - Lấy last_message (message mới nhất)
   - Đếm unread_count (messages chưa có read_receipt)
   - Nếu DIRECT: lấy `other_member` info
   - Kiểm tra `is_message_request` (xem bên dưới bước 5.4)

3. **Sắp xếp** theo thời gian message mới nhất

---

## 📦 BƯỚC 5.2: GỬI / NHẬN TIN NHẮN REALTIME (SOCKET.IO)

### Kiến trúc Realtime Message

```
Client A  ──── Socket.IO ────  Server  ──── Socket.IO ────  Client B
   │                              │                             │
   │  emit('send_message')        │                             │
   │  ─────────────────────────►  │                             │
   │                              │  1. Validate                │
   │                              │  2. Save to DB              │
   │                              │  3. Emit to room            │
   │                              │  ────────────────────────►  │
   │                              │                             │
   │  ◄────────────────────────   │  emit('new_message')        │
   │  emit('message_sent')        │                             │
```

### Socket Events

#### File `sockets/message.socket.js`

```javascript
module.exports = (io) => {
  io.on('connection', (socket) => {

    // ===== JOIN CONVERSATIONS =====
    socket.on('join_conversations', async () => {
      // Lấy tất cả conversation IDs của user
      const memberships = await ConversationMember.findAll({
        where: { user_id: socket.userId },
        attributes: ['conversation_id'],
      });
      memberships.forEach((m) => {
        socket.join(`conversation:${m.conversation_id}`);
      });
    });

    // ===== SEND MESSAGE =====
    socket.on('send_message', async (data, callback) => {
      try {
        const { conversation_id, content, type = 'TEXT' } = data;

        // 1. Validate: user là member của conversation
        const membership = await ConversationMember.findOne({
          where: { conversation_id, user_id: socket.userId },
        });
        if (!membership) {
          return callback({ error: 'Not a member of this conversation' });
        }

        // 2. Kiểm tra block status (cho DIRECT conversation)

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
          { where: { conversation_id } }
        );

        // 5. Populate sender info
        const fullMessage = await Message.findByPk(message.message_id, {
          include: [{
            model: User,
            as: 'sender',
            attributes: ['user_id', 'full_name', 'avatar_url'],
          }],
        });

        // 6. Emit to all members in conversation room
        io.to(`conversation:${conversation_id}`).emit('new_message', fullMessage);

        // 7. Callback success to sender
        callback({ success: true, data: fullMessage });

        // 8. Tạo notification cho offline members

      } catch (error) {
        callback({ error: error.message });
      }
    });

    // ===== TYPING INDICATOR =====
    socket.on('typing_start', (data) => {
      socket.to(`conversation:${data.conversation_id}`).emit('user_typing', {
        conversation_id: data.conversation_id,
        user_id: socket.userId,
      });
    });

    socket.on('typing_stop', (data) => {
      socket.to(`conversation:${data.conversation_id}`).emit('user_stop_typing', {
        conversation_id: data.conversation_id,
        user_id: socket.userId,
      });
    });

    // ===== MARK AS READ =====
    socket.on('mark_read', async (data) => {
      const { conversation_id, message_id } = data;

      // Tạo read receipt
      await MessageReadReceipt.findOrCreate({
        where: { message_id, user_id: socket.userId },
        defaults: { message_id, user_id: socket.userId },
      });

      // Notify sender
      socket.to(`conversation:${conversation_id}`).emit('message_read', {
        conversation_id,
        message_id,
        reader_id: socket.userId,
        read_at: new Date(),
      });
    });
  });
};
```

### API Endpoint - Danh sách Messages (REST - cho lúc load history)

```
GET /api/v1/conversations/:conversationId/messages?cursor=<message_id>&limit=30
```

### Response (200 OK)

```json
{
  "success": true,
  "data": [
    {
      "message_id": "uuid",
      "content": "Hello!",
      "type": "TEXT",
      "sender": {
        "user_id": "uuid",
        "full_name": "John",
        "avatar_url": "..."
      },
      "attachments": [],
      "is_deleted": false,
      "created_at": "..."
    }
  ],
  "meta": {
    "has_more": true,
    "next_cursor": "oldest-message-uuid"
  }
}
```

### Business Logic

1. **Kiểm tra user là member** của conversation
2. **Cursor-based pagination** (lấy messages cũ hơn cursor):
   ```javascript
   const whereClause = {
     conversation_id: conversationId,
   };
   if (cursor) {
     const cursorMessage = await Message.findByPk(cursor);
     if (cursorMessage) {
       whereClause.created_at = { [Op.lt]: cursorMessage.created_at };
     }
   }

   const messages = await Message.findAll({
     where: whereClause,
     include: [
       { model: User, as: 'sender', attributes: [...] },
       { model: MessageAttachment, as: 'attachments' },
     ],
     order: [['created_at', 'DESC']],
     limit: limit + 1,
   });
   ```
3. **Reverse order** trước khi trả (để hiển thị đúng thứ tự cũ -> mới)

---

## 📦 BƯỚC 5.3: GỬI HÌNH ẢNH / FILE TRONG TIN NHẮN

### API Endpoint

```
POST /api/v1/conversations/:conversationId/messages/media
Content-Type: multipart/form-data
```

| Field | Type | Required | Mô tả |
|---|---|---|---|
| `files` | file[] | ✅ | Files đính kèm (tối đa 5) |
| `content` | text | ❌ | Caption cho media |

### Business Logic

1. **Upload files** -> Lấy URLs
2. **Xác định message type**:
   - Nếu tất cả là image -> type = 'IMAGE'
   - Nếu có video -> type = 'VIDEO'
   - Nếu có file khác -> type = 'FILE'
3. **Tạo message** + **tạo message_attachments**:
   ```javascript
   const transaction = await sequelize.transaction();
   try {
     const message = await Message.create({
       conversation_id: conversationId,
       sender_id: userId,
       content: content || null,
       type: messageType,
     }, { transaction });

     const attachments = files.map((file) => ({
       message_id: message.message_id,
       url: file.url,
       file_name: file.originalname,
       file_size: file.size,
       mime_type: file.mimetype,
     }));
     await MessageAttachment.bulkCreate(attachments, { transaction });

     await transaction.commit();
   } catch (error) {
     await transaction.rollback();
     throw error;
   }
   ```
4. **Emit qua Socket.IO** (tương tự text message)

### API Endpoint - Xem media trong conversation

```
GET /api/v1/conversations/:conversationId/media?page=1&limit=20
```

**Business Logic:**
- Query message_attachments WHERE message.conversation_id = conversationId
- Filter theo mime_type (nếu cần: chỉ ảnh, chỉ video,...)
- Pagination

---

## 📦 BƯỚC 5.4: TIN NHẮN ĐANG CHỜ (MESSAGE REQUEST)

### Khái niệm
Khi một user **chưa kết bạn** gửi tin nhắn cho user khác, tin nhắn sẽ nằm trong **hàng chờ** (message request). Người nhận phải **chấp nhận** mới thấy tin nhắn.

### Business Logic

1. **Khi tạo DIRECT conversation** (hoặc gửi tin nhắn đầu tiên):
   - Kiểm tra friendship:
     ```javascript
     const isFriend = await areFriends(userId, participantId);
     ```
   - Nếu **chưa phải bạn bè**: Đánh dấu conversation là message_request

2. **Cách đánh dấu**: Thêm trường phụ hoặc dùng logic:
   - **Cách 1**: Thêm cột `is_accepted` vào `conversation_members` (cần migration)
   - **Cách 2**: Logic check - nếu DIRECT conversation + 2 user chưa bạn bè + chưa có message từ cả 2 bên -> là message request

3. **Danh sách conversation**: Phân biệt `is_message_request` trong response

### API Endpoint - Danh sách Message Requests

```
GET /api/v1/conversations/requests?page=1&limit=20
```

### API Endpoint - Chấp nhận Message Request

```
PUT /api/v1/conversations/:conversationId/accept
```

### API Endpoint - Từ chối Message Request

```
DELETE /api/v1/conversations/:conversationId/reject
```

---

## 📦 BƯỚC 5.5: READ RECEIPTS & XÓA ĐOẠN CHAT

### Đánh dấu đã đọc

Đã triển khai ở bước 5.2 qua Socket event `mark_read`.

Cũng có REST API fallback:

```
POST /api/v1/conversations/:conversationId/read
```

**Business Logic:**
- Tạo read_receipt cho message mới nhất
- (Hoặc mark tất cả messages chưa đọc)

### Xóa đoạn chat

```
DELETE /api/v1/conversations/:conversationId/messages
```

**Business Logic:**
- **Chỉ xóa cho mình** (không ảnh hưởng người khác)
- Cách triển khai: Lưu `cleared_at` timestamp cho user trong conversation_members
- Khi load messages: chỉ load messages có `created_at > cleared_at`

> **Lưu ý**: Cần thêm cột `cleared_at` vào bảng `conversation_members` (migration mới)

---

## 📦 BƯỚC 5.6: CALL LOGS

### API Endpoint - Tạo Call Log

```
POST /api/v1/conversations/:conversationId/calls
```

**Request Body:**
```json
{
  "type": "VIDEO",
  "participant_ids": ["user-uuid-1"]
}
```

### Business Logic

1. Tạo call_log record
2. Tạo call_participants
3. Emit socket event `incoming_call` cho participants

### API Endpoint - Cập nhật Call Status

```
PUT /api/v1/calls/:callId
```

**Request Body:**
```json
{
  "status": "ANSWERED",
  "started_at": "2026-10-13T..."
}
```

### API Endpoint - Kết thúc Call

```
PUT /api/v1/calls/:callId/end
```

**Business Logic:**
- Cập nhật `status = 'ENDED'`, `ended_at`, tính `duration_seconds`

### API Endpoint - Lịch sử cuộc gọi

```
GET /api/v1/conversations/:conversationId/calls?page=1&limit=20
```

---

## 📦 TỔNG HỢP API ENDPOINTS - PHASE 5

### Conversation Routes (`/api/v1/conversations`)

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| POST | `/` | ✅ | Tạo conversation |
| GET | `/` | ✅ | Danh sách conversations |
| GET | `/requests` | ✅ | Danh sách message requests |
| GET | `/:id` | ✅ | Chi tiết conversation |
| PUT | `/:id/accept` | ✅ | Chấp nhận message request |
| DELETE | `/:id/reject` | ✅ | Từ chối message request |
| GET | `/:id/messages` | ✅ | Lịch sử tin nhắn (lazy fetch) |
| POST | `/:id/messages/media` | ✅ | Gửi media qua REST |
| POST | `/:id/read` | ✅ | Đánh dấu đã đọc |
| DELETE | `/:id/messages` | ✅ | Xóa đoạn chat (cho mình) |
| GET | `/:id/media` | ✅ | Media trong conversation |
| GET | `/:id/calls` | ✅ | Lịch sử cuộc gọi |
| POST | `/:id/calls` | ✅ | Tạo call log |

### Call Routes (`/api/v1/calls`)

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| PUT | `/:callId` | ✅ | Cập nhật call status |
| PUT | `/:callId/end` | ✅ | Kết thúc call |

### Socket Events

| Event | Direction | Mô tả |
|---|---|---|
| `join_conversations` | Client → Server | Join tất cả conversation rooms |
| `send_message` | Client → Server | Gửi tin nhắn |
| `new_message` | Server → Client | Tin nhắn mới |
| `typing_start` | Client → Server | Đang gõ |
| `typing_stop` | Client → Server | Ngừng gõ |
| `user_typing` | Server → Client | User đang gõ |
| `user_stop_typing` | Server → Client | User ngừng gõ |
| `mark_read` | Client → Server | Đánh dấu đã đọc |
| `message_read` | Server → Client | Tin nhắn đã được đọc |
| `incoming_call` | Server → Client | Cuộc gọi đến |

---

## ✅ CHECKLIST PHASE 5

- [ ] Tạo DIRECT conversation (kiểm tra trùng lặp)
- [ ] Tạo GROUP conversation
- [ ] Danh sách conversations có last_message, unread_count
- [ ] Gửi/nhận tin nhắn text realtime qua Socket.IO
- [ ] Gửi media/file qua REST, emit qua Socket
- [ ] Load lịch sử tin nhắn với cursor-based pagination
- [ ] Message request flow hoạt động (chưa bạn bè)
- [ ] Read receipts hoạt động
- [ ] Xóa đoạn chat (cho mình) hoạt động
- [ ] Call log CRUD hoạt động
- [ ] Typing indicator hoạt động
- [ ] Block check: không cho gửi tin nếu bị chặn
- [ ] Socket authentication hoạt động
