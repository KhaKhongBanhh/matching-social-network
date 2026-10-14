# 📋 TỔNG QUAN DỰ ÁN BACKEND - MATCHING SOCIAL NETWORK

> Tài liệu mô tả toàn bộ chức năng, công việc cần làm và kế hoạch phát triển backend cho dự án Matching Social Network.

---

## 📌 1. TỔNG QUAN HỆ THỐNG

### 1.1. Công nghệ sử dụng

| Thành phần | Công nghệ |
|---|---|
| Runtime | Node.js |
| Framework | Express.js v5 |
| Database | PostgreSQL 16 (Docker) |
| ORM | Sequelize v6 |
| Realtime | Socket.IO v4 |
| File Upload | Multer v2 |
| Validation | express-validator v7 |
| Security | Helmet, CORS |
| Logger | Morgan |
| Dev Tools | Nodemon, Sequelize CLI |

### 1.2. Kiến trúc Database

Dự án sử dụng **PostgreSQL schemas** để phân tách các module logic:

| Schema | Mô tả | Số bảng |
|---|---|---|
| `account` | Quản lý tài khoản, user, profile | 5 bảng |
| `auth` | Xác thực, refresh token, OAuth | 2 bảng |
| `friend` | Kết bạn, chặn người dùng | 3 bảng |
| `content` | Bài viết, story, comment, hashtag | 11 bảng |
| `dating` | Hẹn hò, swipe, matching | 5 bảng |
| `conversation` | Tin nhắn, cuộc gọi | 7 bảng |
| `notification` | Thông báo, thiết bị, cài đặt | 4 bảng |
| `advertisement` | Quảng cáo, targeting, thống kê | 4 bảng |
| `ai_data` | AI, moderation, recommendation | 13 bảng |

**Tổng cộng: 9 schemas, 54 bảng**

### 1.3. Kiến trúc Modules (server/modules/)

Mỗi module trong dự án được tổ chức theo cấu trúc:

```
modules/
├── account/         # Quản lý tài khoản & profile
├── auth/            # Xác thực & phân quyền
├── friend/          # Kết bạn & chặn
├── content/         # Bài viết, story, comment
├── dating/          # Hẹn hò
├── conversation/    # Tin nhắn & cuộc gọi
├── notification/    # Thông báo
├── advertisement/   # Quảng cáo
└── ai_data/         # Dữ liệu AI
```

Mỗi module sẽ có cấu trúc con:

```
module_name/
├── config/              # Cấu hình riêng của module (đã có sẵn)
├── models/              # Sequelize models
├── controllers/         # Xử lý logic request/response
├── services/            # Business logic
├── routes/              # Định nghĩa API routes
├── validators/          # Validation rules (express-validator)
└── helpers/             # Hàm tiện ích riêng của module
```

---

## 📌 2. DANH SÁCH TOÀN BỘ CHỨC NĂNG CẦN LÀM

### 2.1. Module Authentication & Account (Nền tảng)

| # | Chức năng | Mô tả | Độ ưu tiên |
|---|---|---|---|
| A1 | Setup project foundation | Cấu hình Express, middleware, error handler, cấu trúc thư mục | 🔴 Cao |
| A2 | Sequelize Models | Tạo tất cả Sequelize models cho 9 schemas | 🔴 Cao |
| A3 | Đăng ký tài khoản | Đăng ký bằng email + password, tạo account & user | 🔴 Cao |
| A4 | Xác thực email | Gửi OTP/token qua email để verify tài khoản | 🔴 Cao |
| A5 | Đăng nhập | Đăng nhập bằng email + password, trả JWT | 🔴 Cao |
| A6 | Refresh Token | Cơ chế refresh access token, quản lý phiên đăng nhập | 🔴 Cao |
| A7 | Quên mật khẩu | Gửi OTP/token qua email, cho phép reset password | 🔴 Cao |
| A8 | Đăng xuất | Revoke refresh token, xóa phiên đăng nhập | 🔴 Cao |
| A9 | Đổi mật khẩu | Thay đổi mật khẩu khi đã đăng nhập | 🟡 Trung bình |
| A10 | Cập nhật profile | CRUD thông tin user profile (avatar, bio, cover,...) | 🟡 Trung bình |
| A11 | Xem trang cá nhân | API lấy thông tin trang cá nhân (public/private) | 🟡 Trung bình |
| A12 | Cài đặt riêng tư | Thay đổi privacy_level (PUBLIC/FRIENDS/PRIVATE) | 🟢 Thấp |
| A13 | Xác thực qua thiết bị khác | Đăng nhập trên thiết bị mới cần xác thực | 🟢 Thấp |

### 2.2. Module Friend (Bạn bè)

| # | Chức năng | Mô tả | Độ ưu tiên |
|---|---|---|---|
| F1 | Gửi lời mời kết bạn | Tạo friend_request với status PENDING | 🔴 Cao |
| F2 | Chấp nhận/Từ chối lời mời | Cập nhật status -> ACCEPTED/REJECTED, tạo friendship | 🔴 Cao |
| F3 | Hủy lời mời đã gửi | Cập nhật status -> CANCELLED | 🔴 Cao |
| F4 | Danh sách bạn bè | Lấy danh sách bạn bè của user (có pagination) | 🔴 Cao |
| F5 | Hủy kết bạn | Xóa friendship | 🟡 Trung bình |
| F6 | Chặn người dùng | Tạo user_block, tự động hủy friendship nếu có | 🟡 Trung bình |
| F7 | Bỏ chặn người dùng | Xóa user_block | 🟡 Trung bình |
| F8 | Danh sách người bị chặn | Lấy danh sách user đã bị chặn | 🟢 Thấp |
| F9 | Danh sách lời mời chờ | Lấy danh sách lời mời kết bạn đang pending | 🟡 Trung bình |

### 2.3. Module Content (Bài viết & Story)

| # | Chức năng | Mô tả | Độ ưu tiên |
|---|---|---|---|
| C1 | Tạo bài viết | Tạo post kèm media (hình ảnh/video) và hashtag | 🔴 Cao |
| C2 | Sửa bài viết | Cập nhật content, visibility, media | 🔴 Cao |
| C3 | Xóa bài viết | Soft delete (is_deleted = true) | 🔴 Cao |
| C4 | Xem bài viết | Lấy chi tiết 1 bài viết (kèm media, reactions count) | 🔴 Cao |
| C5 | News Feed | Lấy danh sách bài viết của bạn bè + public (lazy fetch) | 🔴 Cao |
| C6 | Like/Reaction bài viết | Tạo/sửa/xóa post_reaction (LIKE, LOVE, HAHA,...) | 🔴 Cao |
| C7 | Bình luận bài viết | Tạo comment (hỗ trợ reply - parent_comment_id) | 🔴 Cao |
| C8 | Sửa/Xóa bình luận | Cập nhật/soft delete comment | 🟡 Trung bình |
| C9 | Like bình luận | Tạo/xóa comment_like | 🟡 Trung bình |
| C10 | Lưu bài viết | Tạo/xóa saved_post | 🟡 Trung bình |
| C11 | Danh sách bài viết đã lưu | Lấy danh sách saved_posts của user | 🟡 Trung bình |
| C12 | Chia sẻ bài viết | Tạo post_share | 🟡 Trung bình |
| C13 | Hashtag | Tạo hashtag khi tạo bài, tìm bài theo hashtag | 🟡 Trung bình |
| C14 | Danh sách bài viết của tôi | Lấy bài viết theo user_id | 🟡 Trung bình |
| C15 | Tạo Story | Upload story (hình/video) với thời hạn 24h | 🟡 Trung bình |
| C16 | Xem Story | Lấy danh sách story của bạn bè, đánh dấu đã xem | 🟡 Trung bình |
| C17 | Xóa Story | Xóa story do mình tạo | 🟢 Thấp |

### 2.4. Module Conversation (Tin nhắn)

| # | Chức năng | Mô tả | Độ ưu tiên |
|---|---|---|---|
| M1 | Danh sách hộp thoại | Lấy danh sách conversations (lazy fetch) | 🔴 Cao |
| M2 | Tạo hộp thoại | Tạo conversation DIRECT/GROUP | 🔴 Cao |
| M3 | Gửi tin nhắn text | Gửi message qua Socket.IO (realtime) | 🔴 Cao |
| M4 | Gửi hình ảnh/file | Upload file -> lưu URL vào message_attachments | 🔴 Cao |
| M5 | Danh sách tin nhắn | Lấy messages theo conversation_id (lazy fetch) | 🔴 Cao |
| M6 | Tin nhắn đang chờ | Tin nhắn từ người chưa kết bạn (message request) | 🟡 Trung bình |
| M7 | Đánh dấu đã đọc | Tạo message_read_receipt | 🟡 Trung bình |
| M8 | Xóa đoạn chat | Xóa toàn bộ messages trong conversation (cho mình) | 🟡 Trung bình |
| M9 | Call log | Lưu log cuộc gọi audio/video | 🟢 Thấp |
| M10 | Tắt thông báo conversation | Cập nhật notification setting cho conversation | 🟢 Thấp |
| M11 | Xem hình ảnh trong chat | Lấy danh sách media attachments của conversation | 🟢 Thấp |

### 2.5. Module Search (Tìm kiếm)

| # | Chức năng | Mô tả | Độ ưu tiên |
|---|---|---|---|
| S1 | Tìm kiếm người dùng | Tìm user theo username/full_name | 🔴 Cao |
| S2 | Tìm kiếm bài viết | Tìm post theo nội dung | 🟡 Trung bình |
| S3 | Tìm kiếm hashtag | Tìm hashtag theo tên, trả về danh sách bài viết | 🟡 Trung bình |
| S4 | Lưu lịch sử tìm kiếm | Ghi search_logs vào ai_data schema | 🟢 Thấp |

### 2.6. Module Notification (Thông báo)

| # | Chức năng | Mô tả | Độ ưu tiên |
|---|---|---|---|
| N1 | Tạo thông báo | Service tạo notification khi có event (like, comment,...) | 🔴 Cao |
| N2 | Danh sách thông báo | Lấy notifications theo recipient_id (lazy fetch) | 🔴 Cao |
| N3 | Đánh dấu đã đọc | Cập nhật is_read = true | 🟡 Trung bình |
| N4 | Realtime notification | Push notification qua Socket.IO | 🟡 Trung bình |
| N5 | Cài đặt thông báo | CRUD user_notification_settings | 🟢 Thấp |
| N6 | Device token | Đăng ký/cập nhật device token cho push notification | 🟢 Thấp |

### 2.7. Module Dating (Hẹn hò)

| # | Chức năng | Mô tả | Độ ưu tiên |
|---|---|---|---|
| D1 | Tạo dating profile | Tạo/cập nhật dating_profile + media | 🟡 Trung bình |
| D2 | Cài đặt sở thích | CRUD dating_preferences (tuổi, giới tính, khoảng cách) | 🟡 Trung bình |
| D3 | Gợi ý matching | Lấy danh sách gợi ý dựa trên preferences | 🟡 Trung bình |
| D4 | Swipe (Like/Dislike) | Tạo swipe_interaction (LEFT/RIGHT/SUPER) | 🟡 Trung bình |
| D5 | Matching | Kiểm tra 2 người cùng swipe RIGHT -> tạo dating_match | 🟡 Trung bình |
| D6 | Danh sách matches | Lấy danh sách dating_matches đang active | 🟡 Trung bình |
| D7 | Dating message | Tạo conversation riêng cho dating match | 🟢 Thấp |

### 2.8. Module Cài đặt (Settings)

| # | Chức năng | Mô tả | Độ ưu tiên |
|---|---|---|---|
| ST1 | Xác thực tài khoản | Verify account (email verification status) | 🟡 Trung bình |
| ST2 | Cung cấp dữ liệu cho AI | API cho phép user đồng ý/từ chối cung cấp dữ liệu | 🟢 Thấp |
| ST3 | Quản lý phiên đăng nhập | Xem/thu hồi refresh tokens trên các thiết bị | 🟢 Thấp |

### 2.9. Yêu cầu phi chức năng

| # | Yêu cầu | Mô tả | Độ ưu tiên |
|---|---|---|---|
| NF1 | Lazy Fetching (Pagination) | Cursor-based hoặc offset pagination cho post, message | 🔴 Cao |
| NF2 | Error Handling | Global error handler, custom error classes | 🔴 Cao |
| NF3 | Authentication Middleware | JWT verify middleware cho protected routes | 🔴 Cao |
| NF4 | Validation Middleware | express-validator rules cho tất cả input | 🔴 Cao |
| NF5 | Socket.IO Setup | Thiết lập Socket.IO server cho realtime features | 🔴 Cao |
| NF6 | File Upload | Cấu hình Multer cho upload hình ảnh/video | 🟡 Trung bình |
| NF7 | Stress Test | Load testing với Artillery hoặc k6 | 🟢 Thấp |

---

## 📌 3. KẾ HOẠCH PHÁT TRIỂN (PLAN)

### Phase 1: Foundation (Nền tảng) ⚙️

> Xây dựng nền tảng hệ thống, cấu hình cơ bản để tất cả module có thể hoạt động.

| Bước | Công việc | File tài liệu chi tiết |
|---|---|---|
| 1.1 | Setup Express App, middleware, error handler | [01_SETUP_PROJECT.md](./01_SETUP_PROJECT.md) |
| 1.2 | Tạo tất cả Sequelize Models cho 9 schemas | [01_SETUP_PROJECT.md](./01_SETUP_PROJECT.md) |
| 1.3 | Thiết lập Socket.IO server | [01_SETUP_PROJECT.md](./01_SETUP_PROJECT.md) |
| 1.4 | Tạo utility functions (response, pagination, error) | [01_SETUP_PROJECT.md](./01_SETUP_PROJECT.md) |

### Phase 2: Authentication & Account 🔐

> Xây dựng hệ thống xác thực - nền tảng bắt buộc trước khi làm bất kỳ module nào khác.

| Bước | Công việc | File tài liệu chi tiết |
|---|---|---|
| 2.1 | Đăng ký tài khoản (Register) | [02_AUTH_VA_ACCOUNT.md](./02_AUTH_VA_ACCOUNT.md) |
| 2.2 | Xác thực email (Email Verification) | [02_AUTH_VA_ACCOUNT.md](./02_AUTH_VA_ACCOUNT.md) |
| 2.3 | Đăng nhập (Login + JWT) | [02_AUTH_VA_ACCOUNT.md](./02_AUTH_VA_ACCOUNT.md) |
| 2.4 | Refresh Token | [02_AUTH_VA_ACCOUNT.md](./02_AUTH_VA_ACCOUNT.md) |
| 2.5 | Quên mật khẩu (Forgot Password) | [02_AUTH_VA_ACCOUNT.md](./02_AUTH_VA_ACCOUNT.md) |
| 2.6 | Đăng xuất (Logout) | [02_AUTH_VA_ACCOUNT.md](./02_AUTH_VA_ACCOUNT.md) |
| 2.7 | Đổi mật khẩu | [02_AUTH_VA_ACCOUNT.md](./02_AUTH_VA_ACCOUNT.md) |
| 2.8 | Quản lý Profile (CRUD) | [02_AUTH_VA_ACCOUNT.md](./02_AUTH_VA_ACCOUNT.md) |
| 2.9 | Trang cá nhân & Cài đặt riêng tư | [02_AUTH_VA_ACCOUNT.md](./02_AUTH_VA_ACCOUNT.md) |

### Phase 3: Friend System 👥

> Hệ thống kết bạn - cần thiết cho news feed, message, và nhiều module khác.

| Bước | Công việc | File tài liệu chi tiết |
|---|---|---|
| 3.1 | Gửi/Chấp nhận/Từ chối lời mời kết bạn | [03_FRIEND_SYSTEM.md](./03_FRIEND_SYSTEM.md) |
| 3.2 | Danh sách bạn bè (pagination) | [03_FRIEND_SYSTEM.md](./03_FRIEND_SYSTEM.md) |
| 3.3 | Hủy kết bạn | [03_FRIEND_SYSTEM.md](./03_FRIEND_SYSTEM.md) |
| 3.4 | Chặn/Bỏ chặn người dùng | [03_FRIEND_SYSTEM.md](./03_FRIEND_SYSTEM.md) |

### Phase 4: Content System 📝

> Bài viết, story, comment, reaction - phần cốt lõi của mạng xã hội.

| Bước | Công việc | File tài liệu chi tiết |
|---|---|---|
| 4.1 | CRUD bài viết (kèm media upload) | [04_CONTENT_SYSTEM.md](./04_CONTENT_SYSTEM.md) |
| 4.2 | News Feed (lazy fetch) | [04_CONTENT_SYSTEM.md](./04_CONTENT_SYSTEM.md) |
| 4.3 | Like/Reaction bài viết | [04_CONTENT_SYSTEM.md](./04_CONTENT_SYSTEM.md) |
| 4.4 | Comment (CRUD + reply) | [04_CONTENT_SYSTEM.md](./04_CONTENT_SYSTEM.md) |
| 4.5 | Like comment | [04_CONTENT_SYSTEM.md](./04_CONTENT_SYSTEM.md) |
| 4.6 | Lưu bài viết & Chia sẻ | [04_CONTENT_SYSTEM.md](./04_CONTENT_SYSTEM.md) |
| 4.7 | Hashtag system | [04_CONTENT_SYSTEM.md](./04_CONTENT_SYSTEM.md) |
| 4.8 | Story (CRUD + viewer) | [04_CONTENT_SYSTEM.md](./04_CONTENT_SYSTEM.md) |

### Phase 5: Conversation System 💬

> Hệ thống tin nhắn realtime - một trong những chức năng quan trọng nhất.

| Bước | Công việc | File tài liệu chi tiết |
|---|---|---|
| 5.1 | Tạo/Lấy danh sách conversation | [05_CONVERSATION_SYSTEM.md](./05_CONVERSATION_SYSTEM.md) |
| 5.2 | Gửi/Nhận tin nhắn realtime (Socket.IO) | [05_CONVERSATION_SYSTEM.md](./05_CONVERSATION_SYSTEM.md) |
| 5.3 | Gửi hình ảnh/file trong tin nhắn | [05_CONVERSATION_SYSTEM.md](./05_CONVERSATION_SYSTEM.md) |
| 5.4 | Tin nhắn đang chờ (message request) | [05_CONVERSATION_SYSTEM.md](./05_CONVERSATION_SYSTEM.md) |
| 5.5 | Read receipts & Xóa đoạn chat | [05_CONVERSATION_SYSTEM.md](./05_CONVERSATION_SYSTEM.md) |
| 5.6 | Call logs | [05_CONVERSATION_SYSTEM.md](./05_CONVERSATION_SYSTEM.md) |

### Phase 6: Search System 🔍

> Tìm kiếm người dùng, bài viết, hashtag.

| Bước | Công việc | File tài liệu chi tiết |
|---|---|---|
| 6.1 | Tìm kiếm người dùng | [06_SEARCH_SYSTEM.md](./06_SEARCH_SYSTEM.md) |
| 6.2 | Tìm kiếm bài viết | [06_SEARCH_SYSTEM.md](./06_SEARCH_SYSTEM.md) |
| 6.3 | Tìm kiếm hashtag | [06_SEARCH_SYSTEM.md](./06_SEARCH_SYSTEM.md) |
| 6.4 | Lưu lịch sử tìm kiếm | [06_SEARCH_SYSTEM.md](./06_SEARCH_SYSTEM.md) |

### Phase 7: Notification System 🔔

> Hệ thống thông báo realtime cho tất cả sự kiện.

| Bước | Công việc | File tài liệu chi tiết |
|---|---|---|
| 7.1 | Notification Service (tạo & phân phối) | [07_NOTIFICATION_SYSTEM.md](./07_NOTIFICATION_SYSTEM.md) |
| 7.2 | Danh sách thông báo (pagination) | [07_NOTIFICATION_SYSTEM.md](./07_NOTIFICATION_SYSTEM.md) |
| 7.3 | Realtime notification (Socket.IO) | [07_NOTIFICATION_SYSTEM.md](./07_NOTIFICATION_SYSTEM.md) |
| 7.4 | Cài đặt thông báo | [07_NOTIFICATION_SYSTEM.md](./07_NOTIFICATION_SYSTEM.md) |

### Phase 8: Dating System 💕

> Hệ thống hẹn hò với swipe, matching, và conversation riêng.

| Bước | Công việc | File tài liệu chi tiết |
|---|---|---|
| 8.1 | Dating Profile (CRUD) | [08_DATING_SYSTEM.md](./08_DATING_SYSTEM.md) |
| 8.2 | Preferences & Gợi ý matching | [08_DATING_SYSTEM.md](./08_DATING_SYSTEM.md) |
| 8.3 | Swipe & Auto-match | [08_DATING_SYSTEM.md](./08_DATING_SYSTEM.md) |
| 8.4 | Dating conversation | [08_DATING_SYSTEM.md](./08_DATING_SYSTEM.md) |

### Phase 9: Settings & Advanced ⚙️

> Các chức năng cài đặt và tính năng nâng cao.

| Bước | Công việc | File tài liệu chi tiết |
|---|---|---|
| 9.1 | Cài đặt tài khoản (đổi mật khẩu, riêng tư) | [09_SETTINGS_VA_ADVANCED.md](./09_SETTINGS_VA_ADVANCED.md) |
| 9.2 | Quản lý phiên đăng nhập | [09_SETTINGS_VA_ADVANCED.md](./09_SETTINGS_VA_ADVANCED.md) |
| 9.3 | AI Data consent | [09_SETTINGS_VA_ADVANCED.md](./09_SETTINGS_VA_ADVANCED.md) |
| 9.4 | Stress Test | [09_SETTINGS_VA_ADVANCED.md](./09_SETTINGS_VA_ADVANCED.md) |

---

## 📌 4. SƠ ĐỒ PHỤ THUỘC GIỮA CÁC PHASE

```
Phase 1 (Foundation)
    │
    ▼
Phase 2 (Auth & Account) ─── bắt buộc trước tất cả
    │
    ├──▶ Phase 3 (Friend) ─── cần cho News Feed, Message
    │       │
    │       ├──▶ Phase 4 (Content) ─── cần friend để lọc bài viết
    │       │       │
    │       │       ├──▶ Phase 6 (Search) ─── cần content để tìm kiếm
    │       │       │
    │       │       └──▶ Phase 7 (Notification) ─── cần content events
    │       │
    │       └──▶ Phase 5 (Conversation) ─── cần friend cho message request
    │
    └──▶ Phase 8 (Dating) ─── cần auth, có thể làm song song từ Phase 3
            │
            └──▶ Phase 9 (Settings & Advanced) ─── cuối cùng
```

---

## 📌 5. DANH SÁCH FILE TÀI LIỆU CHI TIẾT

| File | Nội dung |
|---|---|
| [01_SETUP_PROJECT.md](./01_SETUP_PROJECT.md) | Thiết lập nền tảng dự án, cấu trúc, models, utilities |
| [02_AUTH_VA_ACCOUNT.md](./02_AUTH_VA_ACCOUNT.md) | Xác thực, đăng ký, đăng nhập, quản lý tài khoản & profile |
| [03_FRIEND_SYSTEM.md](./03_FRIEND_SYSTEM.md) | Hệ thống kết bạn, chặn người dùng |
| [04_CONTENT_SYSTEM.md](./04_CONTENT_SYSTEM.md) | Bài viết, story, comment, reaction, hashtag |
| [05_CONVERSATION_SYSTEM.md](./05_CONVERSATION_SYSTEM.md) | Tin nhắn realtime, file attachment, call log |
| [06_SEARCH_SYSTEM.md](./06_SEARCH_SYSTEM.md) | Tìm kiếm người dùng, bài viết, hashtag |
| [07_NOTIFICATION_SYSTEM.md](./07_NOTIFICATION_SYSTEM.md) | Thông báo realtime, cài đặt thông báo |
| [08_DATING_SYSTEM.md](./08_DATING_SYSTEM.md) | Hẹn hò, swipe, matching |
| [09_SETTINGS_VA_ADVANCED.md](./09_SETTINGS_VA_ADVANCED.md) | Cài đặt, quản lý phiên, stress test |

---

> 📝 **Ghi chú**: Mỗi file tài liệu chi tiết chứa hướng dẫn step-by-step cụ thể cho từng chức năng, bao gồm: API endpoints, request/response format, business logic, validation rules, và code structure.
