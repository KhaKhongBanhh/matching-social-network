# Bản Phác Thảo Thiết Kế Cơ Sở Dữ Liệu
## Hệ thống: Matching Social Network
## Database: PostgreSQL (1 DB duy nhất, chia schema theo service)

---

## Kiến trúc 10 Microservices

| # | Service (Module) | Chức năng chính |
|:---:|:---|:---|
| 1 | **account** | Tài khoản, hồ sơ người dùng, admin, xác minh danh tính |
| 2 | **auth** | Xác thực, phiên đăng nhập, refresh token |
| 3 | **friend** | Kết bạn, bạn bè, chặn người dùng |
| 4 | **content** | Bài viết, story, bình luận, cảm xúc, hashtag |
| 5 | **dating** | Hẹn hò, swipe, match, hồ sơ hẹn hò |
| 6 | **conversation** | Tin nhắn realtime, nhóm chat, gọi thoại/video |
| 7 | **notification** | Thông báo đẩy, lịch sử giao nhận |
| 8 | **advertisement** | Quảng cáo, nhắm mục tiêu, thống kê hiển thị |
| 9 | **ai_data** | AI kiểm duyệt, recommendation, trust score, báo cáo, hành vi người dùng |
| 10 | **ai_service** | Python AI engine: huấn luyện model, inference, embedding |

---

## 1. Service: account
> Quản lý tài khoản hệ thống (cả User lẫn Admin), hồ sơ cá nhân, xác minh danh tính.

**Bảng accounts**
accounts
- account_id VARCHAR(50) PK
- username VARCHAR(50) UNIQUE NOT NULL
- email VARCHAR(255) UNIQUE NOT NULL
- password_hash VARCHAR(255) NOT NULL
- role ENUM('USER', 'ADMIN') NOT NULL DEFAULT 'USER'
- is_email_verified BOOLEAN DEFAULT FALSE
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

---

**Bảng users**
users
- user_id VARCHAR(50) PK
- account_id VARCHAR(50) UNIQUE NOT NULL FK -> accounts(account_id) ON DELETE CASCADE
- status ENUM('ACTIVE', 'INACTIVE', 'BLOCKED', 'DELETED') NOT NULL DEFAULT 'ACTIVE'
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

---

**Bảng user_profiles**
user_profiles
- user_id VARCHAR(50) PK FK -> users(user_id) ON DELETE CASCADE
- display_name VARCHAR(100) NOT NULL
- avatar_url VARCHAR(500)
- cover_url VARCHAR(500)
- bio TEXT
- gender ENUM('MALE', 'FEMALE', 'OTHER')
- birth_date DATE
- address VARCHAR(255)
- latitude DECIMAL(10,7)
- longitude DECIMAL(10,7)
- phone VARCHAR(20)
- website_url VARCHAR(255)
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

> latitude/longitude: vị trí địa lý (dùng cho dating & recommendation theo khoảng cách)
> website_url: link cá nhân/portfolio

---

**Bảng user_verifications**
user_verifications
- verification_id VARCHAR(50) PK
- user_id VARCHAR(50) NOT NULL FK -> users(user_id) ON DELETE CASCADE
- id_card_number VARCHAR(255) NOT NULL
- id_image_front_url VARCHAR(500) NOT NULL
- id_image_back_url VARCHAR(500) NOT NULL
- selfie_image_url VARCHAR(500) NOT NULL
- status ENUM('PENDING', 'APPROVED', 'REJECTED') DEFAULT 'PENDING'
- rejection_reason TEXT
- reviewed_by VARCHAR(50) FK -> admin_profiles(admin_id)
- verified_at TIMESTAMP NULL
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

---

**Bảng admin_profiles**
admin_profiles
- admin_id VARCHAR(50) PK
- account_id VARCHAR(50) UNIQUE NOT NULL FK -> accounts(account_id) ON DELETE CASCADE
- full_name VARCHAR(100) NOT NULL
- department VARCHAR(100)
- permissions JSONB DEFAULT '[]'
- status ENUM('ACTIVE', 'INACTIVE', 'BLOCKED') DEFAULT 'ACTIVE'
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

> permissions JSONB: ["MANAGE_USERS", "MANAGE_CONTENT", "MANAGE_REPORTS", "MANAGE_ADS", "MANAGE_SYSTEM"]

---

## 2. Service: auth
> Quản lý phiên đăng nhập, refresh token, đăng nhập qua mạng xã hội (OAuth).

**Bảng refresh_tokens**
refresh_tokens
- token_id VARCHAR(50) PK
- account_id VARCHAR(50) NOT NULL FK -> accounts(account_id) ON DELETE CASCADE
- token_hash VARCHAR(255) UNIQUE NOT NULL
- device_info VARCHAR(255)
- ip_address VARCHAR(45)
- expires_at TIMESTAMP NOT NULL
- is_revoked BOOLEAN DEFAULT FALSE
- revoked_at TIMESTAMP NULL
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

---

**Bảng oauth_providers**
oauth_providers
- provider_id VARCHAR(50) PK
- account_id VARCHAR(50) NOT NULL FK -> accounts(account_id) ON DELETE CASCADE
- provider_name ENUM('GOOGLE', 'FACEBOOK', 'APPLE') NOT NULL
- provider_user_id VARCHAR(255) NOT NULL
- access_token TEXT
- refresh_token TEXT
- token_expires_at TIMESTAMP NULL
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
- UNIQUE(provider_name, provider_user_id)

---

## 3. Service: friend
> Quản lý quan hệ bạn bè, lời mời kết bạn, chặn người dùng.

**Bảng friend_requests**
friend_requests
- request_id VARCHAR(50) PK
- sender_id VARCHAR(50) NOT NULL FK -> users(user_id)
- receiver_id VARCHAR(50) NOT NULL FK -> users(user_id)
- status ENUM('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED') DEFAULT 'PENDING'
- message VARCHAR(255)
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- responded_at TIMESTAMP NULL
- UNIQUE(sender_id, receiver_id)

---

**Bảng friendships**
friendships
- friendship_id VARCHAR(50) PK
- user_id_1 VARCHAR(50) NOT NULL FK -> users(user_id)
- user_id_2 VARCHAR(50) NOT NULL FK -> users(user_id)
- user_1_friend_type ENUM('NORMAL', 'CLOSE', 'RESTRICTED') DEFAULT 'NORMAL'
- user_2_friend_type ENUM('NORMAL', 'CLOSE', 'RESTRICTED') DEFAULT 'NORMAL'
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- UNIQUE(user_id_1, user_id_2)
- CHECK(user_id_1 < user_id_2)

> CHECK(user_id_1 < user_id_2): đảm bảo không lưu trùng theo thứ tự đảo ngược

---

**Bảng user_blocks**
user_blocks
- blocker_id VARCHAR(50) NOT NULL FK -> users(user_id)
- blocked_id VARCHAR(50) NOT NULL FK -> users(user_id)
- block_scope ENUM('ALL', 'SOCIAL', 'DATING', 'MESSAGE') DEFAULT 'ALL'
- reason VARCHAR(255)
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- PRIMARY KEY(blocker_id, blocked_id)

---

## 4. Service: content
> Quản lý bài viết, story, bình luận, cảm xúc, hashtag, lưu bài.

**Bảng posts**
posts
- post_id VARCHAR(50) PK
- user_id VARCHAR(50) NOT NULL FK -> users(user_id) ON DELETE CASCADE
- caption TEXT
- location VARCHAR(255)
- latitude DECIMAL(10,7)
- longitude DECIMAL(10,7)
- privacy_level ENUM('PUBLIC', 'FRIENDS', 'CLOSE_FRIENDS', 'PRIVATE') DEFAULT 'PUBLIC'
- status ENUM('ACTIVE', 'HIDDEN', 'DELETED') DEFAULT 'ACTIVE'
- ai_label ENUM('CLEAN', 'OFFENSIVE', 'HATE') DEFAULT 'CLEAN'
- ai_confidence DECIMAL(5,4)
- like_count INT DEFAULT 0
- comment_count INT DEFAULT 0
- share_count INT DEFAULT 0
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

> like_count, comment_count, share_count: counter cache tránh COUNT(*) mỗi lần query

---

**Bảng post_media**
post_media
- media_id VARCHAR(50) PK
- post_id VARCHAR(50) NOT NULL FK -> posts(post_id) ON DELETE CASCADE
- media_url VARCHAR(500) NOT NULL
- thumbnail_url VARCHAR(500)
- media_type ENUM('IMAGE', 'VIDEO') NOT NULL
- width INT
- height INT
- duration_seconds INT
- file_size_bytes BIGINT
- display_order INT DEFAULT 0
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

---

**Bảng post_reactions**
post_reactions
- post_id VARCHAR(50) NOT NULL FK -> posts(post_id) ON DELETE CASCADE
- user_id VARCHAR(50) NOT NULL FK -> users(user_id) ON DELETE CASCADE
- reaction_type ENUM('LIKE', 'LOVE', 'HAHA', 'WOW', 'SAD', 'ANGRY') NOT NULL DEFAULT 'LIKE'
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
- PRIMARY KEY(post_id, user_id)

---

**Bảng comments**
comments
- comment_id VARCHAR(50) PK
- post_id VARCHAR(50) NOT NULL FK -> posts(post_id) ON DELETE CASCADE
- user_id VARCHAR(50) NOT NULL FK -> users(user_id)
- parent_comment_id VARCHAR(50) FK -> comments(comment_id) ON DELETE CASCADE
- content TEXT NOT NULL
- status ENUM('ACTIVE', 'HIDDEN', 'DELETED') DEFAULT 'ACTIVE'
- ai_label ENUM('CLEAN', 'OFFENSIVE', 'HATE') DEFAULT 'CLEAN'
- ai_confidence DECIMAL(5,4)
- like_count INT DEFAULT 0
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

---

**Bảng comment_likes**
comment_likes
- comment_id VARCHAR(50) NOT NULL FK -> comments(comment_id) ON DELETE CASCADE
- user_id VARCHAR(50) NOT NULL FK -> users(user_id) ON DELETE CASCADE
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- PRIMARY KEY(comment_id, user_id)

---

**Bảng hashtags**
hashtags
- hashtag_id VARCHAR(50) PK
- hashtag_name VARCHAR(100) UNIQUE NOT NULL
- use_count INT DEFAULT 0
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

---

**Bảng post_hashtags** (bảng trung gian: 1 post - nhiều hashtag)
post_hashtags
- post_id VARCHAR(50) NOT NULL FK -> posts(post_id) ON DELETE CASCADE
- hashtag_id VARCHAR(50) NOT NULL FK -> hashtags(hashtag_id) ON DELETE CASCADE
- PRIMARY KEY(post_id, hashtag_id)

---

**Bảng saved_posts**
saved_posts
- save_id VARCHAR(50) PK
- user_id VARCHAR(50) NOT NULL FK -> users(user_id) ON DELETE CASCADE
- post_id VARCHAR(50) NOT NULL FK -> posts(post_id) ON DELETE CASCADE
- collection_name VARCHAR(100) NOT NULL DEFAULT 'All'
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- UNIQUE(user_id, post_id, collection_name)

---

**Bảng stories**
stories
- story_id VARCHAR(50) PK
- user_id VARCHAR(50) NOT NULL FK -> users(user_id) ON DELETE CASCADE
- media_url VARCHAR(500) NOT NULL
- thumbnail_url VARCHAR(500)
- media_type ENUM('IMAGE', 'VIDEO') NOT NULL
- caption TEXT
- sticker_data JSONB DEFAULT '[]'
- privacy_level ENUM('PUBLIC', 'FRIENDS', 'CLOSE_FRIENDS', 'PRIVATE') DEFAULT 'FRIENDS'
- status ENUM('ACTIVE', 'ARCHIVED', 'DELETED') DEFAULT 'ACTIVE'
- ai_label ENUM('CLEAN', 'OFFENSIVE', 'HATE') DEFAULT 'CLEAN'
- ai_confidence DECIMAL(5,4)
- view_count INT DEFAULT 0
- expires_at TIMESTAMP NOT NULL
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

> sticker_data JSONB: [{type, x, y, scale, rotation, value}] - sticker/text/emoji overlay
> expires_at: story tự động ẩn sau 24h

---

**Bảng story_viewers**
story_viewers
- story_id VARCHAR(50) NOT NULL FK -> stories(story_id) ON DELETE CASCADE
- viewer_id VARCHAR(50) NOT NULL FK -> users(user_id) ON DELETE CASCADE
- reaction_type ENUM('LIKE', 'LOVE', 'HAHA', 'WOW', 'SAD', 'ANGRY') NULL
- viewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- PRIMARY KEY(story_id, viewer_id)

---

**Bảng post_shares**
post_shares
- share_id VARCHAR(50) PK
- post_id VARCHAR(50) NOT NULL FK -> posts(post_id) ON DELETE CASCADE
- user_id VARCHAR(50) NOT NULL FK -> users(user_id)
- shared_caption TEXT
- privacy_level ENUM('PUBLIC', 'FRIENDS', 'PRIVATE') DEFAULT 'PUBLIC'
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

---

## 5. Service: dating
> Hồ sơ hẹn hò, sở thích, swipe, match.

**Bảng dating_profiles**
dating_profiles
- user_id VARCHAR(50) PK FK -> users(user_id) ON DELETE CASCADE
- nickname VARCHAR(50) NOT NULL
- gender ENUM('MALE', 'FEMALE', 'OTHER') NOT NULL
- birth_date DATE NOT NULL
- height_cm INT
- weight_kg INT
- education ENUM('HIGH_SCHOOL', 'COLLEGE', 'BACHELOR', 'MASTER', 'PHD', 'OTHER')
- job VARCHAR(100)
- company VARCHAR(100)
- relationship_goal ENUM('LONG_TERM', 'SHORT_TERM', 'FRIENDSHIP', 'OPEN', 'UNSURE')
- hobbies TEXT[]
- about_me TEXT
- is_active BOOLEAN DEFAULT TRUE
- last_active_at TIMESTAMP
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

---

**Bảng dating_media**
dating_media
- media_id VARCHAR(50) PK
- user_id VARCHAR(50) NOT NULL FK -> dating_profiles(user_id) ON DELETE CASCADE
- media_url VARCHAR(500) NOT NULL
- thumbnail_url VARCHAR(500)
- is_primary BOOLEAN DEFAULT FALSE
- display_order INT NOT NULL
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- CHECK(display_order BETWEEN 1 AND 9)

---

**Bảng dating_preferences**
dating_preferences
- user_id VARCHAR(50) PK FK -> dating_profiles(user_id) ON DELETE CASCADE
- min_age INT DEFAULT 18 CHECK(min_age >= 18)
- max_age INT DEFAULT 99 CHECK(max_age <= 100)
- gender_preference ENUM('MALE', 'FEMALE', 'BOTH') DEFAULT 'BOTH'
- max_distance_km INT DEFAULT 50
- relationship_goal ENUM('LONG_TERM', 'SHORT_TERM', 'FRIENDSHIP', 'OPEN', 'UNSURE')
- preferred_hobbies TEXT[]
- min_height_cm INT
- max_height_cm INT
- education_preference TEXT[]
- show_verified_only BOOLEAN DEFAULT FALSE
- updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

---

**Bảng dating_matches**
dating_matches
- match_id VARCHAR(50) PK
- user_id_1 VARCHAR(50) NOT NULL FK -> users(user_id)
- user_id_2 VARCHAR(50) NOT NULL FK -> users(user_id)
- status ENUM('ACTIVE', 'UNMATCHED') DEFAULT 'ACTIVE'
- matched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- unmatched_by VARCHAR(50) FK -> users(user_id)
- unmatched_at TIMESTAMP NULL
- UNIQUE(user_id_1, user_id_2)
- CHECK(user_id_1 < user_id_2)

---

**Bảng swipe_interactions**
swipe_interactions
- interaction_id VARCHAR(50) PK
- sender_id VARCHAR(50) NOT NULL FK -> users(user_id)
- receiver_id VARCHAR(50) NOT NULL FK -> users(user_id)
- action ENUM('LIKE', 'PASS', 'SUPER_LIKE') NOT NULL
- source ENUM('RECOMMENDATION', 'SEARCH', 'MANUAL') DEFAULT 'RECOMMENDATION'
- match_score_at_time DECIMAL(5,4)
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- UNIQUE(sender_id, receiver_id)

---

## 6. Service: conversation
> Quản lý hội thoại, tin nhắn realtime, file đính kèm, gọi thoại/video.

**Bảng conversations**
conversations
- conversation_id VARCHAR(50) PK
- conversation_type ENUM('DIRECT_SOCIAL', 'DIRECT_DATING', 'GROUP') NOT NULL
- match_id VARCHAR(50) NULL FK -> dating_matches(match_id)
- group_name VARCHAR(100)
- group_avatar_url VARCHAR(500)
- last_message JSONB NULL
- total_messages INT DEFAULT 0
- created_by VARCHAR(50) FK -> users(user_id)
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

> last_message JSONB lưu cache preview: {message_id, sender_id, content_preview, message_type, sent_at}
> group_name, group_avatar_url: chỉ dùng khi conversation_type = 'GROUP'

---

**Bảng conversation_members**
conversation_members
- conversation_id VARCHAR(50) NOT NULL FK -> conversations(conversation_id) ON DELETE CASCADE
- user_id VARCHAR(50) NOT NULL FK -> users(user_id)
- role ENUM('MEMBER', 'ADMIN', 'OWNER') DEFAULT 'MEMBER'
- nickname VARCHAR(100)
- is_muted BOOLEAN DEFAULT FALSE
- muted_until TIMESTAMP NULL
- last_read_message_id VARCHAR(50) FK -> messages(message_id)
- joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- left_at TIMESTAMP NULL
- PRIMARY KEY(conversation_id, user_id)

> role: OWNER là người tạo group, ADMIN được bổ nhiệm, MEMBER bình thường
> last_read_message_id: dùng để tính số tin chưa đọc

---

**Bảng messages**
messages
- message_id VARCHAR(50) PK
- conversation_id VARCHAR(50) NOT NULL FK -> conversations(conversation_id) ON DELETE CASCADE
- sender_id VARCHAR(50) NOT NULL FK -> users(user_id)
- reply_to_message_id VARCHAR(50) FK -> messages(message_id)
- content TEXT
- message_type ENUM('TEXT', 'STICKER', 'ATTACHMENT', 'VOICE', 'GIF', 'CALL_LOG', 'SYSTEM') DEFAULT 'TEXT'
- ai_label ENUM('CLEAN', 'OFFENSIVE', 'HATE') DEFAULT 'CLEAN'
- ai_confidence DECIMAL(5,4)
- is_deleted BOOLEAN DEFAULT FALSE
- deleted_for_everyone BOOLEAN DEFAULT FALSE
- deleted_at TIMESTAMP NULL
- sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

> reply_to_message_id: tin nhắn được trả lời
> deleted_for_everyone: true = xóa với tất cả, false = xóa phía mình

---

**Bảng message_read_receipts**
message_read_receipts
- message_id VARCHAR(50) NOT NULL FK -> messages(message_id) ON DELETE CASCADE
- user_id VARCHAR(50) NOT NULL FK -> users(user_id)
- state ENUM('SENT', 'DELIVERED', 'READ') DEFAULT 'SENT'
- updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
- PRIMARY KEY(message_id, user_id)

---

**Bảng message_attachments**
message_attachments
- attachment_id VARCHAR(50) PK
- message_id VARCHAR(50) NOT NULL FK -> messages(message_id) ON DELETE CASCADE
- file_url VARCHAR(500) NOT NULL
- thumbnail_url VARCHAR(500)
- file_type ENUM('IMAGE', 'VIDEO', 'VOICE', 'DOCUMENT', 'GIF') NOT NULL
- mime_type VARCHAR(100)
- file_name VARCHAR(255)
- file_size_bytes BIGINT
- duration_seconds INT
- width INT
- height INT
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

---

**Bảng call_logs**
call_logs
- call_id VARCHAR(50) PK
- conversation_id VARCHAR(50) NOT NULL FK -> conversations(conversation_id)
- caller_id VARCHAR(50) NOT NULL FK -> users(user_id)
- call_type ENUM('VOICE', 'VIDEO') NOT NULL
- status ENUM('MISSED', 'ACCEPTED', 'REJECTED', 'ENDED', 'CANCELLED', 'BUSY') NOT NULL
- started_at TIMESTAMP NULL
- ended_at TIMESTAMP NULL
- duration_seconds INT NULL
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

---

**Bảng call_participants**
call_participants
- call_id VARCHAR(50) NOT NULL FK -> call_logs(call_id) ON DELETE CASCADE
- user_id VARCHAR(50) NOT NULL FK -> users(user_id)
- status ENUM('RINGING', 'ACCEPTED', 'REJECTED', 'MISSED', 'ENDED') NOT NULL
- joined_at TIMESTAMP NULL
- left_at TIMESTAMP NULL
- PRIMARY KEY(call_id, user_id)

---

## 7. Service: notification
> Quản lý thông báo đẩy đa kênh và lịch sử giao nhận.

**Bảng notifications**
notifications
- notification_id VARCHAR(50) PK
- recipient_id VARCHAR(50) NOT NULL FK -> users(user_id) ON DELETE CASCADE
- sender_id VARCHAR(50) FK -> users(user_id)
- notification_type ENUM('LIKE_POST', 'COMMENT_POST', 'FRIEND_REQUEST', 'FRIEND_ACCEPT', 'DATING_MATCH', 'DATING_LIKE', 'NEW_MESSAGE', 'STORY_VIEW', 'MENTION', 'SYSTEM', 'REPORT_RESOLVED') NOT NULL
- title VARCHAR(255) NOT NULL
- content TEXT NOT NULL
- deep_link VARCHAR(500)
- metadata JSONB DEFAULT '{}'
- is_read BOOLEAN DEFAULT FALSE
- read_at TIMESTAMP NULL
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

> deep_link: URL điều hướng trong app khi nhấn thông báo
> metadata JSONB: {entity_type, entity_id, ...} - thông tin thực thể liên quan

---

**Bảng user_notification_settings**
user_notification_settings
- user_id VARCHAR(50) PK FK -> users(user_id) ON DELETE CASCADE
- push_enabled BOOLEAN DEFAULT TRUE
- email_enabled BOOLEAN DEFAULT TRUE
- socket_enabled BOOLEAN DEFAULT TRUE
- like_post BOOLEAN DEFAULT TRUE
- comment_post BOOLEAN DEFAULT TRUE
- friend_request BOOLEAN DEFAULT TRUE
- dating_match BOOLEAN DEFAULT TRUE
- new_message BOOLEAN DEFAULT TRUE
- story_view BOOLEAN DEFAULT FALSE
- updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

---

**Bảng user_device_tokens**
user_device_tokens
- token_id VARCHAR(50) PK
- user_id VARCHAR(50) NOT NULL FK -> users(user_id) ON DELETE CASCADE
- device_token TEXT UNIQUE NOT NULL
- platform ENUM('IOS', 'ANDROID', 'WEB') NOT NULL
- device_name VARCHAR(100)
- is_active BOOLEAN DEFAULT TRUE
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

---

**Bảng notification_delivery_logs**
notification_delivery_logs
- log_id VARCHAR(50) PK DEFAULT gen_random_uuid()
- notification_id VARCHAR(50) NOT NULL FK -> notifications(notification_id) ON DELETE CASCADE
- recipient_id VARCHAR(50) NOT NULL FK -> users(user_id)
- channel ENUM('SOCKET', 'PUSH', 'EMAIL') NOT NULL
- delivery_status ENUM('PENDING', 'SENT', 'DELIVERED', 'FAILED') DEFAULT 'PENDING'
- error_message TEXT NULL
- attempt_count INT DEFAULT 1
- sent_at TIMESTAMP NULL
- delivered_at TIMESTAMP NULL

---

## 8. Service: advertisement
> Quản lý chiến dịch quảng cáo, nhắm mục tiêu, thống kê hiệu quả.

**Bảng advertisements**
advertisements
- advertisement_id VARCHAR(50) PK
- created_by VARCHAR(50) NOT NULL FK -> accounts(account_id)
- title VARCHAR(255) NOT NULL
- description TEXT
- media_url VARCHAR(500)
- thumbnail_url VARCHAR(500)
- cta_text VARCHAR(100)
- cta_url VARCHAR(500)
- placement ENUM('HOME_FEED', 'STORY', 'DATING_HOME', 'SEARCH_RESULT') NOT NULL
- status ENUM('DRAFT', 'PENDING_REVIEW', 'ACTIVE', 'PAUSED', 'ENDED', 'REJECTED') DEFAULT 'DRAFT'
- budget DECIMAL(15,2)
- spent DECIMAL(15,2) DEFAULT 0
- start_at TIMESTAMP
- end_at TIMESTAMP
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

> cta_text/cta_url: Call-to-action button
> budget/spent: ngân sách và chi tiêu thực tế

---

**Bảng advertisement_targeting**
advertisement_targeting
- targeting_id VARCHAR(50) PK
- advertisement_id VARCHAR(50) UNIQUE NOT NULL FK -> advertisements(advertisement_id) ON DELETE CASCADE
- min_age INT DEFAULT 18
- max_age INT DEFAULT 65
- gender ENUM('MALE', 'FEMALE', 'ALL') DEFAULT 'ALL'
- locations JSONB DEFAULT '[]'
- interests_tags TEXT[]
- relationship_status ENUM('SINGLE', 'IN_RELATIONSHIP', 'ALL') DEFAULT 'ALL'

> locations JSONB: [{country, city, radius_km}]
> interests_tags: ['travel', 'food', 'sports', ...]

---

**Bảng advertisement_stats**
advertisement_stats
- stat_id VARCHAR(50) PK
- advertisement_id VARCHAR(50) NOT NULL FK -> advertisements(advertisement_id) ON DELETE CASCADE
- stat_date DATE NOT NULL
- impression_count INT DEFAULT 0
- click_count INT DEFAULT 0
- cost_today DECIMAL(15,2) DEFAULT 0
- UNIQUE(advertisement_id, stat_date)

> Tổng hợp theo ngày để tránh phình bảng logs

---

**Bảng advertisement_impressions**
advertisement_impressions
- impression_id VARCHAR(50) PK
- advertisement_id VARCHAR(50) NOT NULL FK -> advertisements(advertisement_id) ON DELETE CASCADE
- user_id VARCHAR(50) NOT NULL FK -> users(user_id)
- action ENUM('VIEW', 'CLICK', 'SKIP') NOT NULL
- placement_context VARCHAR(100)
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

---

## 9. Service: ai_data
> Tổng hợp 3 phân hệ: AI Kiểm duyệt & Recommendation, Trust Score & Báo cáo, Hành vi Người dùng.

### 9.1. AI Engine (Phân hệ AI Kiểm duyệt & Recommendation)

**Bảng ai_datasets**
ai_datasets
- dataset_id VARCHAR(50) PK
- dataset_name VARCHAR(100) NOT NULL
- task_type ENUM('TOXIC_DETECTION', 'SENTIMENT_ANALYSIS', 'RECOMMENDATION', 'EMBEDDING', 'FACE_VERIFICATION') NOT NULL
- source VARCHAR(255)
- version VARCHAR(20) NOT NULL
- total_records INT DEFAULT 0
- split JSONB DEFAULT '{}'
- storage_path VARCHAR(500)
- description TEXT
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

> split JSONB: {train_ratio, val_ratio, test_ratio}

---

**Bảng ai_model_versions**
ai_model_versions
- model_version_id VARCHAR(50) PK
- model_name VARCHAR(100) NOT NULL
- task_type ENUM('TOXIC_DETECTION', 'SENTIMENT_ANALYSIS', 'RECOMMENDATION', 'EMBEDDING', 'FACE_VERIFICATION') NOT NULL
- version VARCHAR(20) NOT NULL
- checkpoint_path VARCHAR(500)
- tokenizer_path VARCHAR(500)
- config_path VARCHAR(500)
- label_map JSONB DEFAULT '{}'
- metrics JSONB DEFAULT '{}'
- status ENUM('ACTIVE', 'INACTIVE', 'DEPRECATED', 'TRAINING') DEFAULT 'ACTIVE'
- description TEXT
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- UNIQUE(model_name, version)

> label_map JSONB: {"0": "clean", "1": "offensive", "2": "hate"}
> metrics JSONB: {accuracy, f1_score, precision, recall, loss}

---

**Bảng ai_training_runs**
ai_training_runs
- training_run_id VARCHAR(50) PK
- model_version_id VARCHAR(50) NOT NULL FK -> ai_model_versions(model_version_id)
- dataset_id VARCHAR(50) NOT NULL FK -> ai_datasets(dataset_id)
- train_size INT
- val_size INT
- test_size INT
- hyperparameters JSONB DEFAULT '{}'
- metrics JSONB DEFAULT '{}'
- logs_path VARCHAR(500)
- status ENUM('RUNNING', 'SUCCESS', 'FAILED', 'CANCELLED') DEFAULT 'RUNNING'
- started_at TIMESTAMP NULL
- ended_at TIMESTAMP NULL
- created_by VARCHAR(50) FK -> admin_profiles(admin_id)

> hyperparameters JSONB: {learning_rate, batch_size, epochs, optimizer, scheduler}
> metrics JSONB: {train_loss, val_loss, val_accuracy, test_f1}

---

**Bảng ai_censorship_logs**
ai_censorship_logs
- request_id VARCHAR(50) PK
- user_id VARCHAR(50) NOT NULL FK -> users(user_id)
- target_type ENUM('MESSAGE', 'POST', 'COMMENT', 'STORY', 'DATING_PROFILE', 'PROFILE_BIO') NOT NULL
- target_id VARCHAR(50) NOT NULL
- model_name VARCHAR(100) NOT NULL
- model_version VARCHAR(20) NOT NULL
- input_text TEXT
- result JSONB NOT NULL DEFAULT '{}'
- action_taken ENUM('ALLOW', 'WARN', 'BLOCK', 'DELETE', 'FLAG_FOR_REVIEW') DEFAULT 'ALLOW'
- reviewed_by VARCHAR(50) FK -> admin_profiles(admin_id)
- reviewed_at TIMESTAMP NULL
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

> result JSONB: {label, confidence, scores: {clean, offensive, hate}}

---

**Bảng sentiment_analysis_logs**
sentiment_analysis_logs
- log_id VARCHAR(50) PK DEFAULT gen_random_uuid()
- user_id VARCHAR(50) NOT NULL FK -> users(user_id)
- target_type ENUM('MESSAGE', 'POST', 'COMMENT', 'STORY', 'DATING_PROFILE') NOT NULL
- target_id VARCHAR(50) NOT NULL
- model_name VARCHAR(100) NOT NULL
- model_version VARCHAR(20) NOT NULL
- result JSONB NOT NULL DEFAULT '{}'
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

> result JSONB: {label: "happy", confidence: 0.91, scores: {happy, sad, angry, neutral}}

---

**Bảng dating_profile_embeddings** (dùng pgvector)
dating_profile_embeddings
- user_id VARCHAR(50) PK FK -> dating_profiles(user_id) ON DELETE CASCADE
- model_name VARCHAR(100) NOT NULL
- model_version VARCHAR(20) NOT NULL
- source_text TEXT
- embedding_vector vector(768) NOT NULL
- metadata JSONB DEFAULT '{}'
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP

> embedding_vector: vector 768 chiều (extension pgvector), dùng cho AI matching
> metadata JSONB: {gender, birth_year, latitude, longitude, hobbies[], relationship_goal, trust_score}

---

### 9.2. Recommendation & Hành vi Người dùng

**Bảng recommendation_caches**
recommendation_caches
- user_id VARCHAR(50) PK FK -> users(user_id) ON DELETE CASCADE
- recommendations JSONB DEFAULT '[]'
- generated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- expired_at TIMESTAMP NOT NULL
- algorithm_version VARCHAR(20) DEFAULT 'v1'

> recommendations JSONB: [{target_user_id, match_score, semantic_score, interest_score, behavior_score, trust_score, reasons[]}]

---

**Bảng recommendation_logs**
recommendation_logs
- log_id VARCHAR(50) PK DEFAULT gen_random_uuid()
- user_id VARCHAR(50) NOT NULL FK -> users(user_id)
- target_user_id VARCHAR(50) NOT NULL FK -> users(user_id)
- algorithm_version VARCHAR(20)
- match_score DECIMAL(5,4)
- semantic_score DECIMAL(5,4)
- interest_score DECIMAL(5,4)
- behavior_score DECIMAL(5,4)
- position INT
- was_liked BOOLEAN DEFAULT FALSE
- was_passed BOOLEAN DEFAULT FALSE
- was_super_liked BOOLEAN DEFAULT FALSE
- shown_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

---

**Bảng user_behavior_logs**
user_behavior_logs
- log_id VARCHAR(50) PK DEFAULT gen_random_uuid()
- user_id VARCHAR(50) NOT NULL FK -> users(user_id)
- session_id VARCHAR(100) NOT NULL
- event_name VARCHAR(100) NOT NULL
- target_type ENUM('POST', 'COMMENT', 'STORY', 'DATING_PROFILE', 'ADVERTISEMENT', 'MESSAGE', 'USER', 'PAGE', 'NOTIFICATION') NULL
- target_id VARCHAR(50) NULL
- metadata JSONB DEFAULT '{}'
- ip_address VARCHAR(45)
- user_agent TEXT
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

> event_name: page_view, like_post, view_dating_profile, send_message, click_advertisement, ...
> metadata JSONB: {dwell_time_ms, scroll_depth, match_score, source, ...}

---

**Bảng search_logs**
search_logs
- log_id VARCHAR(50) PK DEFAULT gen_random_uuid()
- user_id VARCHAR(50) NOT NULL FK -> users(user_id)
- query VARCHAR(500) NOT NULL
- search_type ENUM('USER', 'POST', 'HASHTAG', 'DATING', 'LOCATION') NOT NULL
- filters JSONB DEFAULT '{}'
- result_count INT DEFAULT 0
- clicked_result_id VARCHAR(50)
- clicked_result_type VARCHAR(50)
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

> filters JSONB: {age_min, age_max, gender, location, distance_km, ...}

---

### 9.3. Báo cáo, Kiểm duyệt & Trust Score

**Bảng trust_scores**
trust_scores
- user_id VARCHAR(50) PK FK -> users(user_id) ON DELETE CASCADE
- current_score INT DEFAULT 100
- total_reports_received INT DEFAULT 0
- total_reports_valid INT DEFAULT 0
- is_flagged BOOLEAN DEFAULT FALSE
- flagged_at TIMESTAMP NULL
- updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
- CHECK(current_score BETWEEN 0 AND 100)

---

**Bảng trust_score_logs**
trust_score_logs
- log_id VARCHAR(50) PK
- user_id VARCHAR(50) NOT NULL FK -> users(user_id) ON DELETE CASCADE
- score_before INT NOT NULL
- score_delta INT NOT NULL
- score_after INT NOT NULL
- reason VARCHAR(255) NOT NULL
- source ENUM('AI', 'ADMIN', 'REPORT', 'VERIFICATION', 'SYSTEM', 'APPEAL') NOT NULL
- related_entity_type VARCHAR(50)
- related_entity_id VARCHAR(50)
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP

---

**Bảng report_categories**
report_categories
- category_id VARCHAR(50) PK
- category_name_vi VARCHAR(100) UNIQUE NOT NULL
- category_name_en VARCHAR(100) UNIQUE NOT NULL
- severity_level ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL') DEFAULT 'LOW'
- is_active BOOLEAN DEFAULT TRUE

---

**Bảng user_reports**
user_reports
- report_id VARCHAR(50) PK
- reporter_id VARCHAR(50) NOT NULL FK -> users(user_id)
- reported_user_id VARCHAR(50) FK -> users(user_id)
- target_type ENUM('USER', 'POST', 'COMMENT', 'STORY', 'MESSAGE', 'DATING_PROFILE') NOT NULL
- target_id VARCHAR(50) NOT NULL
- category_id VARCHAR(50) FK -> report_categories(category_id)
- description TEXT
- evidence_urls TEXT[]
- status ENUM('PENDING', 'INVESTIGATING', 'RESOLVED', 'DISMISSED') DEFAULT 'PENDING'
- resolution TEXT
- resolved_by VARCHAR(50) FK -> admin_profiles(admin_id)
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- resolved_at TIMESTAMP NULL

> evidence_urls TEXT[]: mảng URL ảnh/video chứng cứ

---

**Bảng appeal_requests**
appeal_requests
- appeal_id VARCHAR(50) PK
- user_id VARCHAR(50) NOT NULL FK -> users(user_id) ON DELETE CASCADE
- appeal_type ENUM('ACCOUNT_BLOCKED', 'CONTENT_REMOVED', 'TRUST_SCORE', 'REPORT_DISMISSED') NOT NULL
- related_entity_type VARCHAR(50)
- related_entity_id VARCHAR(50)
- reason TEXT NOT NULL
- evidence_urls TEXT[]
- status ENUM('PENDING', 'REVIEWING', 'APPROVED', 'REJECTED') DEFAULT 'PENDING'
- resolution TEXT
- reviewed_by VARCHAR(50) FK -> admin_profiles(admin_id)
- created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
- reviewed_at TIMESTAMP NULL

---

## 10. Service: ai_service (Python Engine)
> Service Python độc lập, không expose REST trực tiếp ra client, chỉ giao tiếp nội bộ qua gRPC/message queue. Dùng chung database với service `ai_data`.

*(Không có bảng riêng - sử dụng chung các bảng của service `ai_data` ở trên: ai_datasets, ai_model_versions, ai_training_runs, ai_censorship_logs, sentiment_analysis_logs, dating_profile_embeddings)*

---

## Tổng kết

| # | Service | Phân hệ chức năng | Số bảng |
|:---:|:---|:---|:---:|
| 1 | **account** | Tài khoản + Admin | 5 |
| 2 | **auth** | Xác thực & OAuth | 2 |
| 3 | **friend** | Bạn bè & Chặn | 3 |
| 4 | **content** | Bài viết & Story | 11 |
| 5 | **dating** | Hẹn hò | 5 |
| 6 | **conversation** | Tin nhắn & Gọi điện | 7 |
| 7 | **notification** | Thông báo | 4 |
| 8 | **advertisement** | Quảng cáo | 4 |
| 9 | **ai_data** | AI + Recommendation + Báo cáo/Trust | 16 |
| 10 | **ai_service** | Python Engine (dùng chung bảng ai_data) | 0 |
| **Tổng** | | | **57 bảng** |

---

> **Ghi chú kỹ thuật:**
> - `JSONB` dùng cho object/array phức tạp, cấu trúc linh hoạt, không cần JOIN sâu
> - `TEXT[]` dùng cho mảng phẳng đơn giản (danh sách string)
> - `vector(768)` yêu cầu extension `pgvector` - dùng cho AI embedding/matching
> - `DEFAULT gen_random_uuid()` yêu cầu extension `pgcrypto`
> - `CHECK(user_id_1 < user_id_2)` trên bảng quan hệ 2 chiều đảm bảo không trùng lặp
> - Counter cache (`like_count`, `comment_count`, ...) cập nhật bằng trigger hoặc application-level để tối ưu read performance
> - Tất cả `VARCHAR` lưu URL nên dùng `VARCHAR(500)` để tránh tràn với signed/CDN URL

