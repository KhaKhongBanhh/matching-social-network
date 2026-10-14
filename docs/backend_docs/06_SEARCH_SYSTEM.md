# 🔍 PHASE 6: SEARCH SYSTEM

> Xây dựng hệ thống tìm kiếm người dùng, bài viết, hashtag

---

## 📌 TỔNG QUAN

Phase này xây dựng hệ thống tìm kiếm:
- Tìm kiếm người dùng (theo username, full_name)
- Tìm kiếm bài viết (theo nội dung)
- Tìm kiếm hashtag (theo tên)
- Lưu lịch sử tìm kiếm

### Database tables liên quan

| Schema | Table | Mục đích |
|---|---|---|
| `account` | `users` | Tìm kiếm user |
| `content` | `posts` | Tìm kiếm bài viết |
| `content` | `hashtags` | Tìm kiếm hashtag |
| `ai_data` | `search_logs` | Lưu lịch sử tìm kiếm |

### Cấu trúc module

Tìm kiếm là chức năng **cross-module** (truy vấn nhiều schema), nên có thể đặt thành module riêng hoặc tích hợp vào route chung:

```
modules/search/
├── controllers/
│   └── search.controller.js
├── services/
│   └── search.service.js
├── routes/
│   └── search.routes.js
└── validators/
    └── search.validator.js
```

---

## 📦 BƯỚC 6.1: TÌM KIẾM NGƯỜI DÙNG

### API Endpoint

```
GET /api/v1/search/users?q=john&page=1&limit=20
```

### Response (200 OK)

```json
{
  "success": true,
  "data": [
    {
      "user_id": "uuid",
      "full_name": "John Doe",
      "username": "johndoe",
      "avatar_url": "https://...",
      "bio": "Hello world",
      "mutual_friends_count": 5,
      "is_friend": true,
      "friendship_status": "ACCEPTED"
    },
    {
      "user_id": "uuid",
      "full_name": "Johnny Walker",
      "username": "johnny",
      "avatar_url": "https://...",
      "bio": null,
      "mutual_friends_count": 2,
      "is_friend": false,
      "friendship_status": null
    }
  ],
  "meta": {
    "current_page": 1,
    "per_page": 20,
    "total_items": 15,
    "total_pages": 1,
    "has_next": false,
    "has_prev": false
  }
}
```

### Business Logic (search.service.js)

1. **Validate query**: `q` phải có ít nhất 1 ký tự

2. **Query users** (tìm theo username và full_name):
   ```javascript
   const { Op } = require('sequelize');

   const users = await User.findAndCountAll({
     where: {
       [Op.and]: [
         // Tìm theo full_name hoặc username (ILIKE = case-insensitive)
         {
           [Op.or]: [
             { full_name: { [Op.iLike]: `%${query}%` } },
             // JOIN account để tìm theo username
             { '$account.username$': { [Op.iLike]: `%${query}%` } },
           ],
         },
         // Loại bỏ chính mình
         { user_id: { [Op.ne]: currentUserId } },
         // Loại bỏ user bị block (cả 2 chiều)
         { user_id: { [Op.notIn]: blockedUserIds } },
         // Chỉ lấy user active
         { '$account.is_active$': true },
       ],
     },
     include: [
       {
         model: Account,
         as: 'account',
         attributes: ['username', 'is_active'],
       },
     ],
     attributes: ['user_id', 'full_name', 'avatar_url', 'bio'],
     limit,
     offset,
     order: [['full_name', 'ASC']],
   });
   ```

3. **Tính mutual friends** cho mỗi user trong kết quả:
   ```javascript
   const getMutualFriendsCount = async (userId1, userId2) => {
     // Lấy danh sách bạn bè của userId1
     const friends1 = await getFriendIds(userId1);
     // Lấy danh sách bạn bè của userId2
     const friends2 = await getFriendIds(userId2);
     // Đếm giao
     return friends1.filter((id) => friends2.includes(id)).length;
   };
   ```

   > **Tối ưu**: Dùng raw SQL query với INTERSECT hoặc subquery để tránh N+1:
   ```sql
   SELECT COUNT(*) as mutual_count
   FROM friend.friendships f1
   JOIN friend.friendships f2
     ON (f1.user_id_1 = f2.user_id_1 OR f1.user_id_1 = f2.user_id_2
         OR f1.user_id_2 = f2.user_id_1 OR f1.user_id_2 = f2.user_id_2)
   WHERE (f1.user_id_1 = :userId1 OR f1.user_id_2 = :userId1)
     AND (f2.user_id_1 = :userId2 OR f2.user_id_2 = :userId2)
     AND f1.friendship_id != f2.friendship_id;
   ```

4. **Kiểm tra friendship_status** cho mỗi kết quả:
   - `ACCEPTED`: Đã là bạn bè
   - `PENDING`: Đã gửi hoặc nhận lời mời
   - `null`: Chưa có quan hệ

5. **Sắp xếp ưu tiên**:
   - Bạn bè trước
   - Có mutual friends nhiều trước
   - Theo alphabet

---

## 📦 BƯỚC 6.2: TÌM KIẾM BÀI VIẾT

### API Endpoint

```
GET /api/v1/search/posts?q=nodejs&page=1&limit=10
```

### Response (200 OK)

```json
{
  "success": true,
  "data": [
    {
      "post_id": "uuid",
      "content": "Learning NodeJS today! #nodejs #backend",
      "visibility": "PUBLIC",
      "author": {
        "user_id": "uuid",
        "full_name": "John",
        "avatar_url": "..."
      },
      "media": [...],
      "reactions_count": { "total": 10 },
      "comments_count": 3,
      "created_at": "..."
    }
  ],
  "meta": { ... }
}
```

### Business Logic

1. **Query posts** với content chứa keyword:
   ```javascript
   const posts = await Post.findAndCountAll({
     where: {
       is_deleted: false,
       content: { [Op.iLike]: `%${query}%` },
       // Visibility check
       [Op.or]: [
         { visibility: 'PUBLIC' },
         { visibility: 'FRIENDS', user_id: { [Op.in]: friendIds } },
         { user_id: currentUserId }, // Bài của chính mình
       ],
       // Block check
       user_id: { [Op.notIn]: blockedUserIds },
     },
     include: [
       { model: User, as: 'author', attributes: ['user_id', 'full_name', 'avatar_url'] },
       { model: PostMedia, as: 'media' },
     ],
     order: [['created_at', 'DESC']],
     limit,
     offset,
   });
   ```

2. **Attach reactions_count, comments_count** cho mỗi post

### Tìm kiếm nâng cao (Optional - Full Text Search)

PostgreSQL hỗ trợ Full Text Search native:

```javascript
// Dùng raw query cho FTS
const results = await sequelize.query(`
  SELECT p.*, ts_rank(to_tsvector('simple', p.content), plainto_tsquery('simple', :query)) as rank
  FROM content.posts p
  WHERE p.is_deleted = false
    AND to_tsvector('simple', p.content) @@ plainto_tsquery('simple', :query)
  ORDER BY rank DESC
  LIMIT :limit OFFSET :offset
`, {
  replacements: { query, limit, offset },
  type: QueryTypes.SELECT,
});
```

> **Lưu ý**: Cần tạo GIN index trên cột `content` để FTS nhanh:
> ```sql
> CREATE INDEX idx_posts_content_fts ON content.posts USING GIN(to_tsvector('simple', content));
> ```

---

## 📦 BƯỚC 6.3: TÌM KIẾM HASHTAG

### API Endpoint

```
GET /api/v1/search/hashtags?q=nodejs&limit=10
```

### Response (200 OK)

```json
{
  "success": true,
  "data": [
    {
      "hashtag_id": "uuid",
      "name": "nodejs",
      "post_count": 150
    },
    {
      "hashtag_id": "uuid",
      "name": "nodejstutorial",
      "post_count": 25
    }
  ]
}
```

### Business Logic

1. **Query hashtags**:
   ```javascript
   const hashtags = await Hashtag.findAll({
     where: {
       name: { [Op.iLike]: `%${query}%` },
     },
     order: [['post_count', 'DESC']],
     limit,
   });
   ```

2. Sắp xếp theo `post_count` giảm dần (hashtag phổ biến trước)

---

## 📦 BƯỚC 6.4: TÌM KIẾM TỔNG HỢP

### API Endpoint

```
GET /api/v1/search?q=john&type=all&limit=5
```

Tham số `type`: `all`, `users`, `posts`, `hashtags`

### Response (200 OK) - type=all

```json
{
  "success": true,
  "data": {
    "users": [
      { "user_id": "...", "full_name": "John Doe", ... }
    ],
    "posts": [
      { "post_id": "...", "content": "...", ... }
    ],
    "hashtags": [
      { "hashtag_id": "...", "name": "john", ... }
    ]
  }
}
```

### Business Logic

Khi `type=all`: Gọi cả 3 hàm search song song:
```javascript
const [users, posts, hashtags] = await Promise.all([
  searchUsers(query, currentUserId, 5),
  searchPosts(query, currentUserId, friendIds, blockedIds, 5),
  searchHashtags(query, 5),
]);
```

---

## 📦 BƯỚC 6.5: LƯU LỊCH SỬ TÌM KIẾM

### Business Logic

Mỗi khi user thực hiện tìm kiếm, lưu vào `ai_data.search_logs`:

```javascript
// Gọi sau khi trả response (không block response)
setImmediate(async () => {
  try {
    await SearchLog.create({
      user_id: currentUserId,
      query: query,
      result_count: totalResults,
    });
  } catch (error) {
    console.error('Failed to save search log:', error.message);
  }
});
```

### API Endpoint - Lịch sử tìm kiếm gần đây

```
GET /api/v1/search/history?limit=10
```

**Response:**
```json
{
  "success": true,
  "data": [
    { "log_id": "uuid", "query": "john", "created_at": "..." },
    { "log_id": "uuid", "query": "nodejs", "created_at": "..." }
  ]
}
```

### API Endpoint - Xóa lịch sử tìm kiếm

```
DELETE /api/v1/search/history
```

Xóa tất cả search_logs của user.

```
DELETE /api/v1/search/history/:logId
```

Xóa 1 search log cụ thể.

---

## 📦 TỔNG HỢP API ENDPOINTS - PHASE 6

### Search Routes (`/api/v1/search`)

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| GET | `/` | ✅ | Tìm kiếm tổng hợp (all/users/posts/hashtags) |
| GET | `/users` | ✅ | Tìm kiếm người dùng |
| GET | `/posts` | ✅ | Tìm kiếm bài viết |
| GET | `/hashtags` | ✅ | Tìm kiếm hashtag |
| GET | `/history` | ✅ | Lịch sử tìm kiếm |
| DELETE | `/history` | ✅ | Xóa tất cả lịch sử |
| DELETE | `/history/:logId` | ✅ | Xóa 1 lịch sử |

---

## ✅ CHECKLIST PHASE 6

- [ ] Tìm kiếm user theo username/full_name hoạt động
- [ ] Tìm kiếm user loại bỏ blocked users
- [ ] Mutual friends count hiển thị đúng
- [ ] Friendship status hiển thị đúng
- [ ] Tìm kiếm bài viết theo content hoạt động
- [ ] Visibility check khi tìm bài viết
- [ ] Tìm kiếm hashtag hoạt động
- [ ] Tìm kiếm tổng hợp (all types) hoạt động
- [ ] Lưu lịch sử tìm kiếm
- [ ] Xóa lịch sử tìm kiếm
- [ ] Pagination hoạt động cho tất cả search
- [ ] Performance: Index đã tạo cho các cột search
