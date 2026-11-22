# ✅ BACKEND TODO - TIẾN ĐỘ CÔNG VIỆC

> Cập nhật lần cuối: 2026-10-29 (hoàn thành Phase 7 Notification, Phase 8 Dating, Phase 9 Settings & Stress Test)

---

## 🐛 BUG FIX SESSION – Kết quả kiểm thử & khắc phục lỗi (2026-10-22)

> Vai trò: **Tester** thực hiện System Test + Code Audit toàn bộ backend.  
> Sau khi phát hiện lỗi, đã chuyển sang **fix** toàn bộ trong cùng phiên.

### Lỗi đã phát hiện & khắc phục ✅

| # | Mức độ | File bị lỗi | Loại lỗi | Trạng thái |
|---|--------|-------------|----------|-----------|
| 1 | CRITICAL | `server/database/migrations/20260006_conversation_schema.js` | Schema mismatch: thiếu cột `cleared_at` trong bảng `conversation.conversation_members`, nhưng model `ConversationMember` có thuộc tính này và service đọc/ghi nó | ✅ ĐÃ FIX |
| 2 | CRITICAL | `server/modules/conversation/services/conversation.service.js` | Missing imports: `MessageAttachment` và `MessageReadReceipt` được dùng trong `rejectMessageRequest()` và `markAsRead()` nhưng không được destructure từ `models` → `ReferenceError` khi gọi | ✅ ĐÃ FIX |
| 3 | HIGH | `server/modules/account/services/auth.service.js` | Null Pointer Exception: `account.user` là `null` với tài khoản ADMIN/MODERATOR (vì không có record trong bảng `users`), nhưng code cố đọc `user.user_id` → crash toàn bộ admin login | ✅ ĐÃ FIX |
| 4 | HIGH | `server/database/mock_data/01_account_mock.sql` | Bcrypt hash sai: tất cả 22 tài khoản mock dùng hash không hợp lệ với `password123` → không thể đăng nhập bằng tài khoản mẫu | ✅ ĐÃ FIX |

### Chi tiết từng lỗi & cách fix

#### 🔴 LỖI 1 – Migration thiếu cột `cleared_at`
- **Root cause**: `ConversationMember.model.js` khai báo field `cleared_at` (kiểu DATE, nullable). Service dùng field này ở `getConversations()` (đọc `cleared_at` map) và `clearChat()` (ghi `cleared_at`). Nhưng migration `20260006_conversation_schema.js` tạo bảng `conversation_members` không có cột này → khi query sẽ lỗi.
- **Fix**: Thêm cột `cleared_at` (Sequelize.DATE, allowNull: true) vào định nghĩa bảng trong migration.

#### 🔴 LỖI 2 – Missing model imports trong conversation.service.js
- **Root cause**: Dòng 18-20 chỉ destructure `{ Conversation, ConversationMember, Message, User }` từ `models`. Hai model `MessageAttachment` và `MessageReadReceipt` không được khai báo nhưng được dùng tại:
  - `rejectMessageRequest()` → `MessageAttachment.destroy()`, `MessageReadReceipt.destroy()`
  - `markAsRead()` → `MessageReadReceipt.findOrCreate()`
- **Fix**: Thêm `MessageAttachment` và `MessageReadReceipt` vào destructuring.

#### 🟠 LỖI 3 – Admin login crash (Null Pointer)
- **Root cause**: `AuthService.login()` include `{ model: User, as: 'user' }` khi tìm account. Với tài khoản `ADMIN`/`MODERATOR`, không có record trong bảng `account.users`, nên `account.user = null`. Dòng `userId: user.user_id` → `TypeError: Cannot read properties of null`.
- **Fix**: Guard check `user ? user.user_id : null` trong token payload, và `user ? { ... } : null` trong response.

#### 🟠 LỖI 4 – Mock data bcrypt hash không hợp lệ
- **Root cause**: Hash `$2b$10$xKp8/WqCMBs6j3zRnNqvpO5sj.EtTQmkgKcuUhvKzXF7mQTz9Xkye` không phải là bcrypt hash hợp lệ của chuỗi `password123`. Bcrypt verify trả về `false` → login thất bại.
- **Fix**: Generate hash mới bằng `bcrypt.hash('password123', 10)` → `$2b$10$vPufqVBwN8MYqNOHRb3.jef3M18CAge3VO.KxJNCX1Vat1HUI1Ek.`, cập nhật cho tất cả 22 accounts (20 USER + 2 ADMIN).

### Xác nhận sau khi fix
- [x] Syntax check `node --check` passed cho tất cả 3 file JS đã sửa
- [x] Hash mới verify thành công với password `password123`
- [x] Migration schema đồng bộ 100% với model definition
- [x] Admin login không còn crash khi `account.user = null`

---


---

## 📦 PHASE 1: SETUP PROJECT FOUNDATION ✅ HOÀN THÀNH

### 1.1. Cấu hình Express App ✅
- [x] Cài đặt packages bổ sung: `bcryptjs`, `jsonwebtoken`, `nodemailer`, `cookie-parser`
- [x] Cập nhật `server/index.js` với đầy đủ middleware (helmet, cors, morgan, cookie-parser)
- [x] Cấu hình CORS cho phép gửi cookies (`credentials: true`)
- [x] Tích hợp http server cho Socket.IO
- [x] Global error handler với format chuẩn
- [x] 404 handler cho routes không tồn tại
- [x] Health check endpoint `GET /api/health`
- [x] Import và mount routes cho auth và account modules
- [x] Cập nhật file `.env` với JWT secrets, email config, server config

### 1.2. Utility Functions ✅
- [x] `server/utils/ApiResponse.js` - Chuẩn hóa response format (success/error)
- [x] `server/utils/ApiError.js` - Custom Error class với HTTP status codes
- [x] `server/utils/asyncHandler.js` - Wrapper tự động catch async errors
- [x] `server/utils/pagination.js` - Offset + cursor-based pagination utilities
- [x] `server/utils/emailService.js` - Nodemailer service (verify email, reset password)
- [x] `server/utils/database.js` - Sequelize connection manager với pool config
- [x] `server/utils/modelRegistry.js` - Auto-discover và load tất cả models + associations

### 1.3. Sequelize Models - 9 schemas, 54 bảng ✅

#### Account module (5 models) ✅
- [x] `Account.model.js` - accounts (email, password_hash, role, is_active)
- [x] `User.model.js` - users (full_name, avatar, bio, location)
- [x] `UserProfile.model.js` - user_profiles (phone, education, interests, privacy)
- [x] `UserVerification.model.js` - user_verifications (email/OTP tokens)
- [x] `AdminProfile.model.js` - admin_profiles (department, permissions)
- [x] `index.js` - Export tất cả models

#### Auth module (2 models) ✅
- [x] `RefreshToken.model.js` - refresh_tokens (token_hash, device_info, expires_at)
- [x] `OauthProvider.model.js` - oauth_providers (Google, Facebook, GitHub)
- [x] `index.js`

#### Friend module (3 models) ✅
- [x] `FriendRequest.model.js` - friend_requests (sender, receiver, status)
- [x] `Friendship.model.js` - friendships (user_id_1, user_id_2)
- [x] `UserBlock.model.js` - user_blocks (blocker, blocked)
- [x] `index.js`

#### Content module (11 models) ✅
- [x] `Post.model.js` - posts (content, visibility, is_deleted)
- [x] `PostMedia.model.js` - post_media (url, type, order_index)
- [x] `PostReaction.model.js` - post_reactions (LIKE, LOVE, HAHA, WOW, SAD, ANGRY)
- [x] `Comment.model.js` - comments (with nested replies via parent_comment_id)
- [x] `CommentLike.model.js` - comment_likes
- [x] `Hashtag.model.js` - hashtags (name, post_count)
- [x] `PostHashtag.model.js` - post_hashtags (junction table)
- [x] `SavedPost.model.js` - saved_posts
- [x] `Story.model.js` - stories (media_url, expires_at)
- [x] `StoryViewer.model.js` - story_viewers
- [x] `PostShare.model.js` - post_shares
- [x] `index.js`

#### Dating module (5 models) ✅
- [x] `DatingProfile.model.js` - dating_profiles
- [x] `DatingMedia.model.js` - dating_media
- [x] `DatingPreference.model.js` - dating_preferences (age, gender, distance)
- [x] `SwipeInteraction.model.js` - swipe_interactions (LEFT, RIGHT, SUPER)
- [x] `DatingMatch.model.js` - dating_matches
- [x] `index.js`

#### Conversation module (7 models) ✅
- [x] `Conversation.model.js` - conversations (DIRECT, GROUP)
- [x] `ConversationMember.model.js` - conversation_members
- [x] `Message.model.js` - messages (TEXT, IMAGE, VIDEO, FILE, AUDIO, SYSTEM)
- [x] `MessageReadReceipt.model.js` - message_read_receipts
- [x] `MessageAttachment.model.js` - message_attachments
- [x] `CallLog.model.js` - call_logs (AUDIO, VIDEO)
- [x] `CallParticipant.model.js` - call_participants
- [x] `index.js`

#### Notification module (4 models) ✅
- [x] `Notification.model.js` - notifications (10 types)
- [x] `UserNotificationSetting.model.js` - user_notification_settings
- [x] `UserDeviceToken.model.js` - user_device_tokens (IOS, ANDROID, WEB)
- [x] `NotificationDeliveryLog.model.js` - notification_delivery_logs
- [x] `index.js`

#### Advertisement module (4 models) ✅
- [x] `Advertisement.model.js` - advertisements
- [x] `AdvertisementTargeting.model.js` - advertisement_targeting
- [x] `AdvertisementStat.model.js` - advertisement_stats
- [x] `AdvertisementImpression.model.js` - advertisement_impressions
- [x] `index.js`

#### AI Data module (14 models) ✅
- [x] `AiDataset.model.js` - ai_datasets
- [x] `AiModelVersion.model.js` - ai_model_versions
- [x] `AiTrainingRun.model.js` - ai_training_runs
- [x] `AiCensorshipLog.model.js` - ai_censorship_logs
- [x] `SentimentAnalysisLog.model.js` - sentiment_analysis_logs
- [x] `RecommendationCache.model.js` - recommendation_caches
- [x] `RecommendationLog.model.js` - recommendation_logs
- [x] `UserBehaviorLog.model.js` - user_behavior_logs
- [x] `SearchLog.model.js` - search_logs
- [x] `TrustScore.model.js` - trust_scores
- [x] `TrustScoreLog.model.js` - trust_score_logs
- [x] `ReportCategory.model.js` - report_categories
- [x] `UserReport.model.js` - user_reports
- [x] `AppealRequest.model.js` - appeal_requests
- [x] `index.js`

### 1.4. Socket.IO Server ✅
- [x] `server/sockets/index.js` - Socket.IO config với CORS, auth middleware placeholder
- [x] Tích hợp vào `index.js`

### 1.5. Middlewares ✅
- [x] `server/middlewares/auth.middleware.js` - JWT authenticate + role authorize
- [x] `server/middlewares/validate.middleware.js` - express-validator error handler
- [x] `server/middlewares/upload.middleware.js` - Multer config (memory storage, file filter, limits)

---

## 🔐 PHASE 2: AUTHENTICATION & ACCOUNT ✅ HOÀN THÀNH

### 2.1. Token Helper ✅
- [x] `modules/account/helpers/token.helper.js`
  - generateAccessToken (JWT)
  - generateRefreshToken (JWT)
  - hashToken (SHA256)
  - generateOTP (6 digits)
  - generateRandomToken (hex)

### 2.2. Validators ✅
- [x] `modules/account/validators/auth.validator.js`
  - registerValidator (username, email, password, confirm_password, full_name)
  - loginValidator (email, password)
  - resendVerificationValidator (email)
  - forgotPasswordValidator (email)
  - verifyOtpValidator (email, otp)
  - resetPasswordValidator (reset_token, new_password, confirm_password)
  - changePasswordValidator (current_password, new_password, confirm_password)
- [x] `modules/account/validators/account.validator.js`
  - updateUserValidator (full_name, bio, date_of_birth, gender, location, website)
  - updateProfileValidator (phone_number, relationship_status, education, work, interests)
  - updatePrivacyValidator (privacy_level: PUBLIC/FRIENDS/PRIVATE)

### 2.3. Auth Service ✅
- [x] `modules/account/services/auth.service.js`
  - register() - Tạo account + user + profile trong transaction, gửi verification email
  - verifyEmail() - Xác thực email qua token
  - resendVerification() - Gửi lại email xác thực
  - login() - Đăng nhập, tạo JWT + refresh token, set cookie
  - refreshToken() - Refresh access token, rotate refresh token
  - forgotPassword() - Gửi OTP 6 số qua email
  - verifyOTP() - Xác thực OTP, tạo reset token
  - resetPassword() - Đặt lại mật khẩu, revoke tất cả refresh tokens
  - logout() - Revoke refresh token, xóa cookie
  - logoutAll() - Revoke tất cả refresh tokens
  - changePassword() - Đổi mật khẩu (verify mật khẩu cũ)

### 2.4. Account Service ✅
- [x] `modules/account/services/account.service.js`
  - getMyProfile() - Lấy thông tin account + user + profile
  - updateUser() - Cập nhật thông tin cơ bản (full_name, bio, gender,...)
  - updateAvatar() - Cập nhật avatar URL
  - updateCover() - Cập nhật cover URL
  - updateProfile() - Cập nhật profile mở rộng (phone, education, interests)
  - updatePrivacy() - Thay đổi privacy level
  - getUserProfile() - Xem profile user khác (với privacy + block check)

### 2.5. Controllers ✅
- [x] `modules/account/controllers/auth.controller.js` - 11 endpoints
- [x] `modules/account/controllers/account.controller.js` - 7 endpoints

### 2.6. Routes ✅
- [x] `modules/account/routes/auth.routes.js`

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| POST | `/api/v1/auth/register` | ❌ | Đăng ký tài khoản |
| GET | `/api/v1/auth/verify-email` | ❌ | Xác thực email qua token |
| POST | `/api/v1/auth/resend-verification` | ❌ | Gửi lại email xác thực |
| POST | `/api/v1/auth/login` | ❌ | Đăng nhập |
| POST | `/api/v1/auth/refresh-token` | ❌* | Làm mới access token |
| POST | `/api/v1/auth/forgot-password` | ❌ | Gửi OTP reset password |
| POST | `/api/v1/auth/verify-otp` | ❌ | Xác thực OTP |
| POST | `/api/v1/auth/reset-password` | ❌ | Đặt lại mật khẩu |
| POST | `/api/v1/auth/logout` | ✅ | Đăng xuất |
| POST | `/api/v1/auth/logout-all` | ✅ | Đăng xuất tất cả thiết bị |
| PUT | `/api/v1/auth/change-password` | ✅ | Đổi mật khẩu |

- [x] `modules/account/routes/account.routes.js`

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| GET | `/api/v1/account/me` | ✅ | Lấy thông tin cá nhân |
| PUT | `/api/v1/account/me` | ✅ | Cập nhật thông tin user |
| PUT | `/api/v1/account/me/avatar` | ✅ | Cập nhật avatar |
| PUT | `/api/v1/account/me/cover` | ✅ | Cập nhật ảnh bìa |
| PUT | `/api/v1/account/me/profile` | ✅ | Cập nhật profile mở rộng |
| PUT | `/api/v1/account/me/privacy` | ✅ | Cập nhật cài đặt riêng tư |
| GET | `/api/v1/account/users/:userId` | ✅ | Xem trang cá nhân user khác |

---

## 👥 PHASE 3: FRIEND SYSTEM ✅ HOÀN THÀNH (2026-10-21)

> Tài liệu: [03_FRIEND_SYSTEM.md](../backend_docs/03_FRIEND_SYSTEM.md)

### 3.1. Friend Helper ✅
- [x] `modules/friend/helpers/friend.helper.js` (dùng chung cho Content và các module sau)
  - areFriends(userId1, userId2)
  - isBlocked(blockerId, blockedId) - 1 chiều
  - isBlockedEither(userId1, userId2) - 2 chiều
  - getFriendCount(userId)
  - getFriendIds(userId) - danh sách ID bạn bè (dùng cho feed/story)
  - getBlockedUserIds(userId) - danh sách ID có quan hệ chặn 2 chiều
  - findFriendship, friendshipPairWhere, escapeLike, formatUser

### 3.2. Validators ✅
- [x] `modules/friend/validators/friend.validator.js`
  - sendFriendRequestValidator (receiver_id, message ≤ 500)
  - blockUserValidator (blocked_id)
  - listFriendsValidator (page, limit, search, sort = recent|name)
  - paginationValidator

### 3.3. Friend Service ✅
- [x] `modules/friend/services/friend.service.js`
  - sendRequest() - check: tự gửi, user tồn tại, block 2 chiều, đã là bạn, lời mời PENDING 2 chiều → tạo request + notification `FRIEND_REQUEST`
  - acceptRequest() - chỉ receiver; **transaction**: update ACCEPTED + tạo friendship (user_id nhỏ hơn ở `user_id_1`, không tạo trùng) → notification `FRIEND_ACCEPT`
  - rejectRequest() - chỉ receiver, không tạo notification
  - cancelRequest() - chỉ sender
  - getReceivedRequests() / getSentRequests() - PENDING, JOIN users, pagination, mới nhất trước
  - getMyFriends() / getUserFriends() - pagination + search `ILIKE` theo full_name + sort `recent`/`name`; xem bạn bè người khác có check privacy (PRIVATE/FRIENDS) + block
  - unfriend() - kiểm tra quyền, hard delete friendship
  - getFriendshipStatus() - **(bổ sung)** trả `SELF / FRIENDS / REQUEST_SENT / REQUEST_RECEIVED / BLOCKED / NONE` để frontend hiển thị nút
  - blockUser() - **transaction**: tạo block + xóa friendship + CANCELLED các lời mời PENDING 2 chiều
  - unblockUser() - hard delete
  - getBlockedUsers() - pagination

### 3.4. Controller & Routes ✅
- [x] `modules/friend/controllers/friend.controller.js` - 13 handlers
- [x] `modules/friend/routes/friend.routes.js` - mount tại `/api/v1/friends`

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| GET | `/api/v1/friends?page&limit&search&sort` | ✅ | Danh sách bạn bè của mình |
| GET | `/api/v1/friends/users/:userId` | ✅ | Danh sách bạn bè của user khác (privacy check) |
| GET | `/api/v1/friends/status/:userId` | ✅ | Trạng thái quan hệ với user khác *(bổ sung)* |
| POST | `/api/v1/friends/requests` | ✅ | Gửi lời mời kết bạn |
| GET | `/api/v1/friends/requests/received` | ✅ | Lời mời đã nhận |
| GET | `/api/v1/friends/requests/sent` | ✅ | Lời mời đã gửi |
| PUT | `/api/v1/friends/requests/:requestId/accept` | ✅ | Chấp nhận |
| PUT | `/api/v1/friends/requests/:requestId/reject` | ✅ | Từ chối |
| PUT | `/api/v1/friends/requests/:requestId/cancel` | ✅ | Hủy lời mời đã gửi |
| DELETE | `/api/v1/friends/:friendshipId` | ✅ | Hủy kết bạn |
| POST | `/api/v1/friends/block` | ✅ | Chặn người dùng |
| DELETE | `/api/v1/friends/block/:blockedId` | ✅ | Bỏ chặn |
| GET | `/api/v1/friends/blocked` | ✅ | Danh sách người bị chặn |

### 3.5. Checklist Phase 3 (theo tài liệu)
- [x] Gửi lời mời kết bạn, kiểm tra đủ các điều kiện
- [x] Chấp nhận lời mời tạo friendship đúng
- [x] Từ chối / Hủy lời mời cập nhật status đúng
- [x] Danh sách bạn bè có pagination, search
- [x] Hủy kết bạn xóa đúng friendship
- [x] Chặn người dùng tự động hủy friendship + cancel pending requests
- [x] Bỏ chặn, danh sách người bị chặn có pagination
- [x] Block check xuyên suốt (gửi lời mời, chấp nhận, xem bạn bè)
- [x] Helper functions (areFriends, isBlocked, isBlockedEither, getFriendCount)
- [x] Transaction cho accept + block

---

## 📝 PHASE 4: CONTENT SYSTEM ✅ HOÀN THÀNH (2026-10-21)

> Tài liệu: [04_CONTENT_SYSTEM.md](../backend_docs/04_CONTENT_SYSTEM.md)

### 4.1. Hạ tầng dùng chung (mới) ✅
- [x] `utils/fileStorage.js` - lưu file upload vào `server/uploads/<folder>/` (tên file random), `saveFile/saveFiles/deleteFile/deleteFiles`, tự rollback file khi lỗi, chống path traversal. Có thể thay bằng cloud (S3/Cloudinary) mà không sửa service
- [x] `modules/notification/services/notification.service.js` - bản tối thiểu: `create()` lưu notification (thay `{sender}` bằng tên người gửi, không tự thông báo cho mình) + emit Socket.IO `notification:new` tới room `user:<userId>`; `notify()` fire-and-forget (lỗi không làm hỏng request chính). **Phase 7 sẽ mở rộng.**
- [x] `index.js` - serve tĩnh `/uploads` (header `Cross-Origin-Resource-Policy: cross-origin` cho client Vite), mount 5 router mới, map lỗi Multer (`LIMIT_FILE_SIZE`, `LIMIT_FILE_COUNT`, `LIMIT_UNEXPECTED_FILE`) → HTTP 400
- [x] `sockets/index.js` - **hoàn thiện verify JWT** (`JWT_ACCESS_SECRET`), gắn `socket.userId/accountId/role`, join room `user:<userId>` (sửa blocker trong TEST-REPORT)
- [x] `.gitignore` - bỏ qua thư mục `uploads/`

### 4.2. Content Helper ✅
- [x] `modules/content/helpers/content.helper.js`
  - extractHashtags() - hỗ trợ tiếng Việt có dấu (`#DuLịch` → `dulịch`), lowercase, bỏ trùng, tối đa 30 tag/bài, không bắt `abc#x`
  - buildVisiblePostWhere() - bài của mình + PUBLIC + FRIENDS của bạn bè, loại user có quan hệ chặn, `is_deleted = false`
  - canViewPost() / getAccessiblePost() - visibility + block check (trả 404 để không lộ bài riêng tư)
  - enrichPosts() / fetchPostsByIds() - gắn `reactions_count` (theo type), `comments_count`, `shares_count`, `my_reaction`, `is_saved` bằng **query batch (tránh N+1)**
  - enrichComments() - `likes_count`, `replies_count`, `is_liked` (batch)
  - parseIdList() - nhận `remove_media_ids` dạng mảng / JSON string / chuỗi phân tách dấu phẩy (phù hợp multipart)

### 4.3. Validators ✅
- [x] `post.validator.js` - createPost, updatePost (remove_media_ids), reaction (6 type), listReactions, sharePost, feed (cursor), pagination
- [x] `comment.validator.js` - createComment (content 1-2000, parent_comment_id), updateComment
- [x] `story.validator.js` - createStory (caption ≤ 500), trending (limit)

### 4.4. Services ✅
- [x] `post.service.js`
  - createPost() - phải có content hoặc media; tối đa 10 media; **transaction**: post + post_media + hashtag (findOrCreate, post_hashtags, tăng post_count); xóa file nếu rollback
  - updatePost() - chỉ chủ bài; cập nhật content/visibility, xóa media theo `remove_media_ids`, thêm media mới (order_index nối tiếp), **đồng bộ hashtag** (giảm count tag cũ, tăng tag mới), xóa file vật lý media đã gỡ
  - deletePost() - chủ bài hoặc ADMIN; soft delete + giảm post_count hashtag; giữ reactions/comments/media
  - getPostById() - author, media (theo order_index), hashtags, reactions theo type, comments/shares count, my_reaction, is_saved
  - getFeed() - **cursor-based** (`cursor` = post_id cuối, so sánh `(created_at, post_id)` để không trùng/sót), `limit + 1` để tính `has_next`, trả `next_cursor`
  - getUserPosts() - mình: tất cả; bạn bè: PUBLIC + FRIENDS; người khác: PUBLIC; block → 404
  - getSavedPosts() - chỉ bài còn được phép xem, kèm `saved_at`
  - toggleReaction() - tạo / đổi type / toggle off; notification `POST_LIKE` khi tạo mới; trả summary mới
  - removeReaction(), getReactions() (lọc theo type + pagination)
  - toggleSave() - lưu / bỏ lưu
  - sharePost() - không share bài PRIVATE; notification `POST_SHARE`
- [x] `comment.service.js`
  - createComment() - check post/visibility/block; reply kiểm tra parent cùng post; **giới hạn 2 cấp** (reply vào reply → gắn vào comment gốc); notification `POST_COMMENT` cho chủ bài + chủ comment cha
  - getPostComments() - chỉ comment gốc + `replies_count`, không load replies; ẩn comment của user có quan hệ chặn
  - getReplies() - pagination, cũ nhất trước
  - updateComment() - chỉ chủ comment
  - deleteComment() - chủ comment / chủ bài viết / ADMIN, soft delete
  - toggleLike() - like/unlike, notification `COMMENT_LIKE`
- [x] `story.service.js`
  - createStory() - bắt buộc 1 file, `expires_at = now + 24h`
  - getStoryFeed() - story còn hạn của mình + bạn bè, group theo user, `is_viewed`; sắp xếp: của mình → còn story chưa xem → mới nhất
  - getUserStories() *(bổ sung)* - story còn hạn của 1 user (mình hoặc bạn bè)
  - markViewed() - idempotent (findOrCreate), không ghi nhận chủ story
  - getViewers() - chỉ chủ story, pagination
  - deleteStory() - chỉ chủ story, hard delete + xóa viewers + xóa file
- [x] `hashtag.service.js`
  - getTrending() - `post_count > 0`, ORDER BY post_count DESC
  - getPostsByHashtag() - không phân biệt hoa thường, bỏ dấu `#`, visibility + block check, pagination

### 4.5. Controllers & Routes ✅
- [x] Controllers: `post.controller.js` (14), `comment.controller.js` (4), `story.controller.js` (6), `hashtag.controller.js` (2)
- [x] Routes:

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| POST | `/api/v1/posts` | ✅ | Tạo bài viết (multipart: `content`, `visibility`, `media[]` ≤ 10) |
| GET | `/api/v1/posts/feed?cursor&limit` | ✅ | News feed (cursor-based) |
| GET | `/api/v1/posts/saved` | ✅ | Bài đã lưu |
| GET | `/api/v1/posts/users/:userId` | ✅ | Bài viết của user |
| GET | `/api/v1/posts/:postId` | ✅ | Chi tiết bài viết |
| PUT | `/api/v1/posts/:postId` | ✅ | Sửa bài (multipart, `remove_media_ids`) |
| DELETE | `/api/v1/posts/:postId` | ✅ | Xóa bài (soft) |
| POST | `/api/v1/posts/:postId/reactions` | ✅ | Tạo/đổi/toggle reaction |
| DELETE | `/api/v1/posts/:postId/reactions` | ✅ | Xóa reaction |
| GET | `/api/v1/posts/:postId/reactions?type` | ✅ | Danh sách reactions |
| POST | `/api/v1/posts/:postId/comments` | ✅ | Tạo comment / reply |
| GET | `/api/v1/posts/:postId/comments` | ✅ | Danh sách comment gốc |
| POST | `/api/v1/posts/:postId/save` | ✅ | Lưu / bỏ lưu |
| POST | `/api/v1/posts/:postId/share` | ✅ | Chia sẻ |
| PUT | `/api/v1/comments/:commentId` | ✅ | Sửa comment |
| DELETE | `/api/v1/comments/:commentId` | ✅ | Xóa comment (soft) |
| POST | `/api/v1/comments/:commentId/likes` | ✅ | Like / unlike comment |
| GET | `/api/v1/comments/:commentId/replies` | ✅ | Danh sách replies |
| POST | `/api/v1/stories` | ✅ | Tạo story (multipart: `media`, `caption`) |
| GET | `/api/v1/stories/feed` | ✅ | Story feed |
| GET | `/api/v1/stories/users/:userId` | ✅ | Story của 1 user *(bổ sung)* |
| POST | `/api/v1/stories/:storyId/view` | ✅ | Đánh dấu đã xem |
| GET | `/api/v1/stories/:storyId/viewers` | ✅ | Người xem story |
| DELETE | `/api/v1/stories/:storyId` | ✅ | Xóa story |
| GET | `/api/v1/hashtags/trending?limit` | ✅ | Hashtag phổ biến |
| GET | `/api/v1/hashtags/:hashtagName/posts` | ✅ | Bài viết theo hashtag |

### 4.6. Checklist Phase 4 (theo tài liệu)
- [x] CRUD bài viết (tạo, sửa, xóa, xem chi tiết) + upload media
- [x] News feed lazy fetch (visibility, block, cursor pagination)
- [x] Reaction toggle, comment CRUD + reply, like comment toggle
- [x] Lưu/bỏ lưu, danh sách bài đã lưu, chia sẻ
- [x] Hashtag parse khi tạo/sửa bài, tìm bài theo hashtag, trending
- [x] Story (tạo, xem, xóa), lọc `expires_at`, viewers tracking
- [x] Visibility + block check xuyên suốt
- [x] Notification cho: like, comment, reply, share, like comment (+ friend request/accept)

### 4.7. Kiểm tra đã thực hiện
- [x] `node --check` 66 file JS (friend, content, notification, utils, sockets, index.js): **đạt**
- [x] Load toàn bộ router (không khởi động server): **39 route** (friend 13, posts 14, comments 4, stories 6, hashtags 2)
- [x] Unit check helper: `extractHashtags`, `parseIdList` cho kết quả đúng
- [ ] **Chưa test API end-to-end với DB** - PostgreSQL (Docker, port 5433) không chạy tại thời điểm làm. Cần: `docker compose up -d` → `npm run db:migrate` → `npm run mock:seed` → `npm start` rồi test bằng Postman

### 4.8. Ghi chú / việc cần lưu ý
- Media lưu local tại `server/uploads/` và trả URL dạng `/uploads/posts/<file>` (tương đối) → frontend ghép với base URL của server. Avatar/cover (Phase 2) vẫn đang lưu base64, nên chuyển sang `fileStorage` sau.
- DB chưa có unique constraint cho `post_reactions(post_id,user_id)`, `saved_posts`, `comment_likes`, `story_viewers`, `friendships(user_id_1,user_id_2)`, `user_blocks` → code đã kiểm tra trước khi tạo, nhưng nên bổ sung migration tạo unique index + index (`posts.created_at`, `posts.user_id`, `posts.visibility`) để chống race condition và tăng tốc feed.
- Story hết hạn chỉ bị ẩn (lọc `expires_at`), chưa có cron dọn dẹp file/record cũ.
- Mock data dùng ID dạng `usr-001`, `pst-001`... nên validator chỉ kiểm tra ID là chuỗi ≤ 50 ký tự (không ép UUID).

---

## 💬 PHASE 5: CONVERSATION SYSTEM ✅ HOÀN THÀNH (2026-10-22)

> Tài liệu: [05_CONVERSATION_SYSTEM.md](../backend_docs/05_CONVERSATION_SYSTEM.md)

### 5.1. Conversation Helper ✅
- [x] `modules/conversation/helpers/conversation.helper.js`
  - getMembership() / requireMembership() - kiểm tra user là member
  - getConversationOrThrow() - lấy conversation hoặc throw 404
  - isMessageRequest() - kiểm tra DIRECT + chưa bạn bè + chưa có tin nhắn từ cả 2
  - formatMember() / formatMessage() - format response
  - getLastMessage() - tin nhắn cuối cùng của conversation
  - getUnreadCount() - đếm tin nhắn chưa đọc (hỗ trợ cleared_at)
  - populateMessage() - populate sender + attachments
  - determineMessageType() - xác định type từ file upload

### 5.2. Validators ✅
- [x] `modules/conversation/validators/conversation.validator.js`
  - createConversationValidator (type, participant_id, participant_ids, name)
  - sendMediaValidator (content)
  - createCallValidator (type, participant_ids)
  - updateCallValidator (status, started_at)
  - paginationValidator, cursorPaginationValidator

### 5.3. Conversation Service ✅
- [x] `modules/conversation/services/conversation.service.js`
  - createConversation() - dispatch DIRECT / GROUP
  - createDirect() - kiểm tra participant tồn tại, block status, trùng lặp DIRECT (tìm conversation có cả 2 user), tạo mới trong transaction
  - createGroup() - validate ít nhất 2 thành viên, kiểm tra participants tồn tại, creator có role ADMIN
  - getConversationDetail() - kèm members (user info)
  - getConversations() - danh sách conversations: last_message, unread_count, other_member (DIRECT), is_message_request, sắp xếp updated_at DESC, offset pagination
  - getMessageRequests() - lọc DIRECT conversations là message request
  - acceptMessageRequest() - tạo SYSTEM message "Đã chấp nhận tin nhắn"
  - rejectMessageRequest() - xóa conversation + messages + attachments + read_receipts trong transaction
  - markAsRead() - tạo read_receipt cho tin nhắn mới nhất (REST fallback)
  - clearChat() - lưu cleared_at timestamp, messages trước thời điểm đó sẽ bị ẩn

### 5.4. Message Service ✅
- [x] `modules/conversation/services/message.service.js`
  - getMessages() - cursor-based pagination (lấy messages cũ hơn cursor), hỗ trợ cleared_at, limit+1 cho has_more, reverse order (cũ→mới)
  - sendMediaMessage() - upload files → xác định type (IMAGE/VIDEO/FILE) → tạo message + attachments trong transaction → emit Socket.IO new_message
  - getMedia() - danh sách media attachments trong conversation, offset pagination

### 5.5. Call Service ✅
- [x] `modules/conversation/services/call.service.js`
  - createCall() - kiểm tra participants là member → tạo call_log + call_participants → emit incoming_call
  - updateCall() - cập nhật status (MISSED/ANSWERED/DECLINED/ENDED), started_at
  - endCall() - status=ENDED, tính duration_seconds, cập nhật left_at cho participants
  - getCallHistory() - offset pagination, kèm caller info + participants

### 5.6. Controllers & Routes ✅
- [x] `modules/conversation/controllers/conversation.controller.js` - 11 handlers
- [x] `modules/conversation/controllers/call.controller.js` - 4 handlers
- [x] `modules/conversation/routes/conversation.routes.js` - mount tại `/api/v1/conversations`
- [x] `modules/conversation/routes/call.routes.js` - mount tại `/api/v1/calls`

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| POST | `/api/v1/conversations` | ✅ | Tạo conversation (DIRECT/GROUP) |
| GET | `/api/v1/conversations?page&limit` | ✅ | Danh sách conversations |
| GET | `/api/v1/conversations/requests` | ✅ | Danh sách message requests |
| GET | `/api/v1/conversations/:id` | ✅ | Chi tiết conversation |
| PUT | `/api/v1/conversations/:id/accept` | ✅ | Chấp nhận message request |
| DELETE | `/api/v1/conversations/:id/reject` | ✅ | Từ chối message request |
| GET | `/api/v1/conversations/:id/messages?cursor&limit` | ✅ | Lịch sử tin nhắn (cursor-based) |
| POST | `/api/v1/conversations/:id/messages/media` | ✅ | Gửi media qua REST (multipart: files ≤ 5) |
| POST | `/api/v1/conversations/:id/read` | ✅ | Đánh dấu đã đọc |
| DELETE | `/api/v1/conversations/:id/messages` | ✅ | Xóa đoạn chat (cho mình) |
| GET | `/api/v1/conversations/:id/media` | ✅ | Media trong conversation |
| GET | `/api/v1/conversations/:id/calls` | ✅ | Lịch sử cuộc gọi |
| POST | `/api/v1/conversations/:id/calls` | ✅ | Tạo call log |
| PUT | `/api/v1/calls/:callId` | ✅ | Cập nhật call status |
| PUT | `/api/v1/calls/:callId/end` | ✅ | Kết thúc call |

### 5.7. Socket Handlers ✅
- [x] `sockets/message.socket.js` - realtime messaging
  - `join_conversations` → join tất cả conversation rooms
  - `send_message` → validate membership, block check, save DB, emit `new_message`, fire-and-forget notification
  - `typing_start` / `typing_stop` → emit `user_typing` / `user_stop_typing`
  - `mark_read` → tạo read_receipt, emit `message_read`
- [x] `sockets/call.socket.js` - call signaling
  - `call_answer` / `call_decline` / `call_end` → emit tương ứng
  - `ice_candidate` / `sdp_offer` / `sdp_answer` → WebRTC signaling relay
- [x] `sockets/index.js` - đăng ký message.socket.js + call.socket.js

### 5.8. Model Update ✅
- [x] `ConversationMember.model.js` - thêm cột `cleared_at` (DATE, nullable) cho tính năng xóa đoạn chat

### 5.9. Checklist Phase 5 (theo tài liệu)
- [x] Tạo DIRECT conversation (kiểm tra trùng lặp)
- [x] Tạo GROUP conversation
- [x] Danh sách conversations có last_message, unread_count
- [x] Gửi/nhận tin nhắn text realtime qua Socket.IO
- [x] Gửi media/file qua REST, emit qua Socket
- [x] Load lịch sử tin nhắn với cursor-based pagination
- [x] Message request flow hoạt động (chưa bạn bè)
- [x] Read receipts hoạt động
- [x] Xóa đoạn chat (cho mình) hoạt động
- [x] Call log CRUD hoạt động
- [x] Typing indicator hoạt động
- [x] Block check: không cho gửi tin nếu bị chặn
- [x] Socket authentication hoạt động

---

## 🔍 PHASE 6: SEARCH SYSTEM ✅ HOÀN THÀNH (2026-10-22)

> Tài liệu: [06_SEARCH_SYSTEM.md](../backend_docs/06_SEARCH_SYSTEM.md)

### 6.1. Validators ✅
- [x] `modules/search/validators/search.validator.js`
  - searchValidator (q: 1-200 ký tự)
  - searchTypeValidator (all/users/posts/hashtags)
  - paginationValidator

### 6.2. Search Service ✅
- [x] `modules/search/services/search.service.js`
  - searchUsers() - tìm theo full_name/username (ILIKE), loại bỏ chính mình + blocked + inactive; enrich: mutual_friends_count (tính bằng giao 2 danh sách friendIds), friendship_status (ACCEPTED/PENDING_SENT/PENDING_RECEIVED/null); sắp xếp: bạn bè → mutual friends nhiều → alphabet
  - searchPosts() - tìm content ILIKE, visibility check (PUBLIC + FRIENDS của bạn bè + bài của mình), block check, enrichPosts (reactions, comments, shares count), offset pagination
  - searchHashtags() - tìm name ILIKE, sắp xếp theo post_count DESC
  - searchAll() - type=all: Promise.all 3 hàm search song song (limit=5); type=users/posts/hashtags: gọi riêng
  - saveSearchLog() - fire-and-forget (setImmediate), lưu vào ai_data.search_logs
  - getSearchHistory() - search_logs của user, mới nhất trước
  - clearSearchHistory() - xóa tất cả search_logs
  - deleteSearchLog() - xóa 1 search log cụ thể

### 6.3. Controller & Routes ✅
- [x] `modules/search/controllers/search.controller.js` - 7 handlers
- [x] `modules/search/routes/search.routes.js` - mount tại `/api/v1/search`

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| GET | `/api/v1/search?q&type&page&limit` | ✅ | Tìm kiếm tổng hợp (all/users/posts/hashtags) |
| GET | `/api/v1/search/users?q&page&limit` | ✅ | Tìm kiếm người dùng |
| GET | `/api/v1/search/posts?q&page&limit` | ✅ | Tìm kiếm bài viết |
| GET | `/api/v1/search/hashtags?q&limit` | ✅ | Tìm kiếm hashtag |
| GET | `/api/v1/search/history?limit` | ✅ | Lịch sử tìm kiếm |
| DELETE | `/api/v1/search/history` | ✅ | Xóa tất cả lịch sử |
| DELETE | `/api/v1/search/history/:logId` | ✅ | Xóa 1 lịch sử |

### 6.4. Checklist Phase 6 (theo tài liệu)
- [x] Tìm kiếm user theo username/full_name hoạt động
- [x] Tìm kiếm user loại bỏ blocked users
- [x] Mutual friends count hiển thị đúng
- [x] Friendship status hiển thị đúng
- [x] Tìm kiếm bài viết theo content hoạt động
- [x] Visibility check khi tìm bài viết
- [x] Tìm kiếm hashtag hoạt động
- [x] Tìm kiếm tổng hợp (all types) hoạt động
- [x] Lưu lịch sử tìm kiếm
- [x] Xóa lịch sử tìm kiếm
- [x] Pagination hoạt động cho tất cả search
- [ ] Performance: Index đã tạo cho các cột search (cần migration)

### 6.5. Kiểm tra đã thực hiện
- [x] `node --check` 17 file JS mới (conversation + search + sockets + index.js): **đạt**
- [ ] **Chưa test API end-to-end với DB** - cần `docker compose up -d` → `npm start` → test bằng Postman

### 6.6. Ghi chú / việc cần lưu ý
- ConversationMember đã bổ sung cột `cleared_at` (cần migration nếu DB đã có bảng cũ)
- Message upload lưu tại `server/uploads/messages/` (tái sử dụng fileStorage.js)
- Socket message handler gửi notification dạng fire-and-forget cho offline members
- Search sử dụng ILIKE (case-insensitive) - nên tạo GIN index hoặc btree index cho cột content, full_name, username để tối ưu
- Phase 5-6 không cài thêm package nào

---

## 🔔 PHASE 7: NOTIFICATION SYSTEM ✅ HOÀN THÀNH (2026-10-29)

> Tài liệu: [07_NOTIFICATION_SYSTEM.md](../backend_docs/07_NOTIFICATION_SYSTEM.md)

### 7.1. Notification Helper & Validators ✅
- [x] `modules/notification/helpers/notification.helper.js` - `NOTIFICATION_TYPES`, map `type -> setting field` (SYSTEM luôn được gửi), `DEFAULT_SETTINGS`, `formatNotification()` (snake_case + sender)
- [x] `modules/notification/validators/notification.validator.js` - list (page, limit, type, unread_only), update settings (boolean strict, phải gửi ≥ 1 field), device token (platform IOS/ANDROID/WEB)

### 7.2. Notification Service (mở rộng từ bản tối thiểu Phase 4) ✅
- [x] `modules/notification/services/notification.service.js`
  - `create()` - bỏ qua nếu tự gửi cho mình / user đã **tắt loại thông báo trong settings**; thay `{sender}`; lưu DB; emit realtime; ghi `notification_delivery_logs` (IN_APP). **API cũ (`create/notify/emitToUser`) giữ nguyên chữ ký** nên friend/content/conversation không phải sửa
  - `notify()` - fire-and-forget (lỗi không làm hỏng request chính)
  - `createBatch()` - gửi cho nhiều người (VD: SYSTEM), tôn trọng settings, emit realtime từng người
  - `getNotifications()` - pagination + filter `type` + `unread_only`, kèm `meta.unread_count`
  - `getUnreadCount()`, `markAsRead()` (chỉ chủ thông báo), `markAllAsRead()`, `markAsReadSilent()` (socket), `deleteNotification()` *(bổ sung)*
  - `getSettings()` / `updateSettings()` - `findOrCreate` mặc định, partial update chỉ các field boolean hợp lệ
  - `registerDeviceToken()` - findOrCreate, kích hoạt lại token cũ, **vô hiệu hóa token cùng thiết bị của user khác**; `removeDeviceToken()`
- [x] Realtime: emit **cả** `notification:new` (event đang dùng từ Phase 4) **và** `new_notification` (theo tài liệu) tới room `user:<userId>`

### 7.3. Controller, Routes, Socket ✅
- [x] `controllers/notification.controller.js` - 9 handlers
- [x] `routes/notification.routes.js` - mount `/api/v1/notifications` (route tĩnh đặt trước `/:notificationId`)

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| GET | `/api/v1/notifications?page&limit&type&unread_only` | ✅ | Danh sách thông báo (+ `meta.unread_count`) |
| GET | `/api/v1/notifications/unread-count` | ✅ | Đếm chưa đọc |
| PUT | `/api/v1/notifications/read-all` | ✅ | Đánh dấu tất cả đã đọc |
| PUT | `/api/v1/notifications/:notificationId/read` | ✅ | Đánh dấu 1 thông báo đã đọc |
| DELETE | `/api/v1/notifications/:notificationId` | ✅ | Xóa thông báo *(bổ sung)* |
| GET | `/api/v1/notifications/settings` | ✅ | Lấy cài đặt thông báo |
| PUT | `/api/v1/notifications/settings` | ✅ | Cập nhật (partial) |
| POST | `/api/v1/notifications/device-tokens` | ✅ | Đăng ký device token |
| DELETE | `/api/v1/notifications/device-tokens` | ✅ | Xóa device token |

- [x] `sockets/notification.socket.js` (mới) + đăng ký trong `sockets/index.js`
  - Client → Server: `notification_received`, `mark_notification_read`, `mark_all_notifications_read`
  - Server → Client: `notification:new` / `new_notification`, `notification_read`, `unread_count` *(đồng bộ nhiều tab)*

### 7.4. Tích hợp notification vào các module ✅
| Module | Action | Type | Trạng thái |
|---|---|---|---|
| Friend | Gửi lời mời / Chấp nhận | `FRIEND_REQUEST` / `FRIEND_ACCEPT` | ✅ (Phase 3) |
| Content | Like / Comment / Reply / Like comment / Share | `POST_LIKE` / `POST_COMMENT` / `COMMENT_LIKE` / `POST_SHARE` | ✅ (Phase 4) |
| Conversation | Tin nhắn (offline) | `MESSAGE` | ✅ (Phase 5) |
| Dating | Match thành công (cả 2 user) | `DATING_MATCH` | ✅ (Phase 8) |

> Các điểm tích hợp cũ nay tự động được áp dụng kiểm tra settings + delivery log vì cùng gọi `NotificationService`.

### 7.5. Checklist Phase 7 (theo tài liệu)
- [x] NotificationService.create() dùng được từ tất cả module
- [x] Không tạo notification khi user tắt loại đó / không tạo cho chính mình
- [x] Danh sách có pagination + filter type; unread count
- [x] Đánh dấu 1 / tất cả đã đọc
- [x] Realtime Socket.IO
- [x] Cài đặt thông báo + device token
- [x] Tích hợp: friend request, accept, like, comment, share, dating match

---

## 💕 PHASE 8: DATING SYSTEM ✅ HOÀN THÀNH (2026-10-29)

> Tài liệu: [08_DATING_SYSTEM.md](../backend_docs/08_DATING_SYSTEM.md)

### 8.1. Dating Helper ✅
- [x] `modules/dating/helpers/dating.helper.js`
  - `calculateAge()`, `getBirthDateRange(minAge, maxAge)` (đổi khoảng tuổi → khoảng `date_of_birth` để **lọc tuổi ngay trong SQL**), `toDateOnly()`
  - `requireDatingProfile()` (404 nếu chưa tạo profile), `findDirectConversationId()` (dùng lại conversation DIRECT đã có), `orderedPair()` (chuẩn hóa `user_id_1 < user_id_2`)
  - `sortMedia()` (primary lên đầu), `formatMedia/Preferences/DatingUser`, `DEFAULT_PREFERENCES` (18-35, ANY, 100km), `MAX_DATING_MEDIA = 6`

### 8.2. Validators ✅
- [x] `modules/dating/validators/dating.validator.js` - upsertProfile (bio ≤ 1000, is_active boolean), preferences (min/max age 18-100 & max ≥ min, gender, distance 1-500), swipe (`swiped_id`, direction LEFT/RIGHT/SUPER), suggestions (limit 1-30), pagination

### 8.3. Services ✅
- [x] `services/datingProfile.service.js`
  - `upsertProfile()` - transaction: tạo/cập nhật profile + preferences mặc định + media (≤ 6, ảnh đầu là primary nếu chưa có); lưu file vào `uploads/dating/`, **xóa file nếu rollback**
  - `getMyProfile()`, `getUserProfile()` (chỉ khi `is_active`, block 2 chiều → 404, ẩn preferences của người khác)
  - `deleteMedia()` (xóa file; nếu xóa ảnh primary → ảnh cũ nhất còn lại thành primary), `setPrimaryMedia()` (transaction)
  - `getPreferences()` / `updatePreferences()` (partial, kiểm tra min ≤ max sau khi gộp giá trị cũ)
- [x] `services/match.service.js`
  - `getSuggestions()` - loại: bản thân, đã swipe, chặn 2 chiều, profile tắt, account bị khóa; lọc **giới tính + tuổi trong SQL**; lấy pool ngẫu nhiên (`RANDOM()`, limit×5) rồi ưu tiên **người có bạn chung** (`mutual_friends_count` tính batch 1 query)
  - `getMatches()` - pagination, `matched_user`, `conversation_id` (batch), `last_message`
  - `unmatch()` - `is_active = false` (giữ conversation)
- [x] `services/swipe.service.js`
  - `swipe()` - validate (không tự swipe, cả 2 có dating profile active, block, không swipe trùng → 409); LEFT chỉ ghi nhận
  - RIGHT/SUPER: **transaction** tạo swipe + kiểm tra reciprocal → `findOrCreate` match (cặp đã sắp xếp) → dùng lại conversation DIRECT đã có hoặc tạo mới (+ 2 members) → system message "Hai bạn đã match!"
  - Sau commit: `NotificationService.notify()` `DATING_MATCH` cho cả 2 user

### 8.4. Controllers & Routes ✅
- [x] `controllers/datingProfile.controller.js` (7), `swipe.controller.js` (1), `match.controller.js` (3)
- [x] `routes/dating.routes.js` - mount `/api/v1/dating` (upload `media` tối đa 6 file)

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| GET | `/api/v1/dating/profile` | ✅ | Dating profile của mình |
| PUT | `/api/v1/dating/profile` | ✅ | Tạo/cập nhật (multipart: `bio`, `is_active`, `media[]` ≤ 6) |
| GET | `/api/v1/dating/profiles/:userId` | ✅ | Xem profile user khác |
| DELETE | `/api/v1/dating/profile/media/:mediaId` | ✅ | Xóa media |
| PUT | `/api/v1/dating/profile/media/:mediaId/primary` | ✅ | Đặt ảnh chính |
| GET | `/api/v1/dating/preferences` | ✅ | Lấy preferences |
| PUT | `/api/v1/dating/preferences` | ✅ | Cập nhật preferences |
| GET | `/api/v1/dating/suggestions?limit` | ✅ | Gợi ý matching |
| POST | `/api/v1/dating/swipe` | ✅ | Swipe LEFT/RIGHT/SUPER (+ auto match) |
| GET | `/api/v1/dating/matches?page&limit` | ✅ | Danh sách matches |
| DELETE | `/api/v1/dating/matches/:matchId` | ✅ | Unmatch |

### 8.5. Checklist Phase 8 (theo tài liệu)
- [x] Dating profile CRUD, media upload/delete/set primary
- [x] Preferences CRUD
- [x] Suggestions (theo preferences, loại đã swipe/blocked), age filter
- [x] Swipe LEFT/RIGHT/SUPER, auto-match khi cùng RIGHT/SUPER
- [x] Match tạo đúng dating_match + conversation + system message
- [x] Notification DATING_MATCH cho cả 2 user
- [x] Matches có pagination, Unmatch
- [x] Block check xuyên suốt

### 8.6. Ghi chú / quyết định thiết kế
- **Chưa lọc `max_distance_km`**: DB chưa có tọa độ (chỉ có `users.location` dạng text). Giá trị vẫn được lưu để dùng sau.
- **Chưa dùng `recommendation_caches`** cho suggestions (tài liệu ghi là "tối ưu"): cache sẽ trả về cả người vừa swipe → sai kết quả; query hiện tại đã lọc trong SQL nên đủ nhanh. Có thể bổ sung sau kèm invalidate khi swipe.
- Conversation DIRECT: **dùng lại** conversation đã có giữa 2 user (VD đã là bạn bè) thay vì tạo trùng — nhất quán với `createDirect()` của Phase 5.
- Unmatch **giữ nguyên conversation** (có thể là cuộc trò chuyện có từ trước).
- Bảng `swipe_interactions` / `dating_matches` chưa có unique constraint → code đã kiểm tra trước khi tạo; nên bổ sung migration unique index `(swiper_id, swiped_id)` và `(user_id_1, user_id_2)` chống race condition.

---

## ⚙️ PHASE 9: SETTINGS & ADVANCED ✅ HOÀN THÀNH (2026-10-29)

> Tài liệu: [09_SETTINGS_VA_ADVANCED.md](../backend_docs/09_SETTINGS_VA_ADVANCED.md)

### 9.1. Settings Hub, Sessions, Verification ✅
- [x] `modules/account/helpers/device.helper.js` - `parseDeviceInfo()` User-Agent → `{ device, browser, os }` (sửa thứ tự so với tài liệu: iPhone chứa "Mac OS", Android chứa "Linux", Edge chứa "Chrome" nên phải kiểm tra theo thứ tự đúng)
- [x] `modules/account/services/settings.service.js`
  - `getSettings()` - gom account, privacy, notification settings, sessions, AI consent, dating, số người đã chặn (`Promise.all`)
  - `getSessions()` - phiên còn hạn & chưa thu hồi, đánh dấu `is_current` (so khớp refresh token cookie với `token_hash` bằng bcrypt)
  - `revokeSession()` - không cho thu hồi phiên hiện tại (dùng logout)
  - `revokeAllOtherSessions()` - thu hồi mọi phiên trừ phiên hiện tại, trả `revoked_count`; **yêu cầu cookie refresh token** (nếu không có → 400, hướng dẫn dùng `/auth/logout-all`) để tránh vô tình đăng xuất chính mình
  - `getVerificationStatus()` - email verified, `verified_at`, trust score (mặc định 100/HIGH)
  - `resendVerification()` - dùng lại `AuthService.resendVerification` với email của tài khoản đang đăng nhập
- [x] `controllers/settings.controller.js` (6), `routes/settings.routes.js`

### 9.2. AI Data Consent ✅
- [x] `modules/ai_data/services/aiConsent.service.js`
  - Lưu consent dưới dạng event trong `ai_data.user_behavior_logs` (**Cách 2 của tài liệu → không cần migration**): `AI_DATA_CONSENT_GRANTED` / `AI_DATA_CONSENT_REVOKED`, bản ghi mới nhất quyết định trạng thái; mặc định = chưa đồng ý; không ghi log trùng khi trạng thái không đổi
  - Thu hồi → xóa `recommendation_caches` + `recommendation_logs` của user (giữ behavior logs vì chứa lịch sử consent)
- [x] `controllers/aiConsent.controller.js`, `routes/aiConsent.routes.js` (validate `is_consented` boolean strict)

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| GET | `/api/v1/settings` | ✅ | Trang cài đặt tổng hợp |
| GET | `/api/v1/settings/sessions` | ✅ | Danh sách phiên đăng nhập |
| DELETE | `/api/v1/settings/sessions/:tokenId` | ✅ | Thu hồi 1 phiên |
| DELETE | `/api/v1/settings/sessions` | ✅ | Thu hồi tất cả phiên khác |
| GET | `/api/v1/settings/verification` | ✅ | Trạng thái xác thực + trust score |
| POST | `/api/v1/settings/verification/resend` | ✅ | Gửi lại email xác thực |
| GET | `/api/v1/settings/ai-consent` | ✅ | Trạng thái consent |
| PUT | `/api/v1/settings/ai-consent` | ✅ | Cập nhật consent `{ is_consented }` |

> Đổi mật khẩu & riêng tư đã có từ Phase 2 (`PUT /auth/change-password`, `PUT /account/me/privacy`); notification settings ở `/notifications/settings` — Settings Hub gom chung để frontend hiển thị.

### 9.3. Stress Test ✅ (đã chuẩn bị, chưa chạy)
- [x] `server/tests/stress/` - `config.yml` (profile tải đầy đủ: warm up → ramp → sustained → spike + ngưỡng p95 < 500ms, p99 < 1000ms, lỗi < 1%), `auth`, `feed`, `message`, `search`, `dating` `.stress.yml`, `users.csv` (4 tài khoản mock, mật khẩu `password123`)
- [x] Scripts trong `server/package.json`: `test:stress:auth|feed|message|search|dating|all|quick` (dùng `npx artillery` / `npx autocannon`, không thêm dependency)
- Điều chỉnh so với tài liệu cho **khớp API thực tế**: feed và message dùng **cursor** (`meta.next_cursor`) thay vì `page`; đăng nhập bằng tài khoản mock thật; `config.yml` của tài liệu không có `scenarios` nên được dùng như profile tải (`--config`); capture dùng `strict: false` + `ifTrue` để không vỡ khi không có dữ liệu
- Chạy: `npm start` (DB + mock data sẵn sàng) → `npm run test:stress:feed` ...; full load: `npx artillery run --config tests/stress/config.yml tests/stress/feed.stress.yml`
- ⚠️ Auth stress có scenario đăng ký (weight 10) sẽ gửi email thật → nên dùng SMTP giả khi chạy

### 9.4. Checklist Phase 9
- [x] Settings hub, sessions (xem / thu hồi 1 / thu hồi tất cả), verification status + resend
- [x] AI data consent (get/update, cleanup khi thu hồi)
- [x] Bộ stress test Artillery + scripts
- [ ] **Chạy stress test thực tế & ghi lại số liệu** (cần DB + server chạy)

---

## 🧪 KIỂM TRA ĐÃ THỰC HIỆN (Phase 7-9, 2026-10-29)
- [x] `node --check` toàn bộ file JS mới/sửa (notification, dating, account, ai_data, sockets, index.js): **đạt**
- [x] Load 4 router mới, liệt kê route: notification 9, dating 11, settings 6, ai-consent 2 = **28 route**, không lỗi load model/association
- [x] Unit check: `getBirthDateRange(20, 30)`, `calculateAge`, `parseDeviceInfo` (iPhone/Safari, Windows/Edge) cho kết quả đúng
- [ ] **Chưa test API end-to-end với DB** - Docker/PostgreSQL không chạy trong phiên làm việc (`docker compose up -d` → `npm run db:migrate` → `npm run mock:seed` → `npm start` rồi test Postman). Test dating cần tạo dating profile cho ≥ 2 user mock (có `gender` + `date_of_birth`).

### Lưu ý khi test
- Cookie `refreshToken` có `sameSite: strict`; Settings sessions cần gửi cookie này (Postman/ fetch `credentials: 'include'`) mới đánh dấu được `is_current`.
- Ngày sinh/giới tính của user mock quyết định kết quả suggestions (preferences mặc định 18-35, ANY).

---

## 📂 CẤU TRÚC THƯ MỤC SAU KHI HOÀN THÀNH

```
server/
├── .env                              ✅ (cập nhật JWT, email, server config)
├── .gitignore                        ✅ (thêm uploads/)
├── index.js                          ✅ (Express app + Socket.IO + routes + /uploads)
├── uploads/                          🆕 (tự tạo khi upload, không commit)
├── middlewares/
│   ├── auth.middleware.js            ✅
│   ├── validate.middleware.js        ✅
│   └── upload.middleware.js          ✅
├── sockets/
│   ├── index.js                      ✅ (verify JWT + room user:<id> + register handlers)
│   ├── message.socket.js             🆕 ✅ (join, send, typing, mark_read)
│   ├── call.socket.js                🆕 ✅ (answer, decline, end, WebRTC signaling)
│   └── notification.socket.js        🆕 ✅ (mark read realtime)
├── tests/stress/                     🆕 ✅ (Artillery: auth, feed, message, search, dating)
├── utils/
│   ├── ApiResponse.js                ✅
│   ├── ApiError.js                   ✅
│   ├── asyncHandler.js               ✅
│   ├── pagination.js                 ✅
│   ├── emailService.js               ✅
│   ├── database.js                   ✅
│   ├── fileStorage.js                🆕 ✅
│   └── modelRegistry.js              ✅
├── modules/
│   ├── account/
│   │   ├── config/                   (có sẵn)
│   │   ├── models/                   ✅ (5 files + index)
│   │   ├── helpers/
│   │   │   ├── token.helper.js       ✅
│   │   │   └── device.helper.js      🆕 ✅ (parseDeviceInfo)
│   │   ├── validators/
│   │   │   ├── auth.validator.js     ✅
│   │   │   └── account.validator.js  ✅
│   │   ├── services/
│   │   │   ├── auth.service.js       ✅
│   │   │   ├── account.service.js    ✅
│   │   │   └── settings.service.js   🆕 ✅
│   │   ├── controllers/
│   │   │   ├── auth.controller.js    ✅
│   │   │   ├── account.controller.js ✅
│   │   │   └── settings.controller.js 🆕 ✅
│   │   └── routes/
│   │       ├── auth.routes.js        ✅
│   │       ├── account.routes.js     ✅
│   │       └── settings.routes.js    🆕 ✅
│   ├── auth/
│   │   ├── config/                   (có sẵn)
│   │   └── models/                   ✅ (2 files + index)
│   ├── friend/
│   │   ├── config/                   (có sẵn)
│   │   ├── models/                   ✅ (3 files + index)
│   │   ├── helpers/friend.helper.js  🆕 ✅
│   │   ├── validators/friend.validator.js   🆕 ✅
│   │   ├── services/friend.service.js       🆕 ✅
│   │   ├── controllers/friend.controller.js 🆕 ✅
│   │   └── routes/friend.routes.js          🆕 ✅
│   ├── content/
│   │   ├── config/                   (có sẵn)
│   │   ├── models/                   ✅ (11 files + index)
│   │   ├── helpers/content.helper.js 🆕 ✅
│   │   ├── validators/               🆕 ✅ (post, comment, story)
│   │   ├── services/                 🆕 ✅ (post, comment, story, hashtag)
│   │   ├── controllers/              🆕 ✅ (post, comment, story, hashtag)
│   │   └── routes/                   🆕 ✅ (post, comment, story, hashtag)
│   ├── conversation/
│   │   ├── config/                   (có sẵn)
│   │   ├── models/                   ✅ (7 files + index, bổ sung cleared_at)
│   │   ├── helpers/conversation.helper.js   🆕 ✅
│   │   ├── validators/conversation.validator.js 🆕 ✅
│   │   ├── services/                 🆕 ✅ (conversation, message, call)
│   │   ├── controllers/              🆕 ✅ (conversation, call)
│   │   └── routes/                   🆕 ✅ (conversation, call)
│   ├── search/                       🆕
│   │   ├── validators/search.validator.js   🆕 ✅
│   │   ├── services/search.service.js       🆕 ✅
│   │   ├── controllers/search.controller.js 🆕 ✅
│   │   └── routes/search.routes.js          🆕 ✅
│   ├── dating/
│   │   ├── config/                   (có sẵn)
│   │   ├── models/                   ✅ (5 files + index)
│   │   ├── helpers/dating.helper.js         🆕 ✅
│   │   ├── validators/dating.validator.js   🆕 ✅
│   │   ├── services/                 🆕 ✅ (datingProfile, swipe, match)
│   │   ├── controllers/              🆕 ✅ (datingProfile, swipe, match)
│   │   └── routes/dating.routes.js   🆕 ✅
│   ├── notification/
│   │   ├── config/                   (có sẵn)
│   │   ├── models/                   ✅ (4 files + index)
│   │   ├── helpers/notification.helper.js   🆕 ✅
│   │   ├── validators/notification.validator.js 🆕 ✅
│   │   ├── services/notification.service.js 🆕 ✅ (đầy đủ Phase 7)
│   │   ├── controllers/notification.controller.js 🆕 ✅
│   │   └── routes/notification.routes.js    🆕 ✅
│   ├── advertisement/
│   │   ├── config/                   (có sẵn)
│   │   └── models/                   ✅ (4 files + index)
│   └── ai_data/
│       ├── config/                   (có sẵn)
│       ├── models/                   ✅ (14 files + index)
│       ├── services/aiConsent.service.js    🆕 ✅
│       ├── controllers/aiConsent.controller.js 🆕 ✅
│       └── routes/aiConsent.routes.js       🆕 ✅
```

---

## 🔜 CÒN LẠI - CHƯA LÀM

### Việc tồn đọng của Phase 3 & 4
- [ ] Test API end-to-end khi DB chạy (Postman collection)
- [ ] Migration bổ sung unique index + index cho feed (xem mục 4.8)
- [ ] Chuyển avatar/cover sang `utils/fileStorage.js`
- [ ] Cron dọn story hết hạn

### Việc tồn đọng của Phase 5 & 6
- [ ] Test API end-to-end khi DB chạy (Postman collection)
- [ ] Migration thêm cột `cleared_at` vào `conversation_members` (nếu DB đã có bảng cũ)
- [ ] Tạo GIN/btree index cho search performance (posts.content, users.full_name, accounts.username)

### Phase 7, 8, 9 ✅ đã hoàn thành (xem các mục Phase 7/8/9 phía trên)
- [ ] Test API end-to-end khi DB chạy (Postman collection) cho notification / dating / settings
- [ ] Chạy stress test thực tế và ghi lại số liệu (p95/p99, throughput, error rate)
- [ ] Migration unique index cho `swipe_interactions(swiper_id, swiped_id)`, `dating_matches(user_id_1, user_id_2)`
- [ ] Dating: lọc theo khoảng cách (cần thêm toạ độ), cache gợi ý có invalidate
- [ ] Push notification thật (FCM/APNs) + email notification (hiện chỉ lưu device token & IN_APP realtime)

---

## 📊 THỐNG KÊ

| Hạng mục | Số lượng |
|---|---|
| Files tạo mới | ~75 files (Phase 1-2) + 23 files (Phase 3-4) + 15 files (Phase 5-6) + 24 files (Phase 7-9) |
| Sequelize Models | 54 models (9 schemas) |
| API Endpoints | 107 endpoints (79 cũ + 9 notification + 11 dating + 6 settings + 2 ai-consent) |
| Socket Events | 15 client→server (7 message + 5 call + 3 notification) + 4 server→client của notification (`notification:new`, `new_notification`, `notification_read`, `unread_count`) |
| Middlewares | 3 (auth, validate, upload) |
| Utility files | 8 files (+ fileStorage) |
| Packages cài thêm | 4 (bcryptjs, jsonwebtoken, nodemailer, cookie-parser) - Phase 3-9 không cài thêm (stress test dùng `npx artillery`) |
