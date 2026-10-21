# ✅ BACKEND TODO - TIẾN ĐỘ CÔNG VIỆC

> Cập nhật lần cuối: 2026-10-16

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

## 📂 CẤU TRÚC THƯ MỤC SAU KHI HOÀN THÀNH

```
server/
├── .env                              ✅ (cập nhật JWT, email, server config)
├── index.js                          ✅ (Express app + Socket.IO + routes)
├── middlewares/
│   ├── auth.middleware.js            ✅
│   ├── validate.middleware.js        ✅
│   └── upload.middleware.js          ✅
├── sockets/
│   └── index.js                      ✅
├── utils/
│   ├── ApiResponse.js                ✅
│   ├── ApiError.js                   ✅
│   ├── asyncHandler.js               ✅
│   ├── pagination.js                 ✅
│   ├── emailService.js               ✅
│   ├── database.js                   ✅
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
│   │   └── models/                   ✅ (3 files + index)
│   ├── content/
│   │   ├── config/                   (có sẵn)
│   │   └── models/                   ✅ (11 files + index)
│   ├── dating/
│   │   ├── config/                   (có sẵn)
│   │   └── models/                   ✅ (5 files + index)
│   ├── conversation/
│   │   ├── config/                   (có sẵn)
│   │   └── models/                   ✅ (7 files + index)
│   ├── notification/
│   │   ├── config/                   (có sẵn)
│   │   └── models/                   ✅ (4 files + index)
│   ├── advertisement/
│   │   ├── config/                   (có sẵn)
│   │   └── models/                   ✅ (4 files + index)
│   └── ai_data/
│       ├── config/                   (có sẵn)
│       └── models/                   ✅ (14 files + index)
```

---

## 🔜 CÒN LẠI - CHƯA LÀM

### Phase 3: Friend System 👥
- [ ] Gửi/Chấp nhận/Từ chối lời mời kết bạn
- [ ] Danh sách bạn bè (pagination)
- [ ] Hủy kết bạn
- [ ] Chặn/Bỏ chặn người dùng

### Phase 4: Content System 📝
- [ ] CRUD bài viết (kèm media upload)
- [ ] News Feed (lazy fetch)
- [ ] Like/Reaction bài viết
- [ ] Comment (CRUD + reply)
- [ ] Like comment
- [ ] Lưu bài viết & Chia sẻ
- [ ] Hashtag system
- [ ] Story (CRUD + viewer)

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
- [ ] Notification Service (tạo & phân phối)
- [ ] Danh sách thông báo (pagination)
- [ ] Realtime notification (Socket.IO)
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
| Files tạo mới | ~75 files |
| Sequelize Models | 54 models (9 schemas) |
| API Endpoints | 18 endpoints (11 auth + 7 account) |
| Middlewares | 3 (auth, validate, upload) |
| Utility files | 7 files |
| Packages cài thêm | 4 (bcryptjs, jsonwebtoken, nodemailer, cookie-parser) |
