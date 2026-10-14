# 📝 PHASE 4: CONTENT SYSTEM

> Xây dựng hệ thống bài viết, story, comment, reaction, hashtag

---

## 📌 TỔNG QUAN

Phase này xây dựng core content của mạng xã hội:
- CRUD bài viết (kèm upload media)
- News Feed (lazy fetch)
- Reaction/Like bài viết
- Comment (CRUD + reply)
- Like comment
- Lưu/Chia sẻ bài viết
- Hashtag system
- Story (tạo, xem, xóa)

### Database tables liên quan

| Schema | Table | Mục đích |
|---|---|---|
| `content` | `posts` | Bài viết (content, visibility, is_deleted) |
| `content` | `post_media` | Media đính kèm (IMAGE/VIDEO, url, order) |
| `content` | `post_reactions` | Reaction (LIKE/LOVE/HAHA/WOW/SAD/ANGRY) |
| `content` | `comments` | Bình luận (hỗ trợ reply qua parent_comment_id) |
| `content` | `comment_likes` | Like bình luận |
| `content` | `hashtags` | Danh sách hashtag (name, post_count) |
| `content` | `post_hashtags` | Junction table: post <-> hashtag |
| `content` | `saved_posts` | Bài viết đã lưu |
| `content` | `stories` | Story (media_url, expires_at) |
| `content` | `story_viewers` | Người xem story |
| `content` | `post_shares` | Chia sẻ bài viết |

### Cấu trúc module

```
modules/content/
├── config/
├── models/               (đã tạo ở Phase 1)
├── controllers/
│   ├── post.controller.js
│   ├── comment.controller.js
│   ├── story.controller.js
│   └── hashtag.controller.js
├── services/
│   ├── post.service.js
│   ├── comment.service.js
│   ├── story.service.js
│   └── hashtag.service.js
├── routes/
│   ├── post.routes.js
│   ├── comment.routes.js
│   ├── story.routes.js
│   └── hashtag.routes.js
├── validators/
│   ├── post.validator.js
│   ├── comment.validator.js
│   └── story.validator.js
└── helpers/
    └── content.helper.js
```

---

## 📦 BƯỚC 4.1: TẠO BÀI VIẾT

### API Endpoint

```
POST /api/v1/posts
Content-Type: multipart/form-data
```

### Request

| Field | Type | Required | Mô tả |
|---|---|---|---|
| `content` | text | Không (nếu có media) | Nội dung bài viết |
| `visibility` | text | Không | PUBLIC/FRIENDS/PRIVATE (default: PUBLIC) |
| `media` | file[] | Không (nếu có content) | Hình ảnh/video (tối đa 10 files) |

### Response (201 Created)

```json
{
  "success": true,
  "message": "Đã tạo bài viết.",
  "data": {
    "post_id": "uuid",
    "user_id": "uuid",
    "content": "Hello world! #firstpost",
    "visibility": "PUBLIC",
    "media": [
      { "media_id": "uuid", "url": "https://...", "type": "IMAGE", "order_index": 0 }
    ],
    "hashtags": [
      { "hashtag_id": "uuid", "name": "firstpost" }
    ],
    "reactions_count": 0,
    "comments_count": 0,
    "created_at": "2026-10-13T..."
  }
}
```

### Business Logic (post.service.js)

1. **Validate**: Phải có content HOẶC media (ít nhất 1)

2. **Transaction**:

   ```javascript
   const transaction = await sequelize.transaction();
   try {
     // 2.1. Tạo post
     const post = await Post.create({
       user_id: userId,
       content: content || null,
       visibility: visibility || 'PUBLIC',
     }, { transaction });

     // 2.2. Upload & lưu media (nếu có)
     if (files && files.length > 0) {
       const mediaRecords = files.map((file, index) => ({
         post_id: post.post_id,
         url: file.url,         // URL sau khi upload
         type: file.mimetype.startsWith('image/') ? 'IMAGE' : 'VIDEO',
         order_index: index,
       }));
       await PostMedia.bulkCreate(mediaRecords, { transaction });
     }

     // 2.3. Parse & tạo hashtags (nếu có)
     if (content) {
       const hashtagNames = extractHashtags(content); // ['firstpost', 'hello']
       for (const name of hashtagNames) {
         // Tìm hoặc tạo hashtag
         const [hashtag] = await Hashtag.findOrCreate({
           where: { name: name.toLowerCase() },
           defaults: { name: name.toLowerCase(), post_count: 0 },
           transaction,
         });
         // Tạo liên kết post_hashtag
         await PostHashtag.create({
           post_id: post.post_id,
           hashtag_id: hashtag.hashtag_id,
         }, { transaction });
         // Tăng post_count
         await hashtag.increment('post_count', { transaction });
       }
     }

     await transaction.commit();
     return post;
   } catch (error) {
     await transaction.rollback();
     throw error;
   }
   ```

3. **Extract hashtags helper**:
   ```javascript
   const extractHashtags = (content) => {
     const regex = /#(\w+)/g;
     const matches = [];
     let match;
     while ((match = regex.exec(content)) !== null) {
       matches.push(match[1]);
     }
     return [...new Set(matches)]; // Loại bỏ trùng
   };
   ```

---

## 📦 BƯỚC 4.2: SỬA BÀI VIẾT

### API Endpoint

```
PUT /api/v1/posts/:postId
Content-Type: multipart/form-data
```

### Request

```json
{
  "content": "Updated content #updated",
  "visibility": "FRIENDS",
  "remove_media_ids": ["media-uuid-1", "media-uuid-2"]
}
```

### Business Logic

1. **Tìm post**, kiểm tra tồn tại và chưa bị xóa
2. **Kiểm tra quyền**: `post.user_id === req.user.userId`
3. **Transaction**:
   - Cập nhật content, visibility
   - Xóa media theo `remove_media_ids` (nếu có)
   - Upload & thêm media mới (nếu có files)
   - Cập nhật hashtags: xóa liên kết cũ, parse content mới, tạo liên kết mới
   - Giảm `post_count` cho hashtag cũ, tăng cho hashtag mới

---

## 📦 BƯỚC 4.3: XÓA BÀI VIẾT

### API Endpoint

```
DELETE /api/v1/posts/:postId
```

### Business Logic

1. Tìm post, kiểm tra quyền (chủ bài viết hoặc ADMIN)
2. **Soft delete**: `post.update({ is_deleted: true })`
3. Giảm `post_count` cho các hashtag liên quan
4. **Không xóa** reactions, comments, media (giữ lại data)

---

## 📦 BƯỚC 4.4: XEM CHI TIẾT BÀI VIẾT

### API Endpoint

```
GET /api/v1/posts/:postId
```

### Response (200 OK)

```json
{
  "success": true,
  "data": {
    "post_id": "uuid",
    "content": "Hello world!",
    "visibility": "PUBLIC",
    "is_deleted": false,
    "created_at": "2026-10-13T...",
    "updated_at": "2026-10-13T...",
    "author": {
      "user_id": "uuid",
      "full_name": "John Doe",
      "avatar_url": "https://..."
    },
    "media": [...],
    "hashtags": [...],
    "reactions_count": {
      "total": 15,
      "LIKE": 10,
      "LOVE": 3,
      "HAHA": 2
    },
    "comments_count": 5,
    "shares_count": 2,
    "my_reaction": "LIKE",
    "is_saved": true
  }
}
```

### Business Logic

1. Tìm post (WHERE `is_deleted = false`)
2. **Kiểm tra visibility**:
   - PUBLIC: cho phép tất cả
   - FRIENDS: kiểm tra friendship
   - PRIVATE: chỉ chính chủ
3. **Kiểm tra block status**: không cho xem nếu bị chặn
4. **Include**:
   - Author info (JOIN users)
   - Media (JOIN post_media, ORDER BY order_index)
   - Hashtags (JOIN post_hashtags -> hashtags)
   - Reactions count (GROUP BY type)
   - Comments count
   - Shares count
   - My reaction (reaction của current user, nếu có)
   - Is saved (có trong saved_posts không)

---

## 📦 BƯỚC 4.5: NEWS FEED (LAZY FETCH)

### API Endpoint

```
GET /api/v1/posts/feed?page=1&limit=10
```

hoặc cursor-based:

```
GET /api/v1/posts/feed?cursor=<last_post_id>&limit=10
```

### Response (200 OK)

```json
{
  "success": true,
  "data": [
    {
      "post_id": "uuid",
      "content": "...",
      "author": { ... },
      "media": [...],
      "reactions_count": { ... },
      "comments_count": 5,
      "my_reaction": null,
      "created_at": "..."
    }
  ],
  "meta": {
    "has_next": true,
    "next_cursor": "last-post-uuid",
    "per_page": 10
  }
}
```

### Business Logic

1. **Lấy danh sách friend IDs**:
   ```javascript
   const friendships = await Friendship.findAll({
     where: {
       [Op.or]: [
         { user_id_1: userId },
         { user_id_2: userId },
       ],
     },
   });
   const friendIds = friendships.map((f) =>
     f.user_id_1 === userId ? f.user_id_2 : f.user_id_1
   );
   ```

2. **Lấy danh sách blocked user IDs** (cả 2 chiều)

3. **Query posts**:
   ```javascript
   const posts = await Post.findAll({
     where: {
       is_deleted: false,
       user_id: { [Op.notIn]: blockedIds },
       [Op.or]: [
         // Bài của mình
         { user_id: userId },
         // Bài PUBLIC của tất cả (trừ blocked)
         { visibility: 'PUBLIC' },
         // Bài FRIENDS của bạn bè
         { visibility: 'FRIENDS', user_id: { [Op.in]: friendIds } },
       ],
       // Cursor-based pagination
       ...(cursor ? { created_at: { [Op.lt]: cursorDate } } : {}),
     },
     include: [
       { model: User, as: 'author', attributes: [...] },
       { model: PostMedia, as: 'media', order: [['order_index', 'ASC']] },
     ],
     order: [['created_at', 'DESC']],
     limit: limit + 1, // Lấy thêm 1 để check has_next
   });
   ```

4. **Kiểm tra has_next**: Nếu lấy được > limit items -> has_next = true
5. **Attach thêm info** cho mỗi post: reactions_count, my_reaction, comments_count

### Lưu ý Performance
- Sử dụng **cursor-based pagination** cho feed (hiệu quả hơn offset)
- Có thể cache danh sách friendIds
- Index các cột: `created_at`, `user_id`, `visibility` trong bảng posts

---

## 📦 BƯỚC 4.6: REACTION/LIKE BÀI VIẾT

### API Endpoint - Tạo/Cập nhật Reaction

```
POST /api/v1/posts/:postId/reactions
```

**Request Body:**
```json
{
  "type": "LIKE"
}
```

### Business Logic

1. Kiểm tra post tồn tại, chưa bị xóa
2. Kiểm tra visibility + block status
3. **Tìm reaction hiện tại** của user cho post này:
   ```javascript
   const existing = await PostReaction.findOne({
     where: { post_id: postId, user_id: userId },
   });
   ```
4. **Nếu chưa có**: Tạo mới
5. **Nếu đã có cùng type**: Xóa (toggle off)
6. **Nếu đã có khác type**: Cập nhật type
7. **Tạo notification** cho chủ bài viết (nếu tạo mới, không phải tự mình)

### API Endpoint - Xóa Reaction

```
DELETE /api/v1/posts/:postId/reactions
```

### API Endpoint - Danh sách Reactions

```
GET /api/v1/posts/:postId/reactions?type=LIKE&page=1&limit=20
```

---

## 📦 BƯỚC 4.7: COMMENT SYSTEM

### API Endpoint - Tạo Comment

```
POST /api/v1/posts/:postId/comments
```

**Request Body:**
```json
{
  "content": "Great post!",
  "parent_comment_id": null
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "comment_id": "uuid",
    "post_id": "uuid",
    "user_id": "uuid",
    "content": "Great post!",
    "parent_comment_id": null,
    "author": {
      "user_id": "uuid",
      "full_name": "Jane",
      "avatar_url": "..."
    },
    "likes_count": 0,
    "replies_count": 0,
    "created_at": "..."
  }
}
```

### Business Logic

1. Kiểm tra post tồn tại, visibility, block status
2. Nếu có `parent_comment_id`: kiểm tra parent comment tồn tại + cùng post
3. Tạo comment
4. **Tạo notification** cho:
   - Chủ bài viết (nếu comment gốc)
   - Chủ parent comment (nếu reply)

### API Endpoint - Danh sách Comments

```
GET /api/v1/posts/:postId/comments?page=1&limit=20
```

**Business Logic:**
- Lấy comments gốc (parent_comment_id = null) với pagination
- Include `replies_count` (đếm số reply)
- **Không load replies trực tiếp** để tránh query nặng

### API Endpoint - Danh sách Replies

```
GET /api/v1/comments/:commentId/replies?page=1&limit=10
```

**Business Logic:**
- Lấy comments WHERE `parent_comment_id = commentId`
- Pagination

### API Endpoint - Sửa Comment

```
PUT /api/v1/comments/:commentId
```

**Business Logic:**
- Kiểm tra quyền (chủ comment)
- Cập nhật content

### API Endpoint - Xóa Comment

```
DELETE /api/v1/comments/:commentId
```

**Business Logic:**
- Kiểm tra quyền (chủ comment hoặc chủ bài viết hoặc ADMIN)
- Soft delete: `is_deleted = true`

### API Endpoint - Like Comment

```
POST /api/v1/comments/:commentId/likes
```

**Business Logic:**
- Toggle like (nếu đã like -> unlike, ngược lại)
- Tạo notification cho chủ comment

---

## 📦 BƯỚC 4.8: LƯU & CHIA SẺ BÀI VIẾT

### API Endpoint - Lưu bài viết

```
POST /api/v1/posts/:postId/save
```

**Business Logic:**
1. Kiểm tra post tồn tại
2. Toggle save (nếu đã lưu -> bỏ lưu)

### API Endpoint - Danh sách bài viết đã lưu

```
GET /api/v1/posts/saved?page=1&limit=20
```

### API Endpoint - Chia sẻ bài viết

```
POST /api/v1/posts/:postId/share
```

**Request Body:**
```json
{
  "message": "Check this out!"
}
```

**Business Logic:**
1. Kiểm tra post tồn tại, visibility
2. Tạo post_share record
3. Tạo notification cho chủ bài viết

---

## 📦 BƯỚC 4.9: HASHTAG

### API Endpoint - Tìm bài viết theo hashtag

```
GET /api/v1/hashtags/:hashtagName/posts?page=1&limit=10
```

**Business Logic:**
1. Tìm hashtag theo name (case-insensitive)
2. Query post_hashtags -> posts (JOIN)
3. Filter: is_deleted = false, visibility check
4. Pagination, sắp xếp theo created_at DESC

### API Endpoint - Hashtag phổ biến

```
GET /api/v1/hashtags/trending?limit=10
```

**Business Logic:**
- Query hashtags ORDER BY `post_count DESC`
- Limit top N

---

## 📦 BƯỚC 4.10: STORY

### API Endpoint - Tạo Story

```
POST /api/v1/stories
Content-Type: multipart/form-data
```

| Field | Type | Required | Mô tả |
|---|---|---|---|
| `media` | file | ✅ | Hình ảnh hoặc video |
| `caption` | text | ❌ | Chú thích |

**Business Logic:**
1. Upload media -> lấy URL
2. Tạo story:
   ```javascript
   await Story.create({
     user_id: userId,
     media_url: url,
     media_type: file.mimetype.startsWith('image/') ? 'IMAGE' : 'VIDEO',
     caption: caption || null,
     expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h
   });
   ```

### API Endpoint - Danh sách Stories của bạn bè

```
GET /api/v1/stories/feed
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "user": {
        "user_id": "uuid",
        "full_name": "John",
        "avatar_url": "..."
      },
      "stories": [
        {
          "story_id": "uuid",
          "media_url": "...",
          "media_type": "IMAGE",
          "caption": "Hello",
          "is_viewed": false,
          "created_at": "..."
        }
      ]
    }
  ]
}
```

**Business Logic:**
1. Lấy danh sách friendIds + userId (bao gồm story của chính mình)
2. Query stories WHERE `user_id IN friendIds AND expires_at > NOW()`
3. Group theo user
4. Check `is_viewed` từ story_viewers table
5. Sắp xếp: user chưa xem trước, mới nhất trước

### API Endpoint - Xem Story (đánh dấu đã xem)

```
POST /api/v1/stories/:storyId/view
```

**Business Logic:**
1. Kiểm tra story tồn tại, chưa hết hạn
2. Kiểm tra chưa xem:
   ```javascript
   const viewed = await StoryViewer.findOne({
     where: { story_id: storyId, viewer_id: userId },
   });
   if (!viewed) {
     await StoryViewer.create({ story_id: storyId, viewer_id: userId });
   }
   ```

### API Endpoint - Xóa Story

```
DELETE /api/v1/stories/:storyId
```

**Business Logic:**
- Kiểm tra quyền (chủ story)
- Hard delete story + cascade xóa story_viewers

### API Endpoint - Danh sách người xem Story

```
GET /api/v1/stories/:storyId/viewers
```

- Chỉ chủ story mới xem được

---

## 📦 TỔNG HỢP API ENDPOINTS - PHASE 4

### Post Routes (`/api/v1/posts`)

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| POST | `/` | ✅ | Tạo bài viết |
| GET | `/feed` | ✅ | News feed (lazy fetch) |
| GET | `/saved` | ✅ | Danh sách bài đã lưu |
| GET | `/users/:userId` | ✅ | Bài viết của user |
| GET | `/:postId` | ✅ | Chi tiết bài viết |
| PUT | `/:postId` | ✅ | Sửa bài viết |
| DELETE | `/:postId` | ✅ | Xóa bài viết |
| POST | `/:postId/reactions` | ✅ | Tạo/toggle reaction |
| DELETE | `/:postId/reactions` | ✅ | Xóa reaction |
| GET | `/:postId/reactions` | ✅ | Danh sách reactions |
| POST | `/:postId/comments` | ✅ | Tạo comment |
| GET | `/:postId/comments` | ✅ | Danh sách comments |
| POST | `/:postId/save` | ✅ | Lưu/bỏ lưu bài viết |
| POST | `/:postId/share` | ✅ | Chia sẻ bài viết |

### Comment Routes (`/api/v1/comments`)

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| PUT | `/:commentId` | ✅ | Sửa comment |
| DELETE | `/:commentId` | ✅ | Xóa comment |
| POST | `/:commentId/likes` | ✅ | Like/unlike comment |
| GET | `/:commentId/replies` | ✅ | Danh sách replies |

### Story Routes (`/api/v1/stories`)

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| POST | `/` | ✅ | Tạo story |
| GET | `/feed` | ✅ | Story feed (bạn bè) |
| POST | `/:storyId/view` | ✅ | Đánh dấu đã xem |
| GET | `/:storyId/viewers` | ✅ | Người xem story |
| DELETE | `/:storyId` | ✅ | Xóa story |

### Hashtag Routes (`/api/v1/hashtags`)

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| GET | `/trending` | ✅ | Hashtag phổ biến |
| GET | `/:hashtagName/posts` | ✅ | Bài viết theo hashtag |

---

## ✅ CHECKLIST PHASE 4

- [ ] CRUD bài viết hoạt động (tạo, sửa, xóa, xem chi tiết)
- [ ] Upload media đính kèm bài viết
- [ ] News feed lazy fetch hoạt động đúng (visibility, block, pagination)
- [ ] Reaction/Like toggle hoạt động
- [ ] Comment CRUD + reply hoạt động
- [ ] Like comment toggle hoạt động
- [ ] Lưu/bỏ lưu bài viết, danh sách bài đã lưu
- [ ] Chia sẻ bài viết
- [ ] Hashtag parse khi tạo bài, tìm bài theo hashtag
- [ ] Hashtag trending
- [ ] Story CRUD (tạo, xem, xóa)
- [ ] Story expires_at hoạt động (không hiển thị story hết hạn)
- [ ] Story viewers tracking
- [ ] Visibility check xuyên suốt
- [ ] Block check xuyên suốt
- [ ] Notification được tạo cho: like, comment, reply, share
