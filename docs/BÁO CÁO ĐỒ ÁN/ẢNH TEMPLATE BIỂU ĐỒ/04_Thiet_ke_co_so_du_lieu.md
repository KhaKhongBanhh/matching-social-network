# 4. Thiết kế cơ sở dữ liệu cho cả hệ thống (1 biểu đồ chung)

> **Tài liệu phục vụ mục 2.4.4 — Báo cáo Đồ án tốt nghiệp**  
> **Đề tài:** Xây dựng hệ thống gợi ý tương thích người dùng dựa trên học máy cho ứng dụng mạng xã hội (Matching Social Network)  
> **Hệ quản trị CSDL:** PostgreSQL 16 (1 database `matching_social_network`, phân tách **9 schemas** theo kiến trúc module/microservice, tổng cộng **55 bảng** cập nhật đầy đủ đến migration `20260018`)  
> **Đối chiếu template:** `Thiết kế cơ sở dữ liệu cho cả hệ thống.png` & `Viết về thiết kế cơ sở dữ liệu cho cả hệ thống.png` (Visual Paradigm ERD)

---

## 1. Quy tắc chuyển đổi từ Thiết kế lớp thực thể sang CSDL vật lý (Theo mẫu `Viết về thiết kế cơ sở dữ liệu cho cả hệ thống.png`)

1. **Ánh xạ lớp thực thể → Bảng vật lý theo 9 PostgreSQL Schemas:**

| STT | Schema | Số bảng | Danh sách bảng vật lý |
| :---: | :--- | :---: | :--- |
| 1 | `account` | 5 | `accounts`, `users`, `user_profiles`, `user_verifications`, `admin_profiles` |
| 2 | `auth` | 2 | `refresh_tokens`, `oauth_providers` |
| 3 | `friend` | 3 | `friend_requests`, `friendships`, `user_blocks` |
| 4 | `content` | 11 | `posts`, `post_media`, `post_reactions`, `comments`, `comment_likes`, `hashtags`, `post_hashtags`, `saved_posts`, `stories`, `story_viewers`, `post_shares` |
| 5 | `dating` | 5 | `dating_profiles`, `dating_media`, `dating_preferences`, `swipe_interactions`, `dating_matches` |
| 6 | `conversation` | 7 | `conversations`, `conversation_members`, `messages`, `message_read_receipts`, `message_attachments`, `call_logs`, `call_participants` |
| 7 | `notification` | 4 | `notifications`, `user_notification_settings`, `user_device_tokens`, `notification_delivery_logs` |
| 8 | `advertisement` | 4 | `advertisements`, `advertisement_targeting`, `advertisement_stats`, `advertisement_impressions` |
| 9 | `ai_data` | 14 | `ai_datasets`, `ai_model_versions`, `ai_training_runs`, `ai_censorship_logs`, `sentiment_analysis_logs`, `recommendation_caches`, `recommendation_logs`, `user_behavior_logs`, `search_logs`, `trust_scores`, `trust_score_logs`, `report_categories`, `user_reports`, `appeal_requests` |
| | **Tổng** | **55** | **Khớp 100% 18 migrations (`20260001` – `20260018`)** |

2. **Chỉ mục duy nhất (Unique Indexes) quan trọng bổ sung qua migrations `20260010`–`20260016`:**
   - `dating.uq_swipe_interactions_swiper_swiped` trên `(swiper_id, swiped_id)` — chống vuốt trùng.
   - `dating.uq_dating_matches_pair` trên `(LEAST(user_id_1, user_id_2), GREATEST(user_id_1, user_id_2))` — chống tạo 2 match đảo thứ tự cặp.
   - `conversation.uq_message_client_send` trên `(conversation_id, sender_id, client_message_id)` — bảo đảm idempotency khi gửi tin nhắn.
   - `conversation.uq_conversation_creation_key` trên `(created_by, client_creation_id)` — bảo đảm idempotency khi tạo nhóm chat.
   - `conversation.uq_message_reader` trên `(message_id, user_id)` — mỗi người chỉ có 1 read receipt cho mỗi tin nhắn.
   - `conversation.uq_conversations_dating_match_origin` trên `(dating_match_id)` — gắn 1-1 giữa hội thoại hẹn hò và bản ghi tương hợp.

3. **Ký hiệu quan hệ trong biểu đồ ERD bên dưới:**
   - **Đường nét liền (`||--o{`, `||--o|`):** Khóa ngoại vật lý (`FOREIGN KEY ... REFERENCES`) trong cùng một schema PostgreSQL.
   - **Đường nét đứt (`||..o{`, `||..o|`):** Tham chiếu khóa ngoại logic giữa các schema độc lập (kiến trúc tách schema theo service, kiểm tra toàn vẹn tại tầng Sequelize/Service).
   - **Ký hiệu cột:** Dấu `*` = `NOT NULL` (`N` trên Visual Paradigm); `<<PK>>` = Khóa chính; `<<FK>>` = Khóa ngoại; `<<UQ>>` = Duy nhất (`U` trên Visual Paradigm).

---

## 2. Code PlantUML — Thiết kế Cơ sở dữ liệu toàn hệ thống (1 biểu đồ chung)

```plantuml
@startuml ThietKe_CSDL_ToanHeThong
hide circle
skinparam shadowing false
skinparam linetype ortho
skinparam roundcorner 12
skinparam packageStyle rectangle

' === Màu sắc mô phỏng Visual Paradigm ERD (tông vàng cam giống ảnh template) ===
skinparam class {
  BackgroundColor #F4D7A8
  HeaderBackgroundColor #E4B876
  BorderColor #8C5A2B
  BorderThickness 1.2
  FontColor #2B1A08
  FontStyle bold
  AttributeFontColor #2B1A08
  AttributeFontSize 10
}
skinparam package {
  BackgroundColor #FFFBF4
  BorderColor #C99A5B
  FontColor #6E4215
  FontStyle bold
}
skinparam arrow {
  Color #6E4215
  FontSize 10
}

' ============================================================
' SCHEMA 1: account (5 bảng)
' ============================================================
package "Schema: account" {
  entity "account.accounts" as account_accounts {
    *account_id : varchar(50) <<PK>>
    --
    *username : varchar(50) <<UQ>>
    *email : varchar(255) <<UQ>>
    *password_hash : varchar(255)
    *role : enum(USER,ADMIN)
    is_email_verified : boolean
    is_active : boolean
    created_at : timestamp
    updated_at : timestamp
  }

  entity "account.users" as account_users {
    *user_id : varchar(50) <<PK>>
    --
    *account_id : varchar(50) <<FK, UQ>>
    *full_name : varchar(100)
    date_of_birth : date
    gender : enum(MALE,FEMALE,OTHER)
    avatar_url : text
    cover_url : text
    cover_url : text
    bio : text
    location : varchar(255)
    website : varchar(255)
    created_at : timestamp
    updated_at : timestamp
  }

  entity "account.user_profiles" as account_user_profiles {
    *profile_id : varchar(50) <<PK>>
    --
    *user_id : varchar(50) <<FK, UQ>>
    phone_number : varchar(20)
    relationship_status : varchar(50)
    education : text
    work : text
    interests : varchar[]
    privacy_level : enum(PUBLIC,FRIENDS,PRIVATE)
    created_at : timestamp
    updated_at : timestamp
  }

  entity "account.user_verifications" as account_user_verifications {
    *verification_id : varchar(50) <<PK>>
    --
    *account_id : varchar(50) <<FK>>
    *type : enum(EMAIL,PHONE,PASSWORD_RESET)
    *token : varchar(255)
    *expires_at : timestamp
    is_used : boolean
    *attempts : integer
    created_at : timestamp
    updated_at : timestamp
  }

  entity "account.admin_profiles" as account_admin_profiles {
    *admin_id : varchar(50) <<PK>>
    --
    *account_id : varchar(50) <<FK, UQ>>
    department : varchar(100)
    permissions : varchar[]
    created_at : timestamp
    updated_at : timestamp
  }
}

' ============================================================
' SCHEMA 2: auth (2 bảng)
' ============================================================
package "Schema: auth" {
  entity "auth.refresh_tokens" as auth_refresh_tokens {
    *token_id : varchar(50) <<PK>>
    --
    *account_id : varchar(50) <<FK>>
    *token_hash : varchar(255) <<UQ>>
    device_info : text
    ip_address : varchar(45)
    *expires_at : timestamp
    is_revoked : boolean
    created_at : timestamp
    updated_at : timestamp
  }

  entity "auth.oauth_providers" as auth_oauth_providers {
    *oauth_id : varchar(50) <<PK>>
    --
    *account_id : varchar(50) <<FK>>
    *provider : enum(GOOGLE,FACEBOOK,GITHUB)
    *provider_user_id : varchar(255)
    access_token : text
    created_at : timestamp
    updated_at : timestamp
  }
}

' ============================================================
' SCHEMA 3: friend (3 bảng)
' ============================================================
package "Schema: friend" {
  entity "friend.friend_requests" as friend_friend_requests {
    *request_id : varchar(50) <<PK>>
    --
    *sender_id : varchar(50) <<FK>>
    *receiver_id : varchar(50) <<FK>>
    *status : enum(PENDING,ACCEPTED,REJECTED,CANCELLED)
    message : text
    created_at : timestamp
    updated_at : timestamp
  }

  entity "friend.friendships" as friend_friendships {
    *friendship_id : varchar(50) <<PK>>
    --
    *user_id_1 : varchar(50) <<FK>>
    *user_id_2 : varchar(50) <<FK>>
    created_at : timestamp
    updated_at : timestamp
  }

  entity "friend.user_blocks" as friend_user_blocks {
    *block_id : varchar(50) <<PK>>
    --
    *blocker_id : varchar(50) <<FK>>
    *blocked_id : varchar(50) <<FK>>
    created_at : timestamp
    updated_at : timestamp
  }
}

' ============================================================
' SCHEMA 4: content (11 bảng)
' ============================================================
package "Schema: content" {
  entity "content.posts" as content_posts {
    *post_id : varchar(50) <<PK>>
    --
    *user_id : varchar(50) <<FK>>
    content : text
    visibility : enum(PUBLIC,FRIENDS,PRIVATE)
    is_deleted : boolean
    created_at : timestamp
    updated_at : timestamp
  }

  entity "content.post_media" as content_post_media {
    *media_id : varchar(50) <<PK>>
    --
    *post_id : varchar(50) <<FK>>
    *url : text
    *type : enum(IMAGE,VIDEO)
    order_index : integer
    created_at : timestamp
    updated_at : timestamp
  }

  entity "content.post_reactions" as content_post_reactions {
    *reaction_id : varchar(50) <<PK>>
    --
    *post_id : varchar(50) <<FK>>
    *user_id : varchar(50) <<FK>>
    *type : enum(LIKE,LOVE,HAHA,WOW,SAD,ANGRY)
    created_at : timestamp
    updated_at : timestamp
  }

  entity "content.comments" as content_comments {
    *comment_id : varchar(50) <<PK>>
    --
    *post_id : varchar(50) <<FK>>
    *user_id : varchar(50) <<FK>>
    parent_comment_id : varchar(50) <<FK>>
    *content : text
    is_deleted : boolean
    created_at : timestamp
    updated_at : timestamp
  }

  entity "content.comment_likes" as content_comment_likes {
    *like_id : varchar(50) <<PK>>
    --
    *comment_id : varchar(50) <<FK>>
    *user_id : varchar(50) <<FK>>
    created_at : timestamp
    updated_at : timestamp
  }

  entity "content.hashtags" as content_hashtags {
    *hashtag_id : varchar(50) <<PK>>
    --
    *name : varchar(100) <<UQ>>
    post_count : integer
    created_at : timestamp
    updated_at : timestamp
  }

  entity "content.post_hashtags" as content_post_hashtags {
    *post_id : varchar(50) <<PK, FK>>
    *hashtag_id : varchar(50) <<PK, FK>>
    --
    created_at : timestamp
    updated_at : timestamp
  }

  entity "content.saved_posts" as content_saved_posts {
    *save_id : varchar(50) <<PK>>
    --
    *user_id : varchar(50) <<FK>>
    *post_id : varchar(50) <<FK>>
    created_at : timestamp
    updated_at : timestamp
  }

  entity "content.post_shares" as content_post_shares {
    *share_id : varchar(50) <<PK>>
    --
    *post_id : varchar(50) <<FK>>
    *user_id : varchar(50) <<FK>>
    message : text
    created_at : timestamp
    updated_at : timestamp
  }

  entity "content.stories" as content_stories {
    *story_id : varchar(50) <<PK>>
    --
    *user_id : varchar(50) <<FK>>
    *media_url : text
    *media_type : enum(IMAGE,VIDEO)
    caption : text
    *expires_at : timestamp
    created_at : timestamp
    updated_at : timestamp
  }

  entity "content.story_viewers" as content_story_viewers {
    *view_id : varchar(50) <<PK>>
    --
    *story_id : varchar(50) <<FK>>
    *viewer_id : varchar(50) <<FK>>
    viewed_at : timestamp
    created_at : timestamp
    updated_at : timestamp
  }
}

' ============================================================
' SCHEMA 5: dating (5 bảng)
' ============================================================
package "Schema: dating" {
  entity "dating.dating_profiles" as dating_profiles {
    *dating_profile_id : varchar(50) <<PK>>
    --
    *user_id : varchar(50) <<FK, UQ>>
    bio : text
    is_active : boolean
    region_code : varchar(2)
    created_at : timestamp
    updated_at : timestamp
  }

  entity "dating.dating_media" as dating_media {
    *media_id : varchar(50) <<PK>>
    --
    *dating_profile_id : varchar(50) <<FK>>
    *url : text
    *type : enum(IMAGE,VIDEO)
    is_primary : boolean
    created_at : timestamp
    updated_at : timestamp
  }

  entity "dating.dating_preferences" as dating_preferences {
    *pref_id : varchar(50) <<PK>>
    --
    *dating_profile_id : varchar(50) <<FK, UQ>>
    min_age : integer
    max_age : integer
    preferred_gender : enum(MALE,FEMALE,OTHER,ANY)
    max_distance_km : integer
    *distance_filter_enabled : boolean
    created_at : timestamp
    updated_at : timestamp
  }

  entity "dating.swipe_interactions" as dating_swipe_interactions {
    *swipe_id : varchar(50) <<PK>>
    --
    *swiper_id : varchar(50) <<FK, UQ>>
    *swiped_id : varchar(50) <<FK, UQ>>
    *direction : enum(LEFT,RIGHT,SUPER)
    created_at : timestamp
    updated_at : timestamp
  }

  entity "dating.dating_matches" as dating_matches {
    *match_id : varchar(50) <<PK>>
    --
    *user_id_1 : varchar(50) <<FK, UQ>>
    *user_id_2 : varchar(50) <<FK, UQ>>
    is_active : boolean
    matched_at : timestamp
    created_at : timestamp
    updated_at : timestamp
  }
}

' ============================================================
' SCHEMA 6: conversation (7 bảng)
' ============================================================
package "Schema: conversation" {
  entity "conversation.conversations" as conv_conversations {
    *conversation_id : varchar(50) <<PK>>
    --
    *type : enum(DIRECT,GROUP)
    name : varchar(255)
    avatar_url : text
    *created_by : varchar(50) <<FK>>
    client_creation_id : varchar(36) <<UQ>>
    creation_fingerprint : varchar(64)
    dating_match_id : varchar(50) <<FK, UQ>>
    created_at : timestamp
    updated_at : timestamp
  }

  entity "conversation.conversation_members" as conv_members {
    *member_id : varchar(50) <<PK>>
    --
    *conversation_id : varchar(50) <<FK>>
    *user_id : varchar(50) <<FK>>
    role : enum(ADMIN,MEMBER)
    joined_at : timestamp
    cleared_at : timestamp
    created_at : timestamp
    updated_at : timestamp
  }

  entity "conversation.messages" as conv_messages {
    *message_id : varchar(50) <<PK>>
    --
    *conversation_id : varchar(50) <<FK>>
    *sender_id : varchar(50) <<FK>>
    content : text
    type : enum(TEXT,IMAGE,VIDEO,FILE,AUDIO,SYSTEM)
    is_deleted : boolean
    client_message_id : varchar(36) <<UQ>>
    media_fingerprint : varchar(64)
    *edit_version : integer
    edited_at : timestamp
    text_send_hash : varchar(64)
    created_at : timestamp
    updated_at : timestamp
  }

  entity "conversation.message_read_receipts" as conv_read_receipts {
    *receipt_id : varchar(50) <<PK>>
    --
    *message_id : varchar(50) <<FK, UQ>>
    *user_id : varchar(50) <<FK, UQ>>
    read_at : timestamp
    created_at : timestamp
    updated_at : timestamp
  }

  entity "conversation.message_attachments" as conv_attachments {
    *attachment_id : varchar(50) <<PK>>
    --
    *message_id : varchar(50) <<FK>>
    *url : text
    file_name : varchar(255)
    file_size : bigint
    mime_type : varchar(100)
    created_at : timestamp
    updated_at : timestamp
  }

  entity "conversation.call_logs" as conv_call_logs {
    *call_id : varchar(50) <<PK>>
    --
    *conversation_id : varchar(50) <<FK>>
    *caller_id : varchar(50) <<FK>>
    *type : enum(AUDIO,VIDEO)
    *status : enum(MISSED,ANSWERED,DECLINED,ENDED)
    duration_seconds : integer
    started_at : timestamp
    ended_at : timestamp
    created_at : timestamp
    updated_at : timestamp
  }

  entity "conversation.call_participants" as conv_call_participants {
    *participant_id : varchar(50) <<PK>>
    --
    *call_id : varchar(50) <<FK>>
    *user_id : varchar(50) <<FK>>
    joined_at : timestamp
    left_at : timestamp
    created_at : timestamp
    updated_at : timestamp
  }
}

' ============================================================
' SCHEMA 7: notification (4 bảng)
' ============================================================
package "Schema: notification" {
  entity "notification.notifications" as notif_notifications {
    *notification_id : varchar(50) <<PK>>
    --
    *recipient_id : varchar(50) <<FK>>
    sender_id : varchar(50) <<FK>>
    *type : enum(NotificationType)
    *title : varchar(255)
    body : text
    data : jsonb
    is_read : boolean
    created_at : timestamp
    updated_at : timestamp
  }

  entity "notification.user_notification_settings" as notif_settings {
    *setting_id : varchar(50) <<PK>>
    --
    *user_id : varchar(50) <<FK, UQ>>
    push_enabled : boolean
    email_enabled : boolean
    friend_requests : boolean
    messages : boolean
    post_likes : boolean
    post_comments : boolean
    dating_matches : boolean
    created_at : timestamp
    updated_at : timestamp
  }

  entity "notification.user_device_tokens" as notif_device_tokens {
    *token_id : varchar(50) <<PK>>
    --
    *user_id : varchar(50) <<FK>>
    *device_token : text
    *platform : enum(IOS,ANDROID,WEB)
    is_active : boolean
    created_at : timestamp
    updated_at : timestamp
  }

  entity "notification.notification_delivery_logs" as notif_delivery_logs {
    *log_id : varchar(50) <<PK>>
    --
    *notification_id : varchar(50) <<FK>>
    *channel : enum(PUSH,EMAIL,IN_APP)
    status : enum(PENDING,SENT,FAILED)
    sent_at : timestamp
    error_message : text
    created_at : timestamp
    updated_at : timestamp
  }
}

' ============================================================
' SCHEMA 8: advertisement (4 bảng)
' ============================================================
package "Schema: advertisement" {
  entity "advertisement.advertisements" as ad_advertisements {
    *ad_id : varchar(50) <<PK>>
    --
    *advertiser_id : varchar(50) <<FK>>
    *title : varchar(255)
    description : text
    media_url : text
    landing_url : text
    status : enum(DRAFT,ACTIVE,PAUSED,ENDED,REJECTED)
    budget : decimal(12,2)
    start_date : date
    end_date : date
    created_at : timestamp
    updated_at : timestamp
  }

  entity "advertisement.advertisement_targeting" as ad_targeting {
    *targeting_id : varchar(50) <<PK>>
    --
    *ad_id : varchar(50) <<FK, UQ>>
    min_age : integer
    max_age : integer
    genders : varchar[]
    locations : varchar[]
    interests : varchar[]
    created_at : timestamp
    updated_at : timestamp
  }

  entity "advertisement.advertisement_stats" as ad_stats {
    *stat_id : varchar(50) <<PK>>
    --
    *ad_id : varchar(50) <<FK, UQ>>
    impressions : bigint
    clicks : bigint
    spend : decimal(12,2)
    created_at : timestamp
    updated_at : timestamp
  }

  entity "advertisement.advertisement_impressions" as ad_impressions {
    *impression_id : varchar(50) <<PK>>
    --
    *ad_id : varchar(50) <<FK>>
    user_id : varchar(50) <<FK>>
    is_clicked : boolean
    shown_at : timestamp
    created_at : timestamp
    updated_at : timestamp
  }
}

' ============================================================
' SCHEMA 9: ai_data (14 bảng)
' ============================================================
package "Schema: ai_data" {
  entity "ai_data.ai_datasets" as ai_datasets {
    *dataset_id : varchar(50) <<PK>>
    --
    *name : varchar(255)
    description : text
    type : varchar(100)
    record_count : bigint
    created_at : timestamp
    updated_at : timestamp
  }

  entity "ai_data.ai_model_versions" as ai_model_versions {
    *model_version_id : varchar(50) <<PK>>
    --
    *model_name : varchar(100)
    *version : varchar(50)
    description : text
    status : enum(TRAINING,READY,DEPRECATED)
    created_at : timestamp
    updated_at : timestamp
  }

  entity "ai_data.ai_training_runs" as ai_training_runs {
    *run_id : varchar(50) <<PK>>
    --
    *model_version_id : varchar(50) <<FK>>
    dataset_id : varchar(50) <<FK>>
    status : enum(PENDING,RUNNING,COMPLETED,FAILED)
    started_at : timestamp
    ended_at : timestamp
    metrics : jsonb
    created_at : timestamp
    updated_at : timestamp
  }

  entity "ai_data.ai_censorship_logs" as ai_censorship_logs {
    *log_id : varchar(50) <<PK>>
    --
    *content_type : varchar(50)
    *content_id : varchar(50)
    user_id : varchar(50) <<FK>>
    *result : enum(SAFE,FLAGGED,BLOCKED)
    confidence : float
    reason : text
    created_at : timestamp
    updated_at : timestamp
  }

  entity "ai_data.sentiment_analysis_logs" as ai_sentiment_logs {
    *log_id : varchar(50) <<PK>>
    --
    *content_type : varchar(50)
    *content_id : varchar(50)
    *sentiment : enum(POSITIVE,NEUTRAL,NEGATIVE)
    score : float
    created_at : timestamp
    updated_at : timestamp
  }

  entity "ai_data.recommendation_caches" as ai_rec_caches {
    *cache_id : varchar(50) <<PK>>
    --
    *user_id : varchar(50) <<FK>>
    *type : varchar(50)
    recommendations : jsonb
    expires_at : timestamp
    created_at : timestamp
    updated_at : timestamp
  }

  entity "ai_data.recommendation_logs" as ai_rec_logs {
    *log_id : varchar(50) <<PK>>
    --
    *user_id : varchar(50) <<FK>>
    *recommended_id : varchar(50)
    *type : varchar(50)
    score : float
    is_clicked : boolean
    created_at : timestamp
    updated_at : timestamp
  }

  entity "ai_data.user_behavior_logs" as ai_behavior_logs {
    *log_id : varchar(50) <<PK>>
    --
    *user_id : varchar(50) <<FK>>
    *action : varchar(100)
    entity_type : varchar(50)
    entity_id : varchar(50)
    metadata : jsonb
    created_at : timestamp
    updated_at : timestamp
  }

  entity "ai_data.search_logs" as ai_search_logs {
    *log_id : varchar(50) <<PK>>
    --
    user_id : varchar(50) <<FK>>
    *query : text
    result_count : integer
    created_at : timestamp
    updated_at : timestamp
  }

  entity "ai_data.trust_scores" as ai_trust_scores {
    *score_id : varchar(50) <<PK>>
    --
    *user_id : varchar(50) <<FK, UQ>>
    score : float
    level : enum(HIGH,MEDIUM,LOW,BANNED)
    created_at : timestamp
    updated_at : timestamp
  }

  entity "ai_data.trust_score_logs" as ai_trust_score_logs {
    *log_id : varchar(50) <<PK>>
    --
    *user_id : varchar(50) <<FK>>
    *delta : float
    reason : text
    created_at : timestamp
    updated_at : timestamp
  }

  entity "ai_data.report_categories" as ai_report_categories {
    *category_id : varchar(50) <<PK>>
    --
    *name : varchar(100) <<UQ>>
    description : text
    created_at : timestamp
    updated_at : timestamp
  }

  entity "ai_data.user_reports" as ai_user_reports {
    *report_id : varchar(50) <<PK>>
    --
    *reporter_id : varchar(50) <<FK>>
    reported_id : varchar(50) <<FK>>
    content_type : varchar(50)
    content_id : varchar(50)
    category_id : varchar(50) <<FK>>
    description : text
    status : enum(PENDING,REVIEWED,RESOLVED,DISMISSED)
    created_at : timestamp
    updated_at : timestamp
  }

  entity "ai_data.appeal_requests" as ai_appeal_requests {
    *appeal_id : varchar(50) <<PK>>
    --
    *user_id : varchar(50) <<FK>>
    report_id : varchar(50) <<FK>>
    *reason : text
    status : enum(PENDING,APPROVED,REJECTED)
    reviewed_by : varchar(50) <<FK>>
    created_at : timestamp
    updated_at : timestamp
  }
}

' ============================================================
' QUAN HỆ KHÓA NGOẠI NỘI SCHEMA (Vật lý - Nét liền)
' ============================================================
' account
account_accounts ||--o| account_users : account_id
account_accounts ||--o| account_admin_profiles : account_id
account_accounts ||--o{ account_user_verifications : account_id
account_users ||--|| account_user_profiles : user_id

' content
content_posts ||--o{ content_post_media : post_id
content_posts ||--o{ content_post_reactions : post_id
content_posts ||--o{ content_comments : post_id
content_comments |o--o{ content_comments : parent_comment_id
content_comments ||--o{ content_comment_likes : comment_id
content_posts ||--o{ content_post_hashtags : post_id
content_hashtags ||--o{ content_post_hashtags : hashtag_id
content_posts ||--o{ content_saved_posts : post_id
content_posts ||--o{ content_post_shares : post_id
content_stories ||--o{ content_story_viewers : story_id

' dating
dating_profiles ||--o{ dating_media : dating_profile_id
dating_profiles ||--|| dating_preferences : dating_profile_id

' conversation
conv_conversations ||--o{ conv_members : conversation_id
conv_conversations ||--o{ conv_messages : conversation_id
conv_messages ||--o{ conv_read_receipts : message_id
conv_messages ||--o{ conv_attachments : message_id
conv_conversations ||--o{ conv_call_logs : conversation_id
conv_call_logs ||--o{ conv_call_participants : call_id

' notification
notif_notifications ||--o{ notif_delivery_logs : notification_id

' advertisement
ad_advertisements ||--|| ad_targeting : ad_id
ad_advertisements ||--|| ad_stats : ad_id
ad_advertisements ||--o{ ad_impressions : ad_id

' ai_data
ai_model_versions ||--o{ ai_training_runs : model_version_id
ai_datasets |o--o{ ai_training_runs : dataset_id
ai_report_categories |o--o{ ai_user_reports : category_id
ai_user_reports |o--o{ ai_appeal_requests : report_id

' ============================================================
' QUAN HỆ KHÓA NGOẠI LIÊN SCHEMA (Logic/ORM - Nét đứt)
' ============================================================
' auth -> account
account_accounts ||..o{ auth_refresh_tokens : account_id
account_accounts ||..o{ auth_oauth_providers : account_id

' friend -> account
account_users ||..o{ friend_friend_requests : sender_id / receiver_id
account_users ||..o{ friend_friendships : user_id_1 / user_id_2
account_users ||..o{ friend_user_blocks : blocker_id / blocked_id

' content -> account
account_users ||..o{ content_posts : user_id
account_users ||..o{ content_post_reactions : user_id
account_users ||..o{ content_comments : user_id
account_users ||..o{ content_comment_likes : user_id
account_users ||..o{ content_saved_posts : user_id
account_users ||..o{ content_post_shares : user_id
account_users ||..o{ content_stories : user_id
account_users ||..o{ content_story_viewers : viewer_id

' dating -> account
account_users ||..o| dating_profiles : user_id
account_users ||..o{ dating_swipe_interactions : swiper_id / swiped_id
account_users ||..o{ dating_matches : user_id_1 / user_id_2

' conversation -> account & dating
account_users ||..o{ conv_conversations : created_by
dating_matches |o..o| conv_conversations : dating_match_id
account_users ||..o{ conv_members : user_id
account_users ||..o{ conv_messages : sender_id
account_users ||..o{ conv_read_receipts : user_id
account_users ||..o{ conv_call_logs : caller_id
account_users ||..o{ conv_call_participants : user_id

' notification -> account
account_users ||..o{ notif_notifications : recipient_id / sender_id
account_users ||..o| notif_settings : user_id
account_users ||..o{ notif_device_tokens : user_id

' advertisement -> account
account_users ||..o{ ad_advertisements : advertiser_id
account_users |o..o{ ad_impressions : user_id

' ai_data -> account
account_users |o..o{ ai_censorship_logs : user_id
account_users ||..o{ ai_rec_caches : user_id
account_users ||..o{ ai_rec_logs : user_id
account_users ||..o{ ai_behavior_logs : user_id
account_users |o..o{ ai_search_logs : user_id
account_users ||..o| ai_trust_scores : user_id
account_users ||..o{ ai_trust_score_logs : user_id
account_users ||..o{ ai_user_reports : reporter_id / reported_id
account_users ||..o{ ai_appeal_requests : user_id
account_admin_profiles |o..o{ ai_appeal_requests : reviewed_by

@enduml
```

---

## 3. Hướng dẫn vẽ lại trên Visual Paradigm ERD (Giống ảnh `Thiết kế cơ sở dữ liệu cho cả hệ thống.png`)

1. **Tạo sơ đồ:** `Diagram -> New -> Entity Relationship Diagram (Physical ERD)`.
2. **Thiết lập DBMS PostgreSQL:** `Tools -> DB -> Database Configuration -> PostgreSQL` để hỗ trợ đầy đủ kiểu `varchar`, `text`, `jsonb`, `timestamp`, `bigint`, `boolean`, `varchar[]`.
3. **Hiển thị đúng biểu tượng như template:**
   - **PK:** Đánh dấu `Primary Key` (hiển thị biểu tượng chìa khóa vàng + chữ `U` đỏ bên phải).
   - **Not Null:** Bỏ chọn `Nullable` (hiển thị biểu tượng ô vuông `N` màu nâu bên phải).
   - **Unique:** Tạo `Unique Constraint` hoặc `Unique Index` (hiển thị chữ `U` đỏ bên phải).
   - **FK:** Kéo `One-to-Many Relationship` hoặc `One-to-One Relationship` (hiển thị mũi tên xanh + chữ in nghiêng cho cột khóa ngoại).
4. **Màu sắc:** Visual Paradigm mặc định tạo bảng ERD màu vàng cam bo góc giống y hệt template `Thiết kế cơ sở dữ liệu cho cả hệ thống.png`.
5. **Mẹo vẽ không bị chồng dây:** Nhóm các bảng vào **9 khung `Schema` (hoặc `Package`)** xung quanh bảng trung tâm `account.users` và dùng đường `Orthogonal / Right-Angle` với nét đứt cho các quan hệ liên schema.
# 4. Thiết kế cơ sở dữ liệu cho cả hệ thống (1 biểu đồ chung)

> **Tài liệu phục vụ mục 2.4.4 — Báo cáo Đồ án tốt nghiệp**  
> **Ánh xạ 1-1 từ 28 lớp thiết kế ở mục 2.4.3** sang **28 bảng vật lý** trong PostgreSQL 16 (chia trên 8 schemas theo chức năng cốt lõi của 12 Use Case đã chốt).  
> **Đối chiếu template:** `Thiết kế cơ sở dữ liệu cho cả hệ thống.png` & `Viết về thiết kế cơ sở dữ liệu cho cả hệ thống.png` (Visual Paradigm Physical ERD — bảng màu vàng cam bo góc, không khung package, hiển thị rõ PK, FK, kiểu dữ liệu, `NN` = dấu `*`, `UQ` = `<<UQ>>`).

---

## 1. Bảng ánh xạ Lớp thực thể → Bảng CSDL vật lý (28 bảng / 8 schemas)

| STT | Schema | Số bảng | Danh sách bảng (khớp 100% migrations PostgreSQL) | Phục vụ Use Case |
| :-: | :--- | :-: | :--- | :--- |
| 1 | `account` | 4 | `accounts`, `users`, `user_profiles`, `admin_profiles` | UC01, UC02, UC07, UC11, UC12 |
| 2 | `auth` | 1 | `refresh_tokens` | UC02, UC11 |
| 3 | `friend` | 3 | `friend_requests`, `friendships`, `user_blocks` | UC04 |
| 4 | `content` | 6 | `posts`, `post_media`, `post_reactions`, `comments`, `stories`, `story_viewers` | UC05, UC06, UC08 |
| 5 | `conversation` | 5 | `conversations`, `conversation_members`, `messages`, `message_attachments`, `call_logs` | UC09, UC10 |
| 6 | `notification` | 1 | `notifications` | UC03 |
| 7 | `dating` | 5 | `dating_profiles`, `dating_media`, `dating_preferences`, `swipe_interactions`, `dating_matches` | UC10 |
| 8 | `ai_data` | 3 | `user_reports`, `ai_censorship_logs`, `trust_scores` | UC10, UC12 |
| | **Tổng** | **28** | **Đồng bộ 1-1 với mục 2.4.2 & 2.4.3** | **Đủ 12/12 Use Case** |

> **Quy ước đường nối trong sơ đồ ERD:**
> - **Nét liền (`||--o{`, `||--o|`, `||--||`):** Khóa ngoại vật lý (`REFERENCES`) nội bộ trong cùng schema.
> - **Nét đứt (`||..o{`, `||..o|`):** Tham chiếu khóa ngoại logic liên schema (do CSDL phân tách theo schema dịch vụ).

---

## 2. Code PlantUML — Thiết kế Cơ sở dữ liệu toàn hệ thống (1 biểu đồ chung — 28 bảng)

```plantuml
@startuml ThietKe_CSDL_ToanHeThong
hide circle
skinparam shadowing false
skinparam linetype ortho
skinparam roundcorner 12

' === Màu sắc Visual Paradigm ERD (tông vàng cam khớp ảnh template) ===
skinparam class {
  BackgroundColor #F4D7A8
  HeaderBackgroundColor #E4B876
  BorderColor #8C5A2B
  BorderThickness 1.2
  FontColor #2B1A08
  FontStyle bold
  AttributeFontColor #2B1A08
  AttributeFontSize 10
}
skinparam arrow {
  Color #6E4215
  FontSize 10
}

' ============================================================
' 1. SCHEMA account (4 bảng) & auth (1 bảng)
' ============================================================
entity "account.accounts" as account_accounts {
  *account_id : varchar(50) <<PK>>
  --
  *username : varchar(50) <<UQ>>
  *email : varchar(255) <<UQ>>
  *password_hash : varchar(255)
  *role : enum(USER,ADMIN)
  is_email_verified : boolean
  is_active : boolean
  created_at : timestamp
  updated_at : timestamp
}

entity "account.users" as account_users {
  *user_id : varchar(50) <<PK>>
  --
  *account_id : varchar(50) <<FK, UQ>>
  *full_name : varchar(100)
  date_of_birth : date
  gender : enum(MALE,FEMALE,OTHER)
  avatar_url : text
  cover_url : text
  bio : text
  location : varchar(255)
  website : varchar(255)
  created_at : timestamp
  updated_at : timestamp
}

entity "account.user_profiles" as account_user_profiles {
  *profile_id : varchar(50) <<PK>>
  --
  *user_id : varchar(50) <<FK, UQ>>
  phone_number : varchar(20)
  relationship_status : varchar(50)
  education : text
  work : text
  interests : varchar[]
  privacy_level : enum(PUBLIC,FRIENDS,PRIVATE)
  created_at : timestamp
  updated_at : timestamp
}

entity "account.admin_profiles" as account_admin_profiles {
  *admin_id : varchar(50) <<PK>>
  --
  *account_id : varchar(50) <<FK, UQ>>
  department : varchar(100)
  permissions : varchar[]
  created_at : timestamp
  updated_at : timestamp
}

entity "auth.refresh_tokens" as auth_refresh_tokens {
  *token_id : varchar(50) <<PK>>
  --
  *account_id : varchar(50) <<FK>>
  *token_hash : varchar(255) <<UQ>>
  device_info : text
  ip_address : varchar(45)
  *expires_at : timestamp
  is_revoked : boolean
  created_at : timestamp
  updated_at : timestamp
}

' ============================================================
' 2. SCHEMA friend (3 bảng)
' ============================================================
entity "friend.friend_requests" as friend_friend_requests {
  *request_id : varchar(50) <<PK>>
  --
  *sender_id : varchar(50) <<FK>>
  *receiver_id : varchar(50) <<FK>>
  *status : enum(PENDING,ACCEPTED,REJECTED,CANCELLED)
  message : text
  created_at : timestamp
  updated_at : timestamp
}

entity "friend.friendships" as friend_friendships {
  *friendship_id : varchar(50) <<PK>>
  --
  *user_id_1 : varchar(50) <<FK>>
  *user_id_2 : varchar(50) <<FK>>
  created_at : timestamp
  updated_at : timestamp
}

entity "friend.user_blocks" as friend_user_blocks {
  *block_id : varchar(50) <<PK>>
  --
  *blocker_id : varchar(50) <<FK>>
  *blocked_id : varchar(50) <<FK>>
  created_at : timestamp
  updated_at : timestamp
}

' ============================================================
' 3. SCHEMA content (6 bảng)
' ============================================================
entity "content.posts" as content_posts {
  *post_id : varchar(50) <<PK>>
  --
  *user_id : varchar(50) <<FK>>
  content : text
  visibility : enum(PUBLIC,FRIENDS,PRIVATE)
  is_deleted : boolean
  created_at : timestamp
  updated_at : timestamp
}

entity "content.post_media" as content_post_media {
  *media_id : varchar(50) <<PK>>
  --
  *post_id : varchar(50) <<FK>>
  *url : text
  *type : enum(IMAGE,VIDEO)
  order_index : integer
  created_at : timestamp
}

entity "content.post_reactions" as content_post_reactions {
  *reaction_id : varchar(50) <<PK>>
  --
  *post_id : varchar(50) <<FK>>
  *user_id : varchar(50) <<FK>>
  *type : enum(LIKE,LOVE,HAHA,WOW,SAD,ANGRY)
  created_at : timestamp
}

entity "content.comments" as content_comments {
  *comment_id : varchar(50) <<PK>>
  --
  *post_id : varchar(50) <<FK>>
  *user_id : varchar(50) <<FK>>
  parent_comment_id : varchar(50) <<FK>>
  *content : text
  is_deleted : boolean
  created_at : timestamp
  updated_at : timestamp
}

entity "content.stories" as content_stories {
  *story_id : varchar(50) <<PK>>
  --
  *user_id : varchar(50) <<FK>>
  *media_url : text
  *media_type : enum(IMAGE,VIDEO)
  caption : text
  *expires_at : timestamp
  created_at : timestamp
}

entity "content.story_viewers" as content_story_viewers {
  *view_id : varchar(50) <<PK>>
  --
  *story_id : varchar(50) <<FK>>
  *viewer_id : varchar(50) <<FK>>
  viewed_at : timestamp
}

' ============================================================
' 4. SCHEMA conversation (5 bảng)
' ============================================================
entity "conversation.conversations" as conv_conversations {
  *conversation_id : varchar(50) <<PK>>
  --
  *type : enum(DIRECT,GROUP)
  name : varchar(255)
  avatar_url : text
  *created_by : varchar(50) <<FK>>
  dating_match_id : varchar(50) <<FK, UQ>>
  created_at : timestamp
  updated_at : timestamp
}

entity "conversation.conversation_members" as conv_members {
  *member_id : varchar(50) <<PK>>
  --
  *conversation_id : varchar(50) <<FK>>
  *user_id : varchar(50) <<FK>>
  role : enum(ADMIN,MEMBER)
  joined_at : timestamp
  cleared_at : timestamp
}

entity "conversation.messages" as conv_messages {
  *message_id : varchar(50) <<PK>>
  --
  *conversation_id : varchar(50) <<FK>>
  *sender_id : varchar(50) <<FK>>
  content : text
  type : enum(TEXT,IMAGE,VIDEO,FILE,AUDIO,SYSTEM)
  is_deleted : boolean
  *edit_version : integer
  edited_at : timestamp
  created_at : timestamp
}

entity "conversation.message_attachments" as conv_attachments {
  *attachment_id : varchar(50) <<PK>>
  --
  *message_id : varchar(50) <<FK>>
  *url : text
  file_name : varchar(255)
  file_size : bigint
  mime_type : varchar(100)
  created_at : timestamp
}

entity "conversation.call_logs" as conv_call_logs {
  *call_id : varchar(50) <<PK>>
  --
  *conversation_id : varchar(50) <<FK>>
  *caller_id : varchar(50) <<FK>>
  *type : enum(AUDIO,VIDEO)
  *status : enum(MISSED,ANSWERED,DECLINED,ENDED)
  duration_seconds : integer
  started_at : timestamp
  ended_at : timestamp
  created_at : timestamp
}

' ============================================================
' 5. SCHEMA notification (1 bảng)
' ============================================================
entity "notification.notifications" as notif_notifications {
  *notification_id : varchar(50) <<PK>>
  --
  *recipient_id : varchar(50) <<FK>>
  sender_id : varchar(50) <<FK>>
  *type : enum(NotificationType)
  *title : varchar(255)
  body : text
  data : jsonb
  is_read : boolean
  created_at : timestamp
}

' ============================================================
' 6. SCHEMA dating (5 bảng)
' ============================================================
entity "dating.dating_profiles" as dating_profiles {
  *dating_profile_id : varchar(50) <<PK>>
  --
  *user_id : varchar(50) <<FK, UQ>>
  bio : text
  is_active : boolean
  region_code : varchar(2)
  created_at : timestamp
  updated_at : timestamp
}

entity "dating.dating_media" as dating_media {
  *media_id : varchar(50) <<PK>>
  --
  *dating_profile_id : varchar(50) <<FK>>
  *url : text
  *type : enum(IMAGE,VIDEO)
  is_primary : boolean
  created_at : timestamp
}

entity "dating.dating_preferences" as dating_preferences {
  *pref_id : varchar(50) <<PK>>
  --
  *dating_profile_id : varchar(50) <<FK, UQ>>
  min_age : integer
  max_age : integer
  preferred_gender : enum(MALE,FEMALE,OTHER,ANY)
  max_distance_km : integer
  *distance_filter_enabled : boolean
  updated_at : timestamp
}

entity "dating.swipe_interactions" as dating_swipe_interactions {
  *swipe_id : varchar(50) <<PK>>
  --
  *swiper_id : varchar(50) <<FK, UQ>>
  *swiped_id : varchar(50) <<FK, UQ>>
  *direction : enum(LEFT,RIGHT,SUPER)
  created_at : timestamp
}

entity "dating.dating_matches" as dating_matches {
  *match_id : varchar(50) <<PK>>
  --
  *user_id_1 : varchar(50) <<FK, UQ>>
  *user_id_2 : varchar(50) <<FK, UQ>>
  is_active : boolean
  matched_at : timestamp
}

' ============================================================
' 7. SCHEMA ai_data (3 bảng cốt lõi cho Admin & AI)
' ============================================================
entity "ai_data.user_reports" as ai_user_reports {
  *report_id : varchar(50) <<PK>>
  --
  *reporter_id : varchar(50) <<FK>>
  reported_id : varchar(50) <<FK>>
  content_type : varchar(50)
  content_id : varchar(50)
  description : text
  status : enum(PENDING,REVIEWED,RESOLVED,DISMISSED)
  created_at : timestamp
}

entity "ai_data.ai_censorship_logs" as ai_censorship_logs {
  *log_id : varchar(50) <<PK>>
  --
  *content_type : varchar(50)
  *content_id : varchar(50)
  user_id : varchar(50) <<FK>>
  *result : enum(SAFE,FLAGGED,BLOCKED)
  confidence : float
  reason : text
  created_at : timestamp
}

entity "ai_data.trust_scores" as ai_trust_scores {
  *score_id : varchar(50) <<PK>>
  --
  *user_id : varchar(50) <<FK, UQ>>
  score : float
  level : enum(HIGH,MEDIUM,LOW,BANNED)
  updated_at : timestamp
}

' ============================================================
' QUAN HỆ KHÓA NGOẠI NỘI SCHEMA (Vật lý - Nét liền)
' ============================================================
account_accounts ||--o| account_users : account_id
account_accounts ||--o| account_admin_profiles : account_id
account_users ||--|| account_user_profiles : user_id

content_posts ||--o{ content_post_media : post_id
content_posts ||--o{ content_post_reactions : post_id
content_posts ||--o{ content_comments : post_id
content_comments |o--o{ content_comments : parent_comment_id
content_stories ||--o{ content_story_viewers : story_id

conv_conversations ||--o{ conv_members : conversation_id
conv_conversations ||--o{ conv_messages : conversation_id
conv_messages ||--o{ conv_attachments : message_id
conv_conversations ||--o{ conv_call_logs : conversation_id

dating_profiles ||--o{ dating_media : dating_profile_id
dating_profiles ||--|| dating_preferences : dating_profile_id

' ============================================================
' QUAN HỆ KHÓA NGOẠI LIÊN SCHEMA (Logic/ORM - Nét đứt)
' ============================================================
account_accounts ||..o{ auth_refresh_tokens : account_id

account_users ||..o{ friend_friend_requests : sender_id / receiver_id
account_users ||..o{ friend_friendships : user_id_1 / user_id_2
account_users ||..o{ friend_user_blocks : blocker_id / blocked_id

account_users ||..o{ content_posts : user_id
account_users ||..o{ content_post_reactions : user_id
account_users ||..o{ content_comments : user_id
account_users ||..o{ content_stories : user_id
account_users ||..o{ content_story_viewers : viewer_id

account_users ||..o{ conv_conversations : created_by
dating_matches |o..o| conv_conversations : dating_match_id
account_users ||..o{ conv_members : user_id
account_users ||..o{ conv_messages : sender_id
account_users ||..o{ conv_call_logs : caller_id

account_users ||..o{ notif_notifications : recipient_id / sender_id

account_users ||..o| dating_profiles : user_id
account_users ||..o{ dating_swipe_interactions : swiper_id / swiped_id
account_users ||..o{ dating_matches : user_id_1 / user_id_2

account_users ||..o{ ai_user_reports : reporter_id / reported_id
account_users |o..o{ ai_censorship_logs : user_id
account_users ||..o| ai_trust_scores : user_id

@enduml
```

