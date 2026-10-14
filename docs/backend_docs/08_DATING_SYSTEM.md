# 💕 PHASE 8: DATING SYSTEM

> Xây dựng hệ thống hẹn hò: dating profile, preferences, swipe, matching, dating conversation

---

## 📌 TỔNG QUAN

Phase này xây dựng hệ thống hẹn hò:
- Dating Profile (CRUD) - profile riêng cho dating
- Preferences (cài đặt sở thích: tuổi, giới tính, khoảng cách)
- Gợi ý matching (suggest profiles dựa trên preferences)
- Swipe (LEFT/RIGHT/SUPER)
- Auto-match khi 2 user cùng swipe RIGHT
- Dating conversation (chat riêng sau khi match)

### Database tables liên quan

| Schema | Table | Mục đích |
|---|---|---|
| `dating` | `dating_profiles` | Profile hẹn hò (bio, is_active) |
| `dating` | `dating_media` | Ảnh/video cho dating profile |
| `dating` | `dating_preferences` | Sở thích (tuổi, giới tính, khoảng cách) |
| `dating` | `swipe_interactions` | Lịch sử swipe (LEFT/RIGHT/SUPER) |
| `dating` | `dating_matches` | Cặp đôi đã match |

### Cấu trúc module

```
modules/dating/
├── config/
├── models/                 (đã tạo ở Phase 1)
├── controllers/
│   ├── datingProfile.controller.js
│   ├── swipe.controller.js
│   └── match.controller.js
├── services/
│   ├── datingProfile.service.js
│   ├── swipe.service.js
│   └── match.service.js
├── routes/
│   └── dating.routes.js
├── validators/
│   └── dating.validator.js
└── helpers/
    └── dating.helper.js
```

---

## 📦 BƯỚC 8.1: DATING PROFILE (CRUD)

### API Endpoint - Tạo / Cập nhật Dating Profile

```
PUT /api/v1/dating/profile
Content-Type: multipart/form-data
```

| Field | Type | Required | Mô tả |
|---|---|---|---|
| `bio` | text | ❌ | Giới thiệu bản thân cho dating |
| `is_active` | boolean | ❌ | Bật/tắt dating profile |
| `media` | file[] | ❌ | Ảnh cho dating (tối đa 6) |

### Response (200 OK)

```json
{
  "success": true,
  "data": {
    "dating_profile_id": "uuid",
    "user_id": "uuid",
    "bio": "Yêu thích du lịch và ẩm thực",
    "is_active": true,
    "media": [
      { "media_id": "uuid", "url": "...", "type": "IMAGE", "is_primary": true },
      { "media_id": "uuid", "url": "...", "type": "IMAGE", "is_primary": false }
    ],
    "preferences": {
      "min_age": 20,
      "max_age": 30,
      "preferred_gender": "FEMALE",
      "max_distance_km": 50
    },
    "created_at": "..."
  }
}
```

### Business Logic (datingProfile.service.js)

1. **Tìm hoặc tạo dating profile**:
   ```javascript
   const [profile, created] = await DatingProfile.findOrCreate({
     where: { user_id: userId },
     defaults: {
       user_id: userId,
       bio: bio || null,
       is_active: true,
     },
   });
   ```

2. **Nếu đã có**: Cập nhật bio, is_active

3. **Xử lý media** (nếu có files):
   ```javascript
   // Upload files -> lấy URLs
   const mediaRecords = files.map((file, index) => ({
     dating_profile_id: profile.dating_profile_id,
     url: file.url,
     type: file.mimetype.startsWith('image/') ? 'IMAGE' : 'VIDEO',
     is_primary: index === 0 && !existingPrimary, // Ảnh đầu tiên là primary
   }));
   await DatingMedia.bulkCreate(mediaRecords);
   ```

4. **Tạo preferences mặc định** (nếu chưa có):
   ```javascript
   await DatingPreference.findOrCreate({
     where: { dating_profile_id: profile.dating_profile_id },
     defaults: {
       dating_profile_id: profile.dating_profile_id,
       min_age: 18,
       max_age: 35,
       preferred_gender: 'ANY',
       max_distance_km: 100,
     },
   });
   ```

### API Endpoint - Lấy Dating Profile của mình

```
GET /api/v1/dating/profile
```

### API Endpoint - Xem Dating Profile của user khác

```
GET /api/v1/dating/profiles/:userId
```

**Business Logic:**
- Chỉ hiển thị nếu `is_active = true`
- Kiểm tra block status

### API Endpoint - Xóa media khỏi dating profile

```
DELETE /api/v1/dating/profile/media/:mediaId
```

### API Endpoint - Set ảnh primary

```
PUT /api/v1/dating/profile/media/:mediaId/primary
```

**Business Logic:**
- Bỏ is_primary của ảnh cũ
- Set is_primary cho ảnh mới

---

## 📦 BƯỚC 8.2: CÀI ĐẶT SỞ THÍCH (PREFERENCES)

### API Endpoint - Cập nhật Preferences

```
PUT /api/v1/dating/preferences
```

**Request Body:**
```json
{
  "min_age": 22,
  "max_age": 28,
  "preferred_gender": "FEMALE",
  "max_distance_km": 30
}
```

### Response (200 OK)

```json
{
  "success": true,
  "data": {
    "pref_id": "uuid",
    "min_age": 22,
    "max_age": 28,
    "preferred_gender": "FEMALE",
    "max_distance_km": 30
  }
}
```

### Validation Rules

```javascript
const preferencesValidator = [
  body('min_age')
    .optional()
    .isInt({ min: 18, max: 100 }).withMessage('Tuổi tối thiểu phải từ 18-100'),
  body('max_age')
    .optional()
    .isInt({ min: 18, max: 100 }).withMessage('Tuổi tối đa phải từ 18-100')
    .custom((value, { req }) => {
      if (req.body.min_age && value < req.body.min_age) {
        throw new Error('Tuổi tối đa phải lớn hơn tuổi tối thiểu');
      }
      return true;
    }),
  body('preferred_gender')
    .optional()
    .isIn(['MALE', 'FEMALE', 'OTHER', 'ANY']).withMessage('Giới tính không hợp lệ'),
  body('max_distance_km')
    .optional()
    .isInt({ min: 1, max: 500 }).withMessage('Khoảng cách phải từ 1-500km'),
];
```

---

## 📦 BƯỚC 8.3: GỢI Ý MATCHING

### API Endpoint

```
GET /api/v1/dating/suggestions?limit=10
```

### Response (200 OK)

```json
{
  "success": true,
  "data": [
    {
      "dating_profile_id": "uuid",
      "user": {
        "user_id": "uuid",
        "full_name": "Jane Doe",
        "date_of_birth": "1998-05-20",
        "gender": "FEMALE",
        "location": "Ho Chi Minh"
      },
      "bio": "Love traveling",
      "media": [
        { "media_id": "uuid", "url": "...", "type": "IMAGE", "is_primary": true }
      ],
      "age": 28,
      "mutual_friends_count": 3
    }
  ]
}
```

### Business Logic (match.service.js)

Thuật toán gợi ý matching:

1. **Lấy preferences** của current user
2. **Lấy danh sách user đã swipe** (để loại bỏ):
   ```javascript
   const swipedIds = await SwipeInteraction.findAll({
     where: { swiper_id: userId },
     attributes: ['swiped_id'],
   });
   const swipedUserIds = swipedIds.map((s) => s.swiped_id);
   ```

3. **Lấy danh sách blocked users**

4. **Query dating profiles** theo tiêu chí:
   ```javascript
   const suggestions = await DatingProfile.findAll({
     where: {
       is_active: true,
       user_id: {
         [Op.notIn]: [
           userId,
           ...swipedUserIds,
           ...blockedIds,
         ],
       },
     },
     include: [
       {
         model: User,
         as: 'user',
         attributes: ['user_id', 'full_name', 'date_of_birth', 'gender', 'location'],
         where: {
           // Filter theo gender preference
           ...(preferences.preferred_gender !== 'ANY'
             ? { gender: preferences.preferred_gender }
             : {}),
         },
       },
       {
         model: DatingMedia,
         as: 'media',
         required: false,
       },
     ],
     limit,
   });
   ```

5. **Filter theo tuổi** (tính từ date_of_birth):
   ```javascript
   const filteredSuggestions = suggestions.filter((profile) => {
     const age = calculateAge(profile.user.date_of_birth);
     return age >= preferences.min_age && age <= preferences.max_age;
   });
   ```

6. **Tính tuổi helper**:
   ```javascript
   const calculateAge = (dateOfBirth) => {
     const today = new Date();
     const birthDate = new Date(dateOfBirth);
     let age = today.getFullYear() - birthDate.getFullYear();
     const monthDiff = today.getMonth() - birthDate.getMonth();
     if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
       age--;
     }
     return age;
   };
   ```

7. **Sắp xếp** (optional - ưu tiên):
   - Có mutual friends trước
   - Random shuffle để đa dạng

### Tối ưu: Cache suggestions

Dùng bảng `ai_data.recommendation_caches` để cache:

```javascript
// Check cache trước
const cache = await RecommendationCache.findOne({
  where: {
    user_id: userId,
    type: 'DATING',
    expires_at: { [Op.gt]: new Date() },
  },
});

if (cache) {
  return cache.recommendations;
}

// Nếu không có cache -> query và cache kết quả
const suggestions = await querySuggestions();
await RecommendationCache.create({
  user_id: userId,
  type: 'DATING',
  recommendations: suggestions,
  expires_at: new Date(Date.now() + 30 * 60 * 1000), // Cache 30 phút
});
```

---

## 📦 BƯỚC 8.4: SWIPE (LIKE/DISLIKE)

### API Endpoint

```
POST /api/v1/dating/swipe
```

**Request Body:**
```json
{
  "swiped_id": "user-uuid",
  "direction": "RIGHT"
}
```

### Response (200 OK) - Không match

```json
{
  "success": true,
  "message": "Đã ghi nhận.",
  "data": {
    "is_match": false
  }
}
```

### Response (200 OK) - Có match!

```json
{
  "success": true,
  "message": "Đã match!",
  "data": {
    "is_match": true,
    "match": {
      "match_id": "uuid",
      "matched_user": {
        "user_id": "uuid",
        "full_name": "Jane",
        "avatar_url": "..."
      },
      "conversation_id": "uuid"
    }
  }
}
```

### Business Logic (swipe.service.js)

1. **Validate**:
   - `swiped_id` tồn tại
   - Chưa swipe user này trước đó
   - Không swipe chính mình
   - Block check

2. **Tạo swipe interaction**:
   ```javascript
   await SwipeInteraction.create({
     swiper_id: userId,
     swiped_id: swipedId,
     direction: direction, // LEFT, RIGHT, SUPER
   });
   ```

3. **Nếu direction = LEFT**: Return ngay, không match

4. **Nếu direction = RIGHT hoặc SUPER**: Kiểm tra match:
   ```javascript
   const reciprocalSwipe = await SwipeInteraction.findOne({
     where: {
       swiper_id: swipedId,
       swiped_id: userId,
       direction: { [Op.in]: ['RIGHT', 'SUPER'] },
     },
   });
   ```

5. **Nếu có reciprocal swipe -> MATCH!**:
   ```javascript
   const transaction = await sequelize.transaction();
   try {
     // 5.1. Tạo dating_match
     const [id1, id2] = [userId, swipedId].sort();
     const match = await DatingMatch.create({
       user_id_1: id1,
       user_id_2: id2,
       is_active: true,
     }, { transaction });

     // 5.2. Tạo conversation DIRECT cho dating
     const conversation = await Conversation.create({
       type: 'DIRECT',
       created_by: userId,
     }, { transaction });

     await ConversationMember.bulkCreate([
       { conversation_id: conversation.conversation_id, user_id: userId, role: 'MEMBER' },
       { conversation_id: conversation.conversation_id, user_id: swipedId, role: 'MEMBER' },
     ], { transaction });

     // 5.3. Gửi system message đầu tiên
     await Message.create({
       conversation_id: conversation.conversation_id,
       sender_id: userId,
       content: 'Hai bạn đã match! Hãy bắt đầu trò chuyện nào 💕',
       type: 'SYSTEM',
     }, { transaction });

     await transaction.commit();

     // 5.4. Tạo notification cho cả 2
     await NotificationService.create({
       recipientId: swipedId,
       senderId: userId,
       type: 'DATING_MATCH',
       title: 'Match mới! 💕',
       body: `Bạn và ${userName} đã match!`,
       data: { match_id: match.match_id, conversation_id: conversation.conversation_id },
     });

     // Notification cho chính mình cũng cần
     await NotificationService.create({
       recipientId: userId,
       senderId: swipedId,
       type: 'DATING_MATCH',
       title: 'Match mới! 💕',
       body: `Bạn và ${swipedUserName} đã match!`,
       data: { match_id: match.match_id, conversation_id: conversation.conversation_id },
     });

     return { isMatch: true, match, conversationId: conversation.conversation_id };
   } catch (error) {
     await transaction.rollback();
     throw error;
   }
   ```

---

## 📦 BƯỚC 8.5: DANH SÁCH MATCHES

### API Endpoint

```
GET /api/v1/dating/matches?page=1&limit=20
```

### Response (200 OK)

```json
{
  "success": true,
  "data": [
    {
      "match_id": "uuid",
      "matched_user": {
        "user_id": "uuid",
        "full_name": "Jane Doe",
        "avatar_url": "..."
      },
      "conversation_id": "uuid",
      "last_message": {
        "content": "Hi!",
        "created_at": "..."
      },
      "is_active": true,
      "matched_at": "2026-10-13T..."
    }
  ],
  "meta": { ... }
}
```

### Business Logic

```javascript
const matches = await DatingMatch.findAndCountAll({
  where: {
    is_active: true,
    [Op.or]: [
      { user_id_1: userId },
      { user_id_2: userId },
    ],
  },
  include: [
    { model: User, as: 'user1', attributes: [...] },
    { model: User, as: 'user2', attributes: [...] },
  ],
  order: [['matched_at', 'DESC']],
  limit,
  offset,
});

// Map để lấy matched_user (người không phải mình)
const result = matches.rows.map((m) => ({
  match_id: m.match_id,
  matched_user: m.user_id_1 === userId ? m.user2 : m.user1,
  is_active: m.is_active,
  matched_at: m.matched_at,
}));
```

### API Endpoint - Unmatch (hủy match)

```
DELETE /api/v1/dating/matches/:matchId
```

**Business Logic:**
- Set `is_active = false`
- (Optional) Xóa/ẩn conversation liên quan

---

## 📦 BƯỚC 8.6: DATING CONVERSATION

Dating conversation sử dụng cùng hệ thống Conversation đã xây dựng ở Phase 5. Khi match thành công, conversation DIRECT đã được tự động tạo.

Điểm khác biệt:
- Conversation được tạo tự động khi match (không cần là bạn bè)
- Không phải "message request" (đã match = đã chấp nhận)
- Nếu unmatch -> có thể ẩn conversation

---

## 📦 TỔNG HỢP API ENDPOINTS - PHASE 8

### Dating Routes (`/api/v1/dating`)

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| GET | `/profile` | ✅ | Lấy dating profile của mình |
| PUT | `/profile` | ✅ | Tạo/cập nhật dating profile |
| GET | `/profiles/:userId` | ✅ | Xem dating profile user khác |
| DELETE | `/profile/media/:mediaId` | ✅ | Xóa media |
| PUT | `/profile/media/:mediaId/primary` | ✅ | Set ảnh primary |
| GET | `/preferences` | ✅ | Lấy preferences |
| PUT | `/preferences` | ✅ | Cập nhật preferences |
| GET | `/suggestions` | ✅ | Gợi ý matching |
| POST | `/swipe` | ✅ | Swipe (LEFT/RIGHT/SUPER) |
| GET | `/matches` | ✅ | Danh sách matches |
| DELETE | `/matches/:matchId` | ✅ | Unmatch |

---

## ✅ CHECKLIST PHASE 8

- [ ] Dating profile CRUD hoạt động
- [ ] Dating media upload, delete, set primary hoạt động
- [ ] Preferences CRUD hoạt động
- [ ] Suggestions trả về đúng users (theo preferences, loại bỏ đã swipe/blocked)
- [ ] Swipe LEFT/RIGHT/SUPER hoạt động
- [ ] Auto-match khi 2 user cùng RIGHT
- [ ] Match tạo đúng dating_match + conversation + system message
- [ ] Notification DATING_MATCH gửi cho cả 2 user
- [ ] Danh sách matches có pagination
- [ ] Unmatch hoạt động
- [ ] Block check xuyên suốt
- [ ] Age filter hoạt động đúng
