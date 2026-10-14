# 👥 PHASE 3: FRIEND SYSTEM

> Xây dựng hệ thống kết bạn, chặn người dùng

---

## 📌 TỔNG QUAN

Phase này xây dựng toàn bộ hệ thống bạn bè:
- Gửi/Chấp nhận/Từ chối/Hủy lời mời kết bạn
- Danh sách bạn bè (pagination)
- Hủy kết bạn
- Chặn/Bỏ chặn người dùng
- Danh sách người bị chặn

### Database tables liên quan

| Schema | Table | Mục đích |
|---|---|---|
| `friend` | `friend_requests` | Lưu lời mời kết bạn (PENDING/ACCEPTED/REJECTED/CANCELLED) |
| `friend` | `friendships` | Lưu quan hệ bạn bè đã xác nhận (user_id_1, user_id_2) |
| `friend` | `user_blocks` | Lưu quan hệ chặn (blocker_id, blocked_id) |

### Cấu trúc module

```
modules/friend/
├── config/
├── models/          (đã tạo ở Phase 1)
├── controllers/
│   └── friend.controller.js
├── services/
│   └── friend.service.js
├── routes/
│   └── friend.routes.js
├── validators/
│   └── friend.validator.js
└── helpers/
    └── friend.helper.js
```

---

## 📦 BƯỚC 3.1: GỬI LỜI MỜI KẾT BẠN

### API Endpoint

```
POST /api/v1/friends/requests
```

**Headers:** `Authorization: Bearer <access_token>`

### Request Body

```json
{
  "receiver_id": "user-uuid-string",
  "message": "Hi, tôi muốn kết bạn với bạn!"
}
```

### Response (201 Created)

```json
{
  "success": true,
  "message": "Đã gửi lời mời kết bạn.",
  "data": {
    "request_id": "uuid",
    "sender_id": "uuid",
    "receiver_id": "uuid",
    "status": "PENDING",
    "message": "Hi, tôi muốn kết bạn với bạn!",
    "created_at": "2026-10-13T..."
  }
}
```

### Business Logic (friend.service.js)

1. **Lấy sender_id** từ `req.user.userId`

2. **Kiểm tra receiver_id tồn tại** trong bảng `users`:
   ```javascript
   const receiver = await User.findByPk(receiverId);
   if (!receiver) throw ApiError.notFound('Không tìm thấy người dùng');
   ```

3. **Kiểm tra không tự gửi cho mình**:
   ```javascript
   if (senderId === receiverId) throw ApiError.badRequest('Không thể kết bạn với chính mình');
   ```

4. **Kiểm tra block status** (cả 2 chiều):
   ```javascript
   const isBlocked = await UserBlock.findOne({
     where: {
       [Op.or]: [
         { blocker_id: senderId, blocked_id: receiverId },
         { blocker_id: receiverId, blocked_id: senderId },
       ],
     },
   });
   if (isBlocked) throw ApiError.badRequest('Không thể gửi lời mời kết bạn');
   ```

5. **Kiểm tra đã là bạn bè chưa**:
   ```javascript
   const existingFriendship = await Friendship.findOne({
     where: {
       [Op.or]: [
         { user_id_1: senderId, user_id_2: receiverId },
         { user_id_1: receiverId, user_id_2: senderId },
       ],
     },
   });
   if (existingFriendship) throw ApiError.conflict('Hai bạn đã là bạn bè');
   ```

6. **Kiểm tra đã có lời mời PENDING chưa** (cả 2 chiều):
   ```javascript
   const existingRequest = await FriendRequest.findOne({
     where: {
       status: 'PENDING',
       [Op.or]: [
         { sender_id: senderId, receiver_id: receiverId },
         { sender_id: receiverId, receiver_id: senderId },
       ],
     },
   });
   if (existingRequest) {
     if (existingRequest.sender_id === receiverId) {
       // Người kia đã gửi trước -> auto accept
       throw ApiError.conflict('Người này đã gửi lời mời cho bạn, hãy chấp nhận lời mời');
     }
     throw ApiError.conflict('Lời mời kết bạn đã được gửi trước đó');
   }
   ```

7. **Tạo friend_request**:
   ```javascript
   const request = await FriendRequest.create({
     sender_id: senderId,
     receiver_id: receiverId,
     status: 'PENDING',
     message: message || null,
   });
   ```

8. **Tạo notification** cho receiver (gọi notification service)

9. **Trả response**

---

## 📦 BƯỚC 3.2: CHẤP NHẬN / TỪ CHỐI LỜI MỜI KẾT BẠN

### API Endpoint - Chấp nhận

```
PUT /api/v1/friends/requests/:requestId/accept
```

### Response (200 OK)

```json
{
  "success": true,
  "message": "Đã chấp nhận lời mời kết bạn.",
  "data": {
    "friendship_id": "uuid",
    "user_id_1": "uuid",
    "user_id_2": "uuid"
  }
}
```

### Business Logic (Accept)

1. **Tìm friend_request** theo `requestId`:
   ```javascript
   const request = await FriendRequest.findByPk(requestId);
   ```

2. **Kiểm tra request tồn tại và status = PENDING**

3. **Kiểm tra người chấp nhận phải là receiver**:
   ```javascript
   if (request.receiver_id !== req.user.userId) {
     throw ApiError.forbidden('Bạn không có quyền thao tác');
   }
   ```

4. **Transaction**: Cập nhật request + tạo friendship
   ```javascript
   const transaction = await sequelize.transaction();
   try {
     // Cập nhật status
     await request.update({ status: 'ACCEPTED' }, { transaction });

     // Tạo friendship (luôn lưu user_id nhỏ hơn ở user_id_1 để dễ query)
     const [id1, id2] = [request.sender_id, request.receiver_id].sort();
     const friendship = await Friendship.create({
       user_id_1: id1,
       user_id_2: id2,
     }, { transaction });

     await transaction.commit();
     return friendship;
   } catch (error) {
     await transaction.rollback();
     throw error;
   }
   ```

5. **Tạo notification** cho sender (thông báo lời mời đã được chấp nhận)

### API Endpoint - Từ chối

```
PUT /api/v1/friends/requests/:requestId/reject
```

### Business Logic (Reject)

1. Tìm request, kiểm tra quyền (phải là receiver)
2. Cập nhật `status = 'REJECTED'`
3. Không tạo notification

---

## 📦 BƯỚC 3.3: HỦY LỜI MỜI ĐÃ GỬI

### API Endpoint

```
PUT /api/v1/friends/requests/:requestId/cancel
```

### Business Logic

1. Tìm request, kiểm tra **phải là sender**
2. Kiểm tra `status = 'PENDING'`
3. Cập nhật `status = 'CANCELLED'`

---

## 📦 BƯỚC 3.4: DANH SÁCH LỜI MỜI KẾT BẠN ĐÃ NHẬN

### API Endpoint

```
GET /api/v1/friends/requests/received?page=1&limit=20
```

### Response (200 OK)

```json
{
  "success": true,
  "data": [
    {
      "request_id": "uuid",
      "sender": {
        "user_id": "uuid",
        "full_name": "Jane Doe",
        "avatar_url": "https://..."
      },
      "message": "Hi, tôi muốn kết bạn!",
      "created_at": "2026-10-13T..."
    }
  ],
  "meta": {
    "current_page": 1,
    "per_page": 20,
    "total_items": 5,
    "total_pages": 1,
    "has_next": false,
    "has_prev": false
  }
}
```

### Business Logic

1. Lấy `receiver_id = req.user.userId`
2. Query friend_requests với `status = 'PENDING'`, JOIN bảng `users` để lấy info sender
3. Áp dụng pagination
4. Sắp xếp theo `created_at DESC` (mới nhất trước)

### API Endpoint - Danh sách lời mời đã gửi

```
GET /api/v1/friends/requests/sent?page=1&limit=20
```

Tương tự nhưng filter theo `sender_id = req.user.userId`

---

## 📦 BƯỚC 3.5: DANH SÁCH BẠN BÈ

### API Endpoint

```
GET /api/v1/friends?page=1&limit=20&search=john
```

### Response (200 OK)

```json
{
  "success": true,
  "data": [
    {
      "friendship_id": "uuid",
      "friend": {
        "user_id": "uuid",
        "full_name": "John Doe",
        "avatar_url": "https://...",
        "bio": "Hello"
      },
      "created_at": "2026-10-13T..."
    }
  ],
  "meta": {
    "current_page": 1,
    "per_page": 20,
    "total_items": 50,
    "total_pages": 3,
    "has_next": true,
    "has_prev": false
  }
}
```

### Business Logic

1. Lấy `userId = req.user.userId`
2. Query friendships WHERE `user_id_1 = userId OR user_id_2 = userId`
3. JOIN bảng `users` để lấy info của friend (người còn lại)
4. Nếu có `search` param: filter theo `full_name ILIKE '%search%'`
5. Áp dụng pagination
6. Sắp xếp theo `full_name ASC` hoặc `created_at DESC`

```javascript
// Cách query để lấy danh sách bạn bè
const friends = await Friendship.findAndCountAll({
  where: {
    [Op.or]: [
      { user_id_1: userId },
      { user_id_2: userId },
    ],
  },
  include: [
    {
      model: User,
      as: 'user1',
      attributes: ['user_id', 'full_name', 'avatar_url', 'bio'],
    },
    {
      model: User,
      as: 'user2',
      attributes: ['user_id', 'full_name', 'avatar_url', 'bio'],
    },
  ],
  limit,
  offset,
  order: [['created_at', 'DESC']],
});

// Map để lấy đúng friend (người không phải mình)
const result = friends.rows.map((f) => ({
  friendship_id: f.friendship_id,
  friend: f.user_id_1 === userId ? f.user2 : f.user1,
  created_at: f.created_at,
}));
```

### API Endpoint - Danh sách bạn bè của user khác

```
GET /api/v1/friends/users/:userId?page=1&limit=20
```

**Business Logic thêm:**
- Kiểm tra privacy_level của user target
- Nếu PRIVATE: chỉ chính user đó mới xem được
- Nếu FRIENDS: chỉ bạn bè mới xem được

---

## 📦 BƯỚC 3.6: HỦY KẾT BẠN

### API Endpoint

```
DELETE /api/v1/friends/:friendshipId
```

### Response (200 OK)

```json
{
  "success": true,
  "message": "Đã hủy kết bạn."
}
```

### Business Logic

1. Tìm friendship theo `friendshipId`
2. Kiểm tra quyền: `user_id_1 === userId || user_id_2 === userId`
3. Xóa friendship record (hard delete)
4. **(Optional)** Xóa các friend_request liên quan

---

## 📦 BƯỚC 3.7: CHẶN NGƯỜI DÙNG

### API Endpoint

```
POST /api/v1/friends/block
```

### Request Body

```json
{
  "blocked_id": "user-uuid-string"
}
```

### Response (201 Created)

```json
{
  "success": true,
  "message": "Đã chặn người dùng."
}
```

### Business Logic

1. Kiểm tra `blocked_id` tồn tại
2. Kiểm tra không tự chặn mình
3. Kiểm tra chưa chặn trước đó:
   ```javascript
   const existing = await UserBlock.findOne({
     where: { blocker_id: userId, blocked_id: blockedId },
   });
   if (existing) throw ApiError.conflict('Đã chặn người dùng này trước đó');
   ```
4. **Transaction**:
   - Tạo user_block record
   - **Tự động xóa friendship** nếu đang là bạn bè:
     ```javascript
     await Friendship.destroy({
       where: {
         [Op.or]: [
           { user_id_1: userId, user_id_2: blockedId },
           { user_id_1: blockedId, user_id_2: userId },
         ],
       },
       transaction,
     });
     ```
   - **Tự động hủy friend_request PENDING** (cả 2 chiều):
     ```javascript
     await FriendRequest.update(
       { status: 'CANCELLED' },
       {
         where: {
           status: 'PENDING',
           [Op.or]: [
             { sender_id: userId, receiver_id: blockedId },
             { sender_id: blockedId, receiver_id: userId },
           ],
         },
         transaction,
       }
     );
     ```

---

## 📦 BƯỚC 3.8: BỎ CHẶN NGƯỜI DÙNG

### API Endpoint

```
DELETE /api/v1/friends/block/:blockedId
```

### Business Logic

1. Tìm user_block record
2. Kiểm tra quyền (blocker_id === userId)
3. Xóa record (hard delete)

---

## 📦 BƯỚC 3.9: DANH SÁCH NGƯỜI BỊ CHẶN

### API Endpoint

```
GET /api/v1/friends/blocked?page=1&limit=20
```

### Response (200 OK)

```json
{
  "success": true,
  "data": [
    {
      "block_id": "uuid",
      "blocked_user": {
        "user_id": "uuid",
        "full_name": "Blocked User",
        "avatar_url": "https://..."
      },
      "created_at": "2026-10-13T..."
    }
  ],
  "meta": { ... }
}
```

### Business Logic

1. Query user_blocks WHERE `blocker_id = userId`
2. JOIN bảng `users` để lấy info
3. Pagination

---

## 📦 HELPER FUNCTIONS (friend.helper.js)

```javascript
/**
 * Kiểm tra 2 user có phải bạn bè không
 * @param {string} userId1
 * @param {string} userId2
 * @returns {boolean}
 */
const areFriends = async (userId1, userId2) => {
  const friendship = await Friendship.findOne({
    where: {
      [Op.or]: [
        { user_id_1: userId1, user_id_2: userId2 },
        { user_id_1: userId2, user_id_2: userId1 },
      ],
    },
  });
  return !!friendship;
};

/**
 * Kiểm tra user1 có chặn user2 không
 * @param {string} blockerId
 * @param {string} blockedId
 * @returns {boolean}
 */
const isBlocked = async (blockerId, blockedId) => {
  const block = await UserBlock.findOne({
    where: { blocker_id: blockerId, blocked_id: blockedId },
  });
  return !!block;
};

/**
 * Kiểm tra block status 2 chiều
 */
const isBlockedEither = async (userId1, userId2) => {
  const block = await UserBlock.findOne({
    where: {
      [Op.or]: [
        { blocker_id: userId1, blocked_id: userId2 },
        { blocker_id: userId2, blocked_id: userId1 },
      ],
    },
  });
  return !!block;
};

/**
 * Đếm số bạn bè của user
 */
const getFriendCount = async (userId) => {
  return Friendship.count({
    where: {
      [Op.or]: [
        { user_id_1: userId },
        { user_id_2: userId },
      ],
    },
  });
};
```

---

## 📦 TỔNG HỢP API ENDPOINTS - PHASE 3

### Friend Routes (`/api/v1/friends`)

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| GET | `/` | ✅ | Danh sách bạn bè của mình |
| GET | `/users/:userId` | ✅ | Danh sách bạn bè của user khác |
| POST | `/requests` | ✅ | Gửi lời mời kết bạn |
| GET | `/requests/received` | ✅ | Danh sách lời mời đã nhận |
| GET | `/requests/sent` | ✅ | Danh sách lời mời đã gửi |
| PUT | `/requests/:requestId/accept` | ✅ | Chấp nhận lời mời |
| PUT | `/requests/:requestId/reject` | ✅ | Từ chối lời mời |
| PUT | `/requests/:requestId/cancel` | ✅ | Hủy lời mời đã gửi |
| DELETE | `/:friendshipId` | ✅ | Hủy kết bạn |
| POST | `/block` | ✅ | Chặn người dùng |
| DELETE | `/block/:blockedId` | ✅ | Bỏ chặn người dùng |
| GET | `/blocked` | ✅ | Danh sách người bị chặn |

---

## ✅ CHECKLIST PHASE 3

- [ ] Gửi lời mời kết bạn thành công, kiểm tra đủ các điều kiện
- [ ] Chấp nhận lời mời tạo friendship đúng
- [ ] Từ chối lời mời cập nhật status đúng
- [ ] Hủy lời mời đã gửi hoạt động
- [ ] Danh sách bạn bè có pagination, search
- [ ] Hủy kết bạn xóa đúng friendship
- [ ] Chặn người dùng tự động hủy friendship + cancel pending requests
- [ ] Bỏ chặn hoạt động
- [ ] Danh sách người bị chặn có pagination
- [ ] Block check hoạt động xuyên suốt (không thể gửi lời mời nếu bị chặn)
- [ ] Helper functions (areFriends, isBlocked) hoạt động đúng
- [ ] Transaction được sử dụng cho accept + block
