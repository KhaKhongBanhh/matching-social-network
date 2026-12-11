# 3. Thiết kế lớp thực thể — Pha Thiết kế (1 biểu đồ chung)

> **Tài liệu phục vụ mục 2.4.3 — Báo cáo Đồ án tốt nghiệp**  
> **Đề tài:** Xây dựng hệ thống gợi ý tương thích người dùng dựa trên học máy cho ứng dụng mạng xã hội (Matching Social Network)  
> **Đối chiếu template:** `Thiết kế lớp thực thể.png` & `Viết về thiết kế lớp thực thể.png` (Visual Paradigm)

---

## 1. Quy tắc chuyển đổi từ Pha Phân tích sang Pha Thiết kế (Theo `Viết về thiết kế lớp thực thể.png`)

1. **Bổ sung thuộc tính định danh (`id`)** cho toàn bộ 55 lớp thực thể (khớp chính xác khóa chính trong Sequelize models & 18 migrations PostgreSQL).
2. **Bổ sung kiểu dữ liệu cụ thể** cho từng thuộc tính theo hệ kiểu ứng dụng Backend Node.js / Sequelize / PostgreSQL (`string`, `int`, `bigint`, `float`, `decimal`, `boolean`, `date`, `timestamp`, `string[]`, `jsonb`).
3. **Chuẩn hóa toàn bộ trường liệt kê sang lớp `<<enumeration>>`** (28 kiểu Enum trong hệ thống) và nối với lớp thực thể bằng quan hệ tụ hợp (`o--`) giống hệt template `Thiết kế lớp thực thể.png`.
4. **Bổ sung các thuộc tính tham chiếu đối tượng** (object references) cho quan hệ hợp thành/tụ hợp/liên kết (`-account : Account`, `-profile : UserProfile`, `-media : PostMedia[]`, `-comments : Comment[]`, `-members : ConversationMember[]`, `-messages : Message[]`, v.v.).
5. **Bổ sung các thuộc tính kỹ thuật triển khai thực tế** đã có trong migrations `20260010`–`20260018`:
   - `UserVerification.attempts : int` (giới hạn số lần thử OTP đặt lại mật khẩu)
   - `DatingProfile.region_code : string`, `DatingPreference.distance_filter_enabled : boolean`
   - `Conversation.dating_match_id : string`, `client_creation_id : string`, `creation_fingerprint : string`
   - `Message.client_message_id : string`, `media_fingerprint : string`, `edit_version : int`, `edited_at : timestamp`, `text_send_hash : string`

---

## 2. Code PlantUML — Thiết kế lớp thực thể (1 biểu đồ chung)

```plantuml
@startuml ThietKe_LopThucThe
skinparam shadowing false
skinparam linetype ortho
skinparam packageStyle frame
hide circle
hide empty methods

' === Màu sắc mô phỏng Visual Paradigm Community Edition (giống ảnh template) ===
skinparam class {
  BackgroundColor #95C5ED
  BorderColor #1F4E79
  BorderThickness 1.1
  HeaderBackgroundColor #7EB6E6
  FontColor #000000
  FontStyle bold
  AttributeFontColor #000000
  AttributeFontSize 10
}
skinparam stereotypeFontSize 10
skinparam package {
  BackgroundColor #F7FAFD
  BorderColor #6B9AC4
  FontColor #1F4E79
  FontStyle bold
}
skinparam arrow {
  Color #1F4E79
  FontSize 10
}

' ============================================================
' 1. ACCOUNT & AUTH
' ============================================================
package "Account & Auth" {
  enum AccountRole <<enumeration>> {
    USER
    ADMIN
  }

  enum Gender <<enumeration>> {
    MALE
    FEMALE
    OTHER
  }

  enum PrivacyLevel <<enumeration>> {
    PUBLIC
    FRIENDS
    PRIVATE
  }

  enum VerificationType <<enumeration>> {
    EMAIL
    PHONE
    PASSWORD_RESET
  }

  enum OauthProviderType <<enumeration>> {
    GOOGLE
    FACEBOOK
    GITHUB
  }

  class Account {
    -account_id : string
    -username : string
    -email : string
    -password_hash : string
    -role : AccountRole
    -is_email_verified : boolean
    -is_active : boolean
    -created_at : timestamp
    -updated_at : timestamp
    -user : User
    -adminProfile : AdminProfile
    -verifications : UserVerification[]
    -refreshTokens : RefreshToken[]
    -oauthProviders : OauthProvider[]
  }

  class User {
    -user_id : string
    -account_id : string
    -full_name : string
    -date_of_birth : date
    -gender : Gender
    -avatar_url : string
    -cover_url : string
    -bio : string
    -location : string
    -website : string
    -created_at : timestamp
    -updated_at : timestamp
    -account : Account
    -profile : UserProfile
    -datingProfile : DatingProfile
    -posts : Post[]
    -stories : Story[]
    -notifications : Notification[]
    -trustScore : TrustScore
  }

  class UserProfile {
    -profile_id : string
    -user_id : string
    -phone_number : string
    -relationship_status : string
    -education : string
    -work : string
    -interests : string[]
    -privacy_level : PrivacyLevel
    -created_at : timestamp
    -updated_at : timestamp
    -user : User
  }

  class AdminProfile {
    -admin_id : string
    -account_id : string
    -department : string
    -permissions : string[]
    -created_at : timestamp
    -updated_at : timestamp
    -account : Account
  }

  class UserVerification {
    -verification_id : string
    -account_id : string
    -type : VerificationType
    -token : string
    -expires_at : timestamp
    -is_used : boolean
    -attempts : int
    -created_at : timestamp
    -updated_at : timestamp
    -account : Account
  }

  class RefreshToken {
    -token_id : string
    -account_id : string
    -token_hash : string
    -device_info : string
    -ip_address : string
    -expires_at : timestamp
    -is_revoked : boolean
    -created_at : timestamp
    -updated_at : timestamp
    -account : Account
  }

  class OauthProvider {
    -oauth_id : string
    -account_id : string
    -provider : OauthProviderType
    -provider_user_id : string
    -access_token : string
    -created_at : timestamp
    -updated_at : timestamp
    -account : Account
  }
}

' ============================================================
' 2. FRIEND
' ============================================================
package "Friend" {
  enum FriendRequestStatus <<enumeration>> {
    PENDING
    ACCEPTED
    REJECTED
    CANCELLED
  }

  class FriendRequest {
    -request_id : string
    -sender_id : string
    -receiver_id : string
    -status : FriendRequestStatus
    -message : string
    -created_at : timestamp
    -updated_at : timestamp
    -sender : User
    -receiver : User
  }

  class Friendship {
    -friendship_id : string
    -user_id_1 : string
    -user_id_2 : string
    -created_at : timestamp
    -updated_at : timestamp
    -user1 : User
    -user2 : User
  }

  class UserBlock {
    -block_id : string
    -blocker_id : string
    -blocked_id : string
    -created_at : timestamp
    -updated_at : timestamp
    -blocker : User
    -blocked : User
  }
}

' ============================================================
' 3. CONTENT
' ============================================================
package "Content" {
  enum PostVisibility <<enumeration>> {
    PUBLIC
    FRIENDS
    PRIVATE
  }

  enum MediaType <<enumeration>> {
    IMAGE
    VIDEO
  }

  enum ReactionType <<enumeration>> {
    LIKE
    LOVE
    HAHA
    WOW
    SAD
    ANGRY
  }

  class Post {
    -post_id : string
    -user_id : string
    -content : string
    -visibility : PostVisibility
    -is_deleted : boolean
    -created_at : timestamp
    -updated_at : timestamp
    -author : User
    -media : PostMedia[]
    -reactions : PostReaction[]
    -comments : Comment[]
    -hashtags : Hashtag[]
    -saves : SavedPost[]
    -shares : PostShare[]
  }

  class PostMedia {
    -media_id : string
    -post_id : string
    -url : string
    -type : MediaType
    -order_index : int
    -created_at : timestamp
    -updated_at : timestamp
    -post : Post
  }

  class PostReaction {
    -reaction_id : string
    -post_id : string
    -user_id : string
    -type : ReactionType
    -created_at : timestamp
    -updated_at : timestamp
    -post : Post
    -user : User
  }

  class Comment {
    -comment_id : string
    -post_id : string
    -user_id : string
    -parent_comment_id : string
    -content : string
    -is_deleted : boolean
    -created_at : timestamp
    -updated_at : timestamp
    -post : Post
    -user : User
    -parent : Comment
    -replies : Comment[]
    -likes : CommentLike[]
  }

  class CommentLike {
    -like_id : string
    -comment_id : string
    -user_id : string
    -created_at : timestamp
    -updated_at : timestamp
    -comment : Comment
    -user : User
  }

  class Hashtag {
    -hashtag_id : string
    -name : string
    -post_count : int
    -created_at : timestamp
    -updated_at : timestamp
    -posts : Post[]
  }

  class PostHashtag {
    -post_id : string
    -hashtag_id : string
    -created_at : timestamp
    -updated_at : timestamp
    -post : Post
    -hashtag : Hashtag
  }

  class SavedPost {
    -save_id : string
    -user_id : string
    -post_id : string
    -created_at : timestamp
    -updated_at : timestamp
    -user : User
    -post : Post
  }

  class PostShare {
    -share_id : string
    -post_id : string
    -user_id : string
    -message : string
    -created_at : timestamp
    -updated_at : timestamp
    -post : Post
    -user : User
  }

  class Story {
    -story_id : string
    -user_id : string
    -media_url : string
    -media_type : MediaType
    -caption : string
    -expires_at : timestamp
    -created_at : timestamp
    -updated_at : timestamp
    -user : User
    -viewers : StoryViewer[]
  }

  class StoryViewer {
    -view_id : string
    -story_id : string
    -viewer_id : string
    -viewed_at : timestamp
    -created_at : timestamp
    -updated_at : timestamp
    -story : Story
    -viewer : User
  }
}

' ============================================================
' 4. DATING
' ============================================================
package "Dating" {
  enum PreferredGender <<enumeration>> {
    MALE
    FEMALE
    OTHER
    ANY
  }

  enum SwipeDirection <<enumeration>> {
    LEFT
    RIGHT
    SUPER
  }

  class DatingProfile {
    -dating_profile_id : string
    -user_id : string
    -bio : string
    -is_active : boolean
    -region_code : string
    -created_at : timestamp
    -updated_at : timestamp
    -user : User
    -media : DatingMedia[]
    -preference : DatingPreference
  }

  class DatingMedia {
    -media_id : string
    -dating_profile_id : string
    -url : string
    -type : MediaType
    -is_primary : boolean
    -created_at : timestamp
    -updated_at : timestamp
    -datingProfile : DatingProfile
  }

  class DatingPreference {
    -pref_id : string
    -dating_profile_id : string
    -min_age : int
    -max_age : int
    -preferred_gender : PreferredGender
    -max_distance_km : int
    -distance_filter_enabled : boolean
    -created_at : timestamp
    -updated_at : timestamp
    -datingProfile : DatingProfile
  }

  class SwipeInteraction {
    -swipe_id : string
    -swiper_id : string
    -swiped_id : string
    -direction : SwipeDirection
    -created_at : timestamp
    -updated_at : timestamp
    -swiper : User
    -swiped : User
  }

  class DatingMatch {
    -match_id : string
    -user_id_1 : string
    -user_id_2 : string
    -is_active : boolean
    -matched_at : timestamp
    -created_at : timestamp
    -updated_at : timestamp
    -user1 : User
    -user2 : User
    -conversation : Conversation
  }
}

' ============================================================
' 5. CONVERSATION & CALL
' ============================================================
package "Conversation & Call" {
  enum ConversationType <<enumeration>> {
    DIRECT
    GROUP
  }

  enum ConversationMemberRole <<enumeration>> {
    ADMIN
    MEMBER
  }

  enum MessageType <<enumeration>> {
    TEXT
    IMAGE
    VIDEO
    FILE
    AUDIO
    SYSTEM
  }

  enum CallType <<enumeration>> {
    AUDIO
    VIDEO
  }

  enum CallStatus <<enumeration>> {
    MISSED
    ANSWERED
    DECLINED
    ENDED
  }

  class Conversation {
    -conversation_id : string
    -type : ConversationType
    -name : string
    -avatar_url : string
    -created_by : string
    -client_creation_id : string
    -creation_fingerprint : string
    -dating_match_id : string
    -created_at : timestamp
    -updated_at : timestamp
    -creator : User
    -datingMatch : DatingMatch
    -members : ConversationMember[]
    -messages : Message[]
    -callLogs : CallLog[]
  }

  class ConversationMember {
    -member_id : string
    -conversation_id : string
    -user_id : string
    -role : ConversationMemberRole
    -joined_at : timestamp
    -cleared_at : timestamp
    -created_at : timestamp
    -updated_at : timestamp
    -conversation : Conversation
    -user : User
  }

  class Message {
    -message_id : string
    -conversation_id : string
    -sender_id : string
    -content : string
    -type : MessageType
    -is_deleted : boolean
    -client_message_id : string
    -media_fingerprint : string
    -edit_version : int
    -edited_at : timestamp
    -text_send_hash : string
    -created_at : timestamp
    -updated_at : timestamp
    -conversation : Conversation
    -sender : User
    -attachments : MessageAttachment[]
    -readReceipts : MessageReadReceipt[]
  }

  class MessageAttachment {
    -attachment_id : string
    -message_id : string
    -url : string
    -file_name : string
    -file_size : bigint
    -mime_type : string
    -created_at : timestamp
    -updated_at : timestamp
    -message : Message
  }

  class MessageReadReceipt {
    -receipt_id : string
    -message_id : string
    -user_id : string
    -read_at : timestamp
    -created_at : timestamp
    -updated_at : timestamp
    -message : Message
    -user : User
  }

  class CallLog {
    -call_id : string
    -conversation_id : string
    -caller_id : string
    -type : CallType
    -status : CallStatus
    -duration_seconds : int
    -started_at : timestamp
    -ended_at : timestamp
    -created_at : timestamp
    -updated_at : timestamp
    -conversation : Conversation
    -caller : User
    -participants : CallParticipant[]
  }

  class CallParticipant {
    -participant_id : string
    -call_id : string
    -user_id : string
    -joined_at : timestamp
    -left_at : timestamp
    -created_at : timestamp
    -updated_at : timestamp
    -callLog : CallLog
    -user : User
  }
}

' ============================================================
' 6. NOTIFICATION
' ============================================================
package "Notification" {
  enum NotificationType <<enumeration>> {
    FRIEND_REQUEST
    FRIEND_ACCEPT
    POST_LIKE
    POST_COMMENT
    COMMENT_LIKE
    POST_SHARE
    DATING_MATCH
    MESSAGE
    CALL
    SYSTEM
  }

  enum DevicePlatform <<enumeration>> {
    IOS
    ANDROID
    WEB
  }

  enum DeliveryChannel <<enumeration>> {
    PUSH
    EMAIL
    IN_APP
  }

  enum DeliveryStatus <<enumeration>> {
    PENDING
    SENT
    FAILED
  }

  class Notification {
    -notification_id : string
    -recipient_id : string
    -sender_id : string
    -type : NotificationType
    -title : string
    -body : string
    -data : jsonb
    -is_read : boolean
    -created_at : timestamp
    -updated_at : timestamp
    -recipient : User
    -sender : User
    -deliveryLogs : NotificationDeliveryLog[]
  }

  class UserNotificationSetting {
    -setting_id : string
    -user_id : string
    -push_enabled : boolean
    -email_enabled : boolean
    -friend_requests : boolean
    -messages : boolean
    -post_likes : boolean
    -post_comments : boolean
    -dating_matches : boolean
    -created_at : timestamp
    -updated_at : timestamp
    -user : User
  }

  class UserDeviceToken {
    -token_id : string
    -user_id : string
    -device_token : string
    -platform : DevicePlatform
    -is_active : boolean
    -created_at : timestamp
    -updated_at : timestamp
    -user : User
  }

  class NotificationDeliveryLog {
    -log_id : string
    -notification_id : string
    -channel : DeliveryChannel
    -status : DeliveryStatus
    -sent_at : timestamp
    -error_message : string
    -created_at : timestamp
    -updated_at : timestamp
    -notification : Notification
  }
}

' ============================================================
' 7. ADVERTISEMENT
' ============================================================
package "Advertisement" {
  enum AdvertisementStatus <<enumeration>> {
    DRAFT
    ACTIVE
    PAUSED
    ENDED
    REJECTED
  }

  class Advertisement {
    -ad_id : string
    -advertiser_id : string
    -title : string
    -description : string
    -media_url : string
    -landing_url : string
    -status : AdvertisementStatus
    -budget : decimal
    -start_date : date
    -end_date : date
    -created_at : timestamp
    -updated_at : timestamp
    -advertiser : User
    -targeting : AdvertisementTargeting
    -stats : AdvertisementStat
    -impressions : AdvertisementImpression[]
  }

  class AdvertisementTargeting {
    -targeting_id : string
    -ad_id : string
    -min_age : int
    -max_age : int
    -genders : string[]
    -locations : string[]
    -interests : string[]
    -created_at : timestamp
    -updated_at : timestamp
    -advertisement : Advertisement
  }

  class AdvertisementStat {
    -stat_id : string
    -ad_id : string
    -impressions : bigint
    -clicks : bigint
    -spend : decimal
    -created_at : timestamp
    -updated_at : timestamp
    -advertisement : Advertisement
  }

  class AdvertisementImpression {
    -impression_id : string
    -ad_id : string
    -user_id : string
    -is_clicked : boolean
    -shown_at : timestamp
    -created_at : timestamp
    -updated_at : timestamp
    -advertisement : Advertisement
    -user : User
  }
}

' ============================================================
' 8. AI DATA, TRUST & MODERATION
' ============================================================
package "AI Data, Trust & Moderation" {
  enum AiModelStatus <<enumeration>> {
    TRAINING
    READY
    DEPRECATED
  }

  enum AiTrainingStatus <<enumeration>> {
    PENDING
    RUNNING
    COMPLETED
    FAILED
  }

  enum CensorshipResult <<enumeration>> {
    SAFE
    FLAGGED
    BLOCKED
  }

  enum SentimentType <<enumeration>> {
    POSITIVE
    NEUTRAL
    NEGATIVE
  }

  enum TrustLevel <<enumeration>> {
    HIGH
    MEDIUM
    LOW
    BANNED
  }

  enum ReportStatus <<enumeration>> {
    PENDING
    REVIEWED
    RESOLVED
    DISMISSED
  }

  enum AppealStatus <<enumeration>> {
    PENDING
    APPROVED
    REJECTED
  }

  class AiDataset {
    -dataset_id : string
    -name : string
    -description : string
    -type : string
    -record_count : bigint
    -created_at : timestamp
    -updated_at : timestamp
    -trainingRuns : AiTrainingRun[]
  }

  class AiModelVersion {
    -model_version_id : string
    -model_name : string
    -version : string
    -description : string
    -status : AiModelStatus
    -created_at : timestamp
    -updated_at : timestamp
    -trainingRuns : AiTrainingRun[]
  }

  class AiTrainingRun {
    -run_id : string
    -model_version_id : string
    -dataset_id : string
    -status : AiTrainingStatus
    -started_at : timestamp
    -ended_at : timestamp
    -metrics : jsonb
    -created_at : timestamp
    -updated_at : timestamp
    -modelVersion : AiModelVersion
    -dataset : AiDataset
  }

  class AiCensorshipLog {
    -log_id : string
    -content_type : string
    -content_id : string
    -user_id : string
    -result : CensorshipResult
    -confidence : float
    -reason : string
    -created_at : timestamp
    -updated_at : timestamp
  }

  class SentimentAnalysisLog {
    -log_id : string
    -content_type : string
    -content_id : string
    -sentiment : SentimentType
    -score : float
    -created_at : timestamp
    -updated_at : timestamp
  }

  class RecommendationCache {
    -cache_id : string
    -user_id : string
    -type : string
    -recommendations : jsonb
    -expires_at : timestamp
    -created_at : timestamp
    -updated_at : timestamp
  }

  class RecommendationLog {
    -log_id : string
    -user_id : string
    -recommended_id : string
    -type : string
    -score : float
    -is_clicked : boolean
    -created_at : timestamp
    -updated_at : timestamp
  }

  class UserBehaviorLog {
    -log_id : string
    -user_id : string
    -action : string
    -entity_type : string
    -entity_id : string
    -metadata : jsonb
    -created_at : timestamp
    -updated_at : timestamp
  }

  class SearchLog {
    -log_id : string
    -user_id : string
    -query : string
    -result_count : int
    -created_at : timestamp
    -updated_at : timestamp
  }

  class TrustScore {
    -score_id : string
    -user_id : string
    -score : float
    -level : TrustLevel
    -created_at : timestamp
    -updated_at : timestamp
    -user : User
  }

  class TrustScoreLog {
    -log_id : string
    -user_id : string
    -delta : float
    -reason : string
    -created_at : timestamp
    -updated_at : timestamp
  }

  class ReportCategory {
    -category_id : string
    -name : string
    -description : string
    -created_at : timestamp
    -updated_at : timestamp
    -reports : UserReport[]
  }

  class UserReport {
    -report_id : string
    -reporter_id : string
    -reported_id : string
    -content_type : string
    -content_id : string
    -category_id : string
    -description : string
    -status : ReportStatus
    -created_at : timestamp
    -updated_at : timestamp
    -category : ReportCategory
    -appeals : AppealRequest[]
  }

  class AppealRequest {
    -appeal_id : string
    -user_id : string
    -report_id : string
    -reason : string
    -status : AppealStatus
    -reviewed_by : string
    -created_at : timestamp
    -updated_at : timestamp
    -report : UserReport
  }
}

' ============================================================
' LIÊN KẾT LỚP THỰC THỂ <-> ENUMERATION (giống ảnh template)
' ============================================================
Account o-- AccountRole
User o-- Gender
UserProfile o-- PrivacyLevel
UserVerification o-- VerificationType
OauthProvider o-- OauthProviderType
FriendRequest o-- FriendRequestStatus
Post o-- PostVisibility
PostMedia o-- MediaType
PostReaction o-- ReactionType
Story o-- MediaType
DatingMedia o-- MediaType
DatingPreference o-- PreferredGender
SwipeInteraction o-- SwipeDirection
Conversation o-- ConversationType
ConversationMember o-- ConversationMemberRole
Message o-- MessageType
CallLog o-- CallType
CallLog o-- CallStatus
Notification o-- NotificationType
UserDeviceToken o-- DevicePlatform
NotificationDeliveryLog o-- DeliveryChannel
NotificationDeliveryLog o-- DeliveryStatus
Advertisement o-- AdvertisementStatus
AiModelVersion o-- AiModelStatus
AiTrainingRun o-- AiTrainingStatus
AiCensorshipLog o-- CensorshipResult
SentimentAnalysisLog o-- SentimentType
TrustScore o-- TrustLevel
UserReport o-- ReportStatus
AppealRequest o-- AppealStatus

' ============================================================
' QUAN HỆ GIỮA CÁC LỚP THỰC THỂ (1, n, 0..1)
' ============================================================
' Account & Auth
Account "1" *-- "0..1" User
Account "1" *-- "0..1" AdminProfile
Account "1" o-- "n" UserVerification
Account "1" o-- "n" RefreshToken
Account "1" o-- "n" OauthProvider
User "1" *-- "1" UserProfile

' Friend
User "1" o-- "n" FriendRequest
User "1" o-- "n" Friendship
User "1" o-- "n" UserBlock

' Content
User "1" o-- "n" Post
Post "1" *-- "n" PostMedia
Post "1" o-- "n" PostReaction
User "1" o-- "n" PostReaction
Post "1" *-- "n" Comment
User "1" o-- "n" Comment
Comment "0..1" o-- "n" Comment
Comment "1" o-- "n" CommentLike
User "1" o-- "n" CommentLike
Post "1" o-- "n" PostHashtag
Hashtag "1" o-- "n" PostHashtag
User "1" o-- "n" SavedPost
Post "1" o-- "n" SavedPost
User "1" o-- "n" PostShare
Post "1" o-- "n" PostShare
User "1" o-- "n" Story
Story "1" *-- "n" StoryViewer
User "1" o-- "n" StoryViewer

' Dating
User "1" o-- "0..1" DatingProfile
DatingProfile "1" *-- "n" DatingMedia
DatingProfile "1" *-- "1" DatingPreference
User "1" o-- "n" SwipeInteraction
User "1" o-- "n" DatingMatch

' Conversation & Call
User "1" o-- "n" Conversation
DatingMatch "0..1" o-- "0..1" Conversation
Conversation "1" *-- "n" ConversationMember
User "1" o-- "n" ConversationMember
Conversation "1" *-- "n" Message
User "1" o-- "n" Message
Message "1" *-- "n" MessageAttachment
Message "1" o-- "n" MessageReadReceipt
User "1" o-- "n" MessageReadReceipt
Conversation "1" *-- "n" CallLog
User "1" o-- "n" CallLog
CallLog "1" *-- "n" CallParticipant
User "1" o-- "n" CallParticipant

' Notification
User "1" o-- "n" Notification
Notification "1" *-- "n" NotificationDeliveryLog
User "1" o-- "0..1" UserNotificationSetting
User "1" o-- "n" UserDeviceToken

' Advertisement
User "1" o-- "n" Advertisement
Advertisement "1" *-- "1" AdvertisementTargeting
Advertisement "1" *-- "1" AdvertisementStat
Advertisement "1" o-- "n" AdvertisementImpression
User "0..1" o-- "n" AdvertisementImpression

' AI Data, Trust & Moderation
AiModelVersion "1" o-- "n" AiTrainingRun
AiDataset "0..1" o-- "n" AiTrainingRun
User "0..1" o-- "n" AiCensorshipLog
User "1" o-- "n" RecommendationCache
User "1" o-- "n" RecommendationLog
User "1" o-- "n" UserBehaviorLog
User "0..1" o-- "n" SearchLog
User "1" o-- "0..1" TrustScore
User "1" o-- "n" TrustScoreLog
ReportCategory "0..1" o-- "n" UserReport
User "1" o-- "n" UserReport
UserReport "0..1" o-- "n" AppealRequest
User "1" o-- "n" AppealRequest
AdminProfile "0..1" o-- "n" AppealRequest

@enduml
```

---

## 3. Hướng dẫn vẽ lại trên Visual Paradigm theo đúng ảnh `Thiết kế lớp thực thể.png`

1. **Dùng Class Diagram:** Đặt nền lớp màu xanh dương nhạt (`#95C5ED`), ẩn ngăn Operations (`Show Operations = Off`), hiển thị kiểu dữ liệu thuộc tính (`Show Attribute Type = On`).
2. **Tạo các hộp `<<enumeration>>`:** Chọn công cụ `Class` rồi gán stereotype `enumeration` (hoặc chọn `Enumeration` trên thanh công cụ), liệt kê các hằng số viết HOA không có tiền tố `-`, nối về lớp sử dụng bằng mũi tên `Aggregation` (`o--`) có hình thoi trắng đặt tại phía lớp thực thể — giống hệt mẫu `Room o-- RoomType`, `Notification o-- NotificationStatus` trong ảnh template.
3. **Bố trí tối ưu khi in/chụp đưa vào báo cáo Word:**
   - Xuất hình ảnh độ phân giải cao (PNG 300 DPI hoặc SVG) theo khổ ngang (Landscape) để toàn bộ 55 lớp + 28 enum đọc rõ nét.
   - Xếp các `<<enumeration>>` sát ngay cạnh lớp dùng nó để đường nối cực ngắn, không cắt ngang các đường liên kết chính.
# 3. Thiết kế lớp thực thể — Pha Thiết kế (1 biểu đồ chung)

> **Tài liệu phục vụ mục 2.4.3 — Báo cáo Đồ án tốt nghiệp**  
> **Chuyển đổi trực tiếp 1-1 từ 28 lớp thực thể cốt lõi ở mục 2.4.2** sang pha Thiết kế (bổ sung đầy đủ kiểu dữ liệu, thuộc tính tham chiếu đối tượng và **17 `<<enumeration>>`**).  
> **Đối chiếu template:** `Thiết kế lớp thực thể.png` & `Viết về thiết kế lớp thực thể.png` (Visual Paradigm — hộp màu xanh dương nhạt, không khung package, nối `Class o-- Enum` bằng mũi tên tụ hợp giống hệt ảnh mẫu).

---

## 1. Quy tắc chuyển đổi từ Pha Phân tích → Pha Thiết kế (Theo `Viết về thiết kế lớp thực thể.png`)

1. **Bổ sung kiểu dữ liệu cụ thể** cho toàn bộ thuộc tính của 28 lớp theo chuẩn Node.js / Sequelize / PostgreSQL (`string`, `int`, `bigint`, `float`, `boolean`, `date`, `timestamp`, `string[]`, `jsonb`).
2. **Tách toàn bộ kiểu liệt kê sang 17 `<<enumeration>>`** và nối về lớp sở hữu bằng quan hệ tụ hợp (`o--`) giống hệt template `Thiết kế lớp thực thể.png`:
   - `AccountRole`, `Gender`, `PrivacyLevel` (dùng chung cho `UserProfile` & `Post`), `FriendRequestStatus`, `MediaType` (dùng chung cho `PostMedia`, `Story`, `DatingMedia`), `ReactionType`, `PreferredGender`, `SwipeDirection`, `ConversationType`, `MemberRole`, `MessageType`, `CallType`, `CallStatus`, `NotificationType`, `ReportStatus`, `CensorshipResult`, `TrustLevel`.
3. **Bổ sung các thuộc tính tham chiếu đối tượng** (`-account : Account`, `-profile : UserProfile`, `-media : PostMedia[]`, `-comments : Comment[]`, `-members : ConversationMember[]`, `-messages : Message[]`, v.v.) cho các quan hệ hợp thành/tụ hợp.

---

## 2. Code PlantUML — Thiết kế lớp thực thể (1 biểu đồ chung — 28 lớp + 17 Enum)

```plantuml
@startuml ThietKe_LopThucThe
skinparam shadowing false
skinparam linetype ortho
hide circle
hide empty methods

' === Màu sắc Visual Paradigm Community Edition (khớp ảnh template Thiết kế lớp thực thể.png) ===
skinparam class {
  BackgroundColor #95C5ED
  HeaderBackgroundColor #7EB6E6
  BorderColor #1F4E79
  BorderThickness 1.1
  FontColor #000000
  FontStyle bold
  AttributeFontColor #000000
  AttributeFontSize 10
}
skinparam stereotypeFontSize 10
skinparam arrow {
  Color #1F4E79
  FontSize 10
}

' ============================================================
' 17 ENUMERATIONS
' ============================================================
enum AccountRole <<enumeration>> {
  USER
  ADMIN
}

enum Gender <<enumeration>> {
  MALE
  FEMALE
  OTHER
}

enum PrivacyLevel <<enumeration>> {
  PUBLIC
  FRIENDS
  PRIVATE
}

enum FriendRequestStatus <<enumeration>> {
  PENDING
  ACCEPTED
  REJECTED
  CANCELLED
}

enum MediaType <<enumeration>> {
  IMAGE
  VIDEO
}

enum ReactionType <<enumeration>> {
  LIKE
  LOVE
  HAHA
  WOW
  SAD
  ANGRY
}

enum PreferredGender <<enumeration>> {
  MALE
  FEMALE
  OTHER
  ANY
}

enum SwipeDirection <<enumeration>> {
  LEFT
  RIGHT
  SUPER
}

enum ConversationType <<enumeration>> {
  DIRECT
  GROUP
}

enum MemberRole <<enumeration>> {
  ADMIN
  MEMBER
}

enum MessageType <<enumeration>> {
  TEXT
  IMAGE
  VIDEO
  FILE
  AUDIO
  SYSTEM
}

enum CallType <<enumeration>> {
  AUDIO
  VIDEO
}

enum CallStatus <<enumeration>> {
  MISSED
  ANSWERED
  DECLINED
  ENDED
}

enum NotificationType <<enumeration>> {
  FRIEND_REQUEST
  FRIEND_ACCEPT
  POST_LIKE
  POST_COMMENT
  DATING_MATCH
  MESSAGE
  CALL
  SYSTEM
}

enum ReportStatus <<enumeration>> {
  PENDING
  REVIEWED
  RESOLVED
  DISMISSED
}

enum CensorshipResult <<enumeration>> {
  SAFE
  FLAGGED
  BLOCKED
}

enum TrustLevel <<enumeration>> {
  HIGH
  MEDIUM
  LOW
  BANNED
}

' ============================================================
' 28 LỚP THỰC THỂ PHA THIẾT KẾ
' ============================================================

' --- Tài khoản & Hồ sơ ---
class Account {
  -account_id : string
  -username : string
  -email : string
  -password_hash : string
  -role : AccountRole
  -is_email_verified : boolean
  -is_active : boolean
  -created_at : timestamp
  -updated_at : timestamp
  -user : User
  -adminProfile : AdminProfile
  -refreshTokens : RefreshToken[]
}

class User {
  -user_id : string
  -account_id : string
  -full_name : string
  -date_of_birth : date
  -gender : Gender
  -avatar_url : string
  -cover_url : string
  -bio : string
  -location : string
  -website : string
  -created_at : timestamp
  -account : Account
  -profile : UserProfile
  -datingProfile : DatingProfile
  -posts : Post[]
  -stories : Story[]
  -notifications : Notification[]
  -trustScore : TrustScore
}

class UserProfile {
  -profile_id : string
  -user_id : string
  -phone_number : string
  -relationship_status : string
  -education : string
  -work : string
  -interests : string[]
  -privacy_level : PrivacyLevel
  -user : User
}

class AdminProfile {
  -admin_id : string
  -account_id : string
  -department : string
  -permissions : string[]
  -account : Account
}

class RefreshToken {
  -token_id : string
  -account_id : string
  -token_hash : string
  -device_info : string
  -ip_address : string
  -expires_at : timestamp
  -is_revoked : boolean
  -account : Account
}

' --- Bạn bè ---
class FriendRequest {
  -request_id : string
  -sender_id : string
  -receiver_id : string
  -status : FriendRequestStatus
  -message : string
  -created_at : timestamp
  -sender : User
  -receiver : User
}

class Friendship {
  -friendship_id : string
  -user_id_1 : string
  -user_id_2 : string
  -created_at : timestamp
  -user1 : User
  -user2 : User
}

class UserBlock {
  -block_id : string
  -blocker_id : string
  -blocked_id : string
  -created_at : timestamp
  -blocker : User
  -blocked : User
}

' --- Bài viết, Bình luận & Story ---
class Post {
  -post_id : string
  -user_id : string
  -content : string
  -visibility : PrivacyLevel
  -is_deleted : boolean
  -created_at : timestamp
  -updated_at : timestamp
  -author : User
  -media : PostMedia[]
  -reactions : PostReaction[]
  -comments : Comment[]
}

class PostMedia {
  -media_id : string
  -post_id : string
  -url : string
  -type : MediaType
  -order_index : int
  -post : Post
}

class PostReaction {
  -reaction_id : string
  -post_id : string
  -user_id : string
  -type : ReactionType
  -created_at : timestamp
  -post : Post
  -user : User
}

class Comment {
  -comment_id : string
  -post_id : string
  -user_id : string
  -parent_comment_id : string
  -content : string
  -is_deleted : boolean
  -created_at : timestamp
  -post : Post
  -user : User
  -parent : Comment
  -replies : Comment[]
}

class Story {
  -story_id : string
  -user_id : string
  -media_url : string
  -media_type : MediaType
  -caption : string
  -expires_at : timestamp
  -created_at : timestamp
  -user : User
  -viewers : StoryViewer[]
}

class StoryViewer {
  -view_id : string
  -story_id : string
  -viewer_id : string
  -viewed_at : timestamp
  -story : Story
  -viewer : User
}

' --- Nhắn tin & Cuộc gọi ---
class Conversation {
  -conversation_id : string
  -type : ConversationType
  -name : string
  -avatar_url : string
  -created_by : string
  -dating_match_id : string
  -created_at : timestamp
  -creator : User
  -datingMatch : DatingMatch
  -members : ConversationMember[]
  -messages : Message[]
  -callLogs : CallLog[]
}

class ConversationMember {
  -member_id : string
  -conversation_id : string
  -user_id : string
  -role : MemberRole
  -joined_at : timestamp
  -cleared_at : timestamp
  -conversation : Conversation
  -user : User
}

class Message {
  -message_id : string
  -conversation_id : string
  -sender_id : string
  -content : string
  -type : MessageType
  -is_deleted : boolean
  -edit_version : int
  -edited_at : timestamp
  -created_at : timestamp
  -conversation : Conversation
  -sender : User
  -attachments : MessageAttachment[]
}

class MessageAttachment {
  -attachment_id : string
  -message_id : string
  -url : string
  -file_name : string
  -file_size : bigint
  -mime_type : string
  -message : Message
}

class CallLog {
  -call_id : string
  -conversation_id : string
  -caller_id : string
  -type : CallType
  -status : CallStatus
  -duration_seconds : int
  -started_at : timestamp
  -ended_at : timestamp
  -conversation : Conversation
  -caller : User
}

' --- Thông báo ---
class Notification {
  -notification_id : string
  -recipient_id : string
  -sender_id : string
  -type : NotificationType
  -title : string
  -body : string
  -data : jsonb
  -is_read : boolean
  -created_at : timestamp
  -recipient : User
  -sender : User
}

' --- Hẹn hò ---
class DatingProfile {
  -dating_profile_id : string
  -user_id : string
  -bio : string
  -is_active : boolean
  -region_code : string
  -user : User
  -media : DatingMedia[]
  -preference : DatingPreference
}

class DatingMedia {
  -media_id : string
  -dating_profile_id : string
  -url : string
  -type : MediaType
  -is_primary : boolean
  -datingProfile : DatingProfile
}

class DatingPreference {
  -pref_id : string
  -dating_profile_id : string
  -min_age : int
  -max_age : int
  -preferred_gender : PreferredGender
  -max_distance_km : int
  -distance_filter_enabled : boolean
  -datingProfile : DatingProfile
}

class SwipeInteraction {
  -swipe_id : string
  -swiper_id : string
  -swiped_id : string
  -direction : SwipeDirection
  -created_at : timestamp
  -swiper : User
  -swiped : User
}

class DatingMatch {
  -match_id : string
  -user_id_1 : string
  -user_id_2 : string
  -is_active : boolean
  -matched_at : timestamp
  -user1 : User
  -user2 : User
  -conversation : Conversation
}

' --- Quản trị & AI ---
class UserReport {
  -report_id : string
  -reporter_id : string
  -reported_id : string
  -content_type : string
  -content_id : string
  -description : string
  -status : ReportStatus
  -created_at : timestamp
  -reporter : User
  -reported : User
}

class AiCensorshipLog {
  -log_id : string
  -content_type : string
  -content_id : string
  -user_id : string
  -result : CensorshipResult
  -confidence : float
  -reason : string
  -created_at : timestamp
}

class TrustScore {
  -score_id : string
  -user_id : string
  -score : float
  -level : TrustLevel
  -updated_at : timestamp
  -user : User
}

' ============================================================
' QUAN HỆ LỚP <-> ENUMERATION (giống ảnh mẫu Thiết kế lớp thực thể.png)
' ============================================================
Account o-- AccountRole
User o-- Gender
UserProfile o-- PrivacyLevel
Post o-- PrivacyLevel
FriendRequest o-- FriendRequestStatus
PostMedia o-- MediaType
Story o-- MediaType
DatingMedia o-- MediaType
PostReaction o-- ReactionType
DatingPreference o-- PreferredGender
SwipeInteraction o-- SwipeDirection
Conversation o-- ConversationType
ConversationMember o-- MemberRole
Message o-- MessageType
CallLog o-- CallType
CallLog o-- CallStatus
Notification o-- NotificationType
UserReport o-- ReportStatus
AiCensorshipLog o-- CensorshipResult
TrustScore o-- TrustLevel

' ============================================================
' QUAN HỆ GIỮA 28 LỚP THỰC THỂ (1, n, 0..1)
' ============================================================
Account "1" *-- "0..1" User
Account "1" *-- "0..1" AdminProfile
Account "1" o-- "n" RefreshToken
User "1" *-- "1" UserProfile

User "1" o-- "n" FriendRequest
User "1" o-- "n" Friendship
User "1" o-- "n" UserBlock

User "1" o-- "n" Post
Post "1" *-- "n" PostMedia
Post "1" o-- "n" PostReaction
User "1" o-- "n" PostReaction
Post "1" *-- "n" Comment
User "1" o-- "n" Comment
Comment "0..1" o-- "n" Comment
User "1" o-- "n" Story
Story "1" *-- "n" StoryViewer
User "1" o-- "n" StoryViewer

User "1" o-- "n" Conversation
DatingMatch "0..1" o-- "0..1" Conversation
Conversation "1" *-- "n" ConversationMember
User "1" o-- "n" ConversationMember
Conversation "1" *-- "n" Message
User "1" o-- "n" Message
Message "1" *-- "n" MessageAttachment
Conversation "1" *-- "n" CallLog
User "1" o-- "n" CallLog

User "1" o-- "n" Notification

User "1" o-- "0..1" DatingProfile
DatingProfile "1" *-- "n" DatingMedia
DatingProfile "1" *-- "1" DatingPreference
User "1" o-- "n" SwipeInteraction
User "1" o-- "n" DatingMatch

User "1" o-- "0..1" TrustScore
User "1" o-- "n" UserReport
User "0..1" o-- "n" AiCensorshipLog
AdminProfile "1" o-- "n" UserReport
AdminProfile "1" o-- "n" AiCensorshipLog

@enduml
```

