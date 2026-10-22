# ✅ BACKEND TODO - TIẾN ĐỘ CÔNG VIỆC

> Cập nhật lần cuối: 2026-10-21 (hoàn thành Phase 3 - Friend & Phase 4 - Content)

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
│   └── index.js                      ✅ (verify JWT + room user:<id>)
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
│   │   │   └── token.helper.js       ✅
│   │   ├── validators/
│   │   │   ├── auth.validator.js     ✅
│   │   │   └── account.validator.js  ✅
│   │   ├── services/
│   │   │   ├── auth.service.js       ✅
│   │   │   └── account.service.js    ✅
│   │   ├── controllers/
│   │   │   ├── auth.controller.js    ✅
│   │   │   └── account.controller.js ✅
│   │   └── routes/
│   │       ├── auth.routes.js        ✅
│   │       └── account.routes.js     ✅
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
│   ├── dating/
│   │   ├── config/                   (có sẵn)
│   │   └── models/                   ✅ (5 files + index)
│   ├── conversation/
│   │   ├── config/                   (có sẵn)
│   │   └── models/                   ✅ (7 files + index)
│   ├── notification/
│   │   ├── config/                   (có sẵn)
│   │   ├── models/                   ✅ (4 files + index)
│   │   └── services/notification.service.js 🆕 ✅ (bản tối thiểu)
│   ├── advertisement/
│   │   ├── config/                   (có sẵn)
│   │   └── models/                   ✅ (4 files + index)
│   └── ai_data/
│       ├── config/                   (có sẵn)
│       └── models/                   ✅ (14 files + index)
```

---

## 🔜 CÒN LẠI - CHƯA LÀM

### Việc tồn đọng của Phase 3 & 4
- [ ] Test API end-to-end khi DB chạy (Postman collection)
- [ ] Migration bổ sung unique index + index cho feed (xem mục 4.8)
- [ ] Chuyển avatar/cover sang `utils/fileStorage.js`
- [ ] Cron dọn story hết hạn

### Phase 5: Conversation System 💬
- [ ] Tạo/Lấy danh sách conversation
- [ ] Gửi/Nhận tin nhắn realtime (Socket.IO)
- [ ] Gửi hình ảnh/file trong tin nhắn
- [ ] Tin nhắn đang chờ (message request)
- [ ] Read receipts & Xóa đoạn chat
- [ ] Call logs

### Phase 6: Search System 🔍
- [ ] Tìm kiếm người dùng
- [ ] Tìm kiếm bài viết
- [ ] Tìm kiếm hashtag
- [ ] Lưu lịch sử tìm kiếm

### Phase 7: Notification System 🔔
- [~] Notification Service (tạo & phân phối) - **đã có bản tối thiểu** (create + emit socket), cần thêm check settings, delivery log
- [ ] Danh sách thông báo (pagination)
- [~] Realtime notification (Socket.IO) - socket đã verify JWT + room `user:<id>`, event `notification:new`
- [ ] Cài đặt thông báo

### Phase 8: Dating System 💕
- [ ] Dating Profile (CRUD)
- [ ] Preferences & Gợi ý matching
- [ ] Swipe & Auto-match
- [ ] Dating conversation

### Phase 9: Settings & Advanced ⚙️
- [ ] Cài đặt tài khoản
- [ ] Quản lý phiên đăng nhập
- [ ] AI Data consent
- [ ] Stress Test

---

## 📊 THỐNG KÊ

| Hạng mục | Số lượng |
|---|---|
| Files tạo mới | ~75 files (Phase 1-2) + 23 files (Phase 3-4) |
| Sequelize Models | 54 models (9 schemas) |
| API Endpoints | 57 endpoints (11 auth + 7 account + 13 friend + 14 post + 4 comment + 6 story + 2 hashtag) |
| Middlewares | 3 (auth, validate, upload) |
| Utility files | 8 files (+ fileStorage) |
| Packages cài thêm | 4 (bcryptjs, jsonwebtoken, nodemailer, cookie-parser) - Phase 3-4 không cài thêm |
