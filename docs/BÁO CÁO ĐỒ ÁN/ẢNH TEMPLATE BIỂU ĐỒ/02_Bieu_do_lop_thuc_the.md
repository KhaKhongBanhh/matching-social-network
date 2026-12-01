# 2. Biểu đồ lớp thực thể — Pha Phân tích (1 biểu đồ chung)

> **Tài liệu phục vụ mục 2.4.2 — Báo cáo Đồ án tốt nghiệp**  
> **Đề tài:** Xây dựng hệ thống gợi ý tương thích người dùng dựa trên học máy cho ứng dụng mạng xã hội (Matching Social Network)  
> **Đối chiếu template:** `Biểu đồ lớp thực thể.png` & `Viết về biểu đồ lớp thực thể.png` (Visual Paradigm)

---

## 1. Phân tích trích lớp thực thể (Theo mẫu `Viết về biểu đồ lớp thực thể.png`)

### 1.1. Trích danh từ từ mô tả bài toán
- **Danh từ liên quan đến con người & tài khoản:** Tài khoản (`Account`), Người dùng (`User`), Hồ sơ cá nhân (`UserProfile`), Quản trị viên (`AdminProfile`), Mã xác thực (`UserVerification`), Phiên đăng nhập (`RefreshToken`), Liên kết OAuth (`OauthProvider`).
- **Danh từ liên quan đến mạng lưới bạn bè:** Lời mời kết bạn (`FriendRequest`), Quan hệ bạn bè (`Friendship`), Chặn người dùng (`UserBlock`).
- **Danh từ liên quan đến nội dung mạng xã hội:** Bài viết (`Post`), Media bài viết (`PostMedia`), Cảm xúc bài viết (`PostReaction`), Bình luận (`Comment`), Thích bình luận (`CommentLike`), Thẻ từ khóa (`Hashtag`), Liên kết bài viết – hashtag (`PostHashtag`), Bài viết đã lưu (`SavedPost`), Chia sẻ bài viết (`PostShare`), Câu chuyện 24h (`Story`), Lượt xem câu chuyện (`StoryViewer`).
- **Danh từ liên quan đến hẹn hò:** Hồ sơ hẹn hò (`DatingProfile`), Ảnh/video hẹn hò (`DatingMedia`), Bộ lọc tiêu chí hẹn hò (`DatingPreference`), Tương tác vuốt (`SwipeInteraction`), Tương hợp ghép đôi (`DatingMatch`).
- **Danh từ liên quan đến nhắn tin & cuộc gọi:** Cuộc hội thoại (`Conversation`), Thành viên hội thoại (`ConversationMember`), Tin nhắn (`Message`), Tệp đính kèm (`MessageAttachment`), Trạng thái đã đọc (`MessageReadReceipt`), Nhật ký cuộc gọi (`CallLog`), Người tham gia cuộc gọi (`CallParticipant`).
- **Danh từ liên quan đến thông báo:** Thông báo (`Notification`), Cài đặt thông báo (`UserNotificationSetting`), Token thiết bị (`UserDeviceToken`), Nhật ký gửi thông báo (`NotificationDeliveryLog`).
- **Danh từ liên quan đến quảng cáo (phân hệ mở rộng):** Quảng cáo (`Advertisement`), Đối tượng mục tiêu (`AdvertisementTargeting`), Thống kê quảng cáo (`AdvertisementStat`), Lượt hiển thị quảng cáo (`AdvertisementImpression`).
- **Danh từ liên quan đến AI, độ tin cậy & kiểm duyệt:** Bộ dữ liệu AI (`AiDataset`), Phiên bản mô hình AI (`AiModelVersion`), Lượt huấn luyện AI (`AiTrainingRun`), Nhật ký kiểm duyệt AI (`AiCensorshipLog`), Nhật ký phân tích cảm xúc (`SentimentAnalysisLog`), Bộ nhớ đệm gợi ý (`RecommendationCache`), Nhật ký gợi ý (`RecommendationLog`), Nhật ký hành vi người dùng (`UserBehaviorLog`), Lịch sử tìm kiếm (`SearchLog`), Điểm tin cậy (`TrustScore`), Lịch sử biến động điểm tin cậy (`TrustScoreLog`), Danh mục báo cáo (`ReportCategory`), Báo cáo vi phạm (`UserReport`), Yêu cầu khiếu nại (`AppealRequest`).
- **Danh từ trừu tượng bị loại trừ:** hệ thống, ứng dụng, nền tảng, chức năng, thông tin, dịch vụ, trải nghiệm.

### 1.2. Xác định quan hệ số lượng và quan hệ đối tượng chính
- **Tài khoản & Xác thực:**
  - Một `Account` sở hữu tối đa một `User` (1 – 0..1, hợp thành) và tối đa một `AdminProfile` (1 – 0..1, hợp thành).
  - Một `User` sở hữu một `UserProfile` (1 – 1, hợp thành).
  - Một `Account` có nhiều `UserVerification`, `RefreshToken`, `OauthProvider` (1 – *, hợp thành).
- **Mạng lưới bạn bè:**
  - Một `User` có thể gửi hoặc nhận nhiều `FriendRequest` (1 – *), tham gia nhiều `Friendship` (1 – *), và thực hiện hoặc bị đưa vào nhiều `UserBlock` (1 – *).
- **Nội dung mạng xã hội:**
  - Một `User` đăng nhiều `Post` (1 – *) và nhiều `Story` (1 – *).
  - Một `Post` gồm nhiều `PostMedia`, `PostReaction`, `Comment`, `SavedPost`, `PostShare` (1 – *, hợp thành/liên kết).
  - Một `Comment` có thể trả lời một `Comment` cha (quan hệ đệ quy 0..1 – *) và có nhiều `CommentLike` (1 – *).
  - Quan hệ `Post` – `Hashtag` là nhiều – nhiều (`*` – `*`) → đề xuất lớp trung gian `PostHashtag` (1 – * từ cả hai phía).
  - Một `Story` có nhiều `StoryViewer` (1 – *, hợp thành).
- **Hẹn hò:**
  - Một `User` có tối đa một `DatingProfile` (1 – 0..1).
  - Một `DatingProfile` gồm nhiều `DatingMedia` (1 – *, hợp thành) và một `DatingPreference` (1 – 1, hợp thành).
  - Một `User` thực hiện/nhận nhiều `SwipeInteraction` (1 – *) và có thể tạo nhiều `DatingMatch` (1 – *).
- **Hội thoại & Cuộc gọi:**
  - Một `Conversation` gồm nhiều `ConversationMember`, `Message`, `CallLog` (1 – *, hợp thành) và có thể gắn với tối đa một `DatingMatch` (0..1 – 0..1).
  - Một `Message` gồm nhiều `MessageAttachment` và `MessageReadReceipt` (1 – *, hợp thành).
  - Một `CallLog` gồm nhiều `CallParticipant` (1 – *, hợp thành).
- **Thông báo, Quảng cáo & AI/Kiểm duyệt:**
  - Một `Notification` có nhiều `NotificationDeliveryLog` (1 – *, hợp thành). Một `User` có một `UserNotificationSetting` (1 – 0..1) và nhiều `UserDeviceToken` (1 – *).
  - Một `Advertisement` gồm một `AdvertisementTargeting` (1 – 1), một `AdvertisementStat` (1 – 1) và nhiều `AdvertisementImpression` (1 – *).
  - Một `AiModelVersion` và một `AiDataset` có nhiều `AiTrainingRun` (1 – *).
  - Một `User` có một `TrustScore` (1 – 0..1), nhiều `TrustScoreLog`, `UserBehaviorLog`, `SearchLog`, `RecommendationCache`, `RecommendationLog`, `AiCensorshipLog`.
  - Một `ReportCategory` phân loại nhiều `UserReport` (1 – *); một `UserReport` có thể phát sinh nhiều `AppealRequest` (1 – *).

---

## 2. Quy ước pha Phân tích (Giống ảnh template `Biểu đồ lớp thực thể.png`)

- Mỗi lớp thực thể chỉ hiển thị **Tên lớp** và **Danh sách thuộc tính nghiệp vụ** với tiền tố `-` (**chưa ghi kiểu dữ liệu lập trình**, **chưa ghi phương thức**, **chưa tách `<<enumeration>>`**).
- Sử dụng đầy đủ 55 lớp thực thể tương ứng với 9 phân hệ (schemas) trong hệ thống thực tế, nhóm trong 1 biểu đồ chung duy nhất.

---

## 3. Code PlantUML — Biểu đồ lớp thực thể (1 biểu đồ chung)

```plantuml
@startuml BieuDo_LopThucThe_PhanTich
skinparam shadowing false
skinparam linetype ortho
skinparam packageStyle frame
hide circle
hide empty methods

' === Màu sắc mô phỏng Visual Paradigm (giống ảnh template) ===
skinparam class {
  BackgroundColor #9BC2E6
  BorderColor #1F4E79
  BorderThickness 1.2
  HeaderBackgroundColor #84B4E0
  FontColor #000000
  FontStyle bold
  AttributeFontColor #000000
  AttributeFontSize 11
}
skinparam package {
  BackgroundColor #F5F9FD
  BorderColor #6B9AC4
  FontColor #1F4E79
  FontStyle bold
}
skinparam arrow {
  Color #1F4E79
  FontSize 10
}

' ============================================================
' 1. PHÂN HỆ TÀI KHOẢN & XÁC THỰC (account + auth)
' ============================================================
package "Tài khoản & Xác thực" {
  class Account {
    -account_id
    -username
    -email
    -password_hash
    -role
    -is_email_verified
    -is_active
    -created_at
    -updated_at
  }

  class User {
    -user_id
    -full_name
    -date_of_birth
    -gender
    -avatar_url
    -cover_url
    -bio
    -location
    -website
    -created_at
  }

  class UserProfile {
    -profile_id
    -phone_number
    -relationship_status
    -education
    -work
    -interests
    -privacy_level
  }

  class AdminProfile {
    -admin_id
    -department
    -permissions
  }

  class UserVerification {
    -verification_id
    -type
    -token
    -expires_at
    -is_used
    -attempts
  }

  class RefreshToken {
    -token_id
    -token_hash
    -device_info
    -ip_address
    -expires_at
    -is_revoked
  }

  class OauthProvider {
    -oauth_id
    -provider
    -provider_user_id
    -access_token
  }
}

' ============================================================
' 2. PHÂN HỆ BẠN BÈ (friend)
' ============================================================
package "Mạng lưới Bạn bè" {
  class FriendRequest {
    -request_id
    -sender_id
    -receiver_id
    -status
    -message
    -created_at
  }

  class Friendship {
    -friendship_id
    -user_id_1
    -user_id_2
    -created_at
  }

  class UserBlock {
    -block_id
    -blocker_id
    -blocked_id
    -created_at
  }
}

' ============================================================
' 3. PHÂN HỆ NỘI DUNG MẠNG XÃ HỘI (content)
' ============================================================
package "Nội dung Mạng xã hội" {
  class Post {
    -post_id
    -content
    -visibility
    -is_deleted
    -created_at
    -updated_at
  }

  class PostMedia {
    -media_id
    -url
    -type
    -order_index
  }

  class PostReaction {
    -reaction_id
    -type
    -created_at
  }

  class Comment {
    -comment_id
    -parent_comment_id
    -content
    -is_deleted
    -created_at
  }

  class CommentLike {
    -like_id
    -created_at
  }

  class Hashtag {
    -hashtag_id
    -name
    -post_count
  }

  class PostHashtag {
    -post_id
    -hashtag_id
  }

  class SavedPost {
    -save_id
    -created_at
  }

  class PostShare {
    -share_id
    -message
    -created_at
  }

  class Story {
    -story_id
    -media_url
    -media_type
    -caption
    -expires_at
    -created_at
  }

  class StoryViewer {
    -view_id
    -viewed_at
  }
}

' ============================================================
' 4. PHÂN HỆ HẸN HÒ (dating)
' ============================================================
package "Hẹn hò & Ghép đôi" {
  class DatingProfile {
    -dating_profile_id
    -bio
    -is_active
    -region_code
  }

  class DatingMedia {
    -media_id
    -url
    -type
    -is_primary
  }

  class DatingPreference {
    -pref_id
    -min_age
    -max_age
    -preferred_gender
    -max_distance_km
    -distance_filter_enabled
  }

  class SwipeInteraction {
    -swipe_id
    -swiper_id
    -swiped_id
    -direction
    -created_at
  }

  class DatingMatch {
    -match_id
    -user_id_1
    -user_id_2
    -is_active
    -matched_at
  }
}

' ============================================================
' 5. PHÂN HỆ HỘI THOẠI, TIN NHẮN & CUỘC GỌI (conversation)
' ============================================================
package "Hội thoại, Tin nhắn & Cuộc gọi" {
  class Conversation {
    -conversation_id
    -type
    -name
    -avatar_url
    -dating_match_id
    -created_at
  }

  class ConversationMember {
    -member_id
    -role
    -joined_at
    -cleared_at
  }

  class Message {
    -message_id
    -content
    -type
    -is_deleted
    -edit_version
    -edited_at
    -created_at
  }

  class MessageAttachment {
    -attachment_id
    -url
    -file_name
    -file_size
    -mime_type
  }

  class MessageReadReceipt {
    -receipt_id
    -read_at
  }

  class CallLog {
    -call_id
    -type
    -status
    -duration_seconds
    -started_at
    -ended_at
  }

  class CallParticipant {
    -participant_id
    -joined_at
    -left_at
  }
}

' ============================================================
' 6. PHÂN HỆ THÔNG BÁO (notification)
' ============================================================
package "Thông báo" {
  class Notification {
    -notification_id
    -type
    -title
    -body
    -data
    -is_read
    -created_at
  }

  class UserNotificationSetting {
    -setting_id
    -push_enabled
    -email_enabled
    -friend_requests
    -messages
    -post_likes
    -post_comments
    -dating_matches
  }

  class UserDeviceToken {
    -token_id
    -device_token
    -platform
    -is_active
  }

  class NotificationDeliveryLog {
    -log_id
    -channel
    -status
    -sent_at
    -error_message
  }
}

' ============================================================
' 7. PHÂN HỆ QUẢNG CÁO (advertisement)
' ============================================================
package "Quảng cáo" {
  class Advertisement {
    -ad_id
    -title
    -description
    -media_url
    -landing_url
    -status
    -budget
    -start_date
    -end_date
  }

  class AdvertisementTargeting {
    -targeting_id
    -min_age
    -max_age
    -genders
    -locations
    -interests
  }

  class AdvertisementStat {
    -stat_id
    -impressions
    -clicks
    -spend
  }

  class AdvertisementImpression {
    -impression_id
    -is_clicked
    -shown_at
  }
}

' ============================================================
' 8. PHÂN HỆ AI, ĐỘ TIN CẬY & KIỂM DUYỆT (ai_data)
' ============================================================
package "AI, Gợi ý, Độ tin cậy & Kiểm duyệt" {
  class AiDataset {
    -dataset_id
    -name
    -description
    -type
    -record_count
  }

  class AiModelVersion {
    -model_version_id
    -model_name
    -version
    -description
    -status
  }

  class AiTrainingRun {
    -run_id
    -status
    -started_at
    -ended_at
    -metrics
  }

  class AiCensorshipLog {
    -log_id
    -content_type
    -content_id
    -result
    -confidence
    -reason
  }

  class SentimentAnalysisLog {
    -log_id
    -content_type
    -content_id
    -sentiment
    -score
  }

  class RecommendationCache {
    -cache_id
    -type
    -recommendations
    -expires_at
  }

  class RecommendationLog {
    -log_id
    -recommended_id
    -type
    -score
    -is_clicked
  }

  class UserBehaviorLog {
    -log_id
    -action
    -entity_type
    -entity_id
    -metadata
  }

  class SearchLog {
    -log_id
    -query
    -result_count
  }

  class TrustScore {
    -score_id
    -score
    -level
  }

  class TrustScoreLog {
    -log_id
    -delta
    -reason
  }

  class ReportCategory {
    -category_id
    -name
    -description
  }

  class UserReport {
    -report_id
    -content_type
    -content_id
    -description
    -status
  }

  class AppealRequest {
    -appeal_id
    -reason
    -status
    -reviewed_by
  }
}

' ============================================================
' QUAN HỆ GIỮA CÁC LỚP THỰC THỂ
' ============================================================

' --- Account & Auth ---
Account "1" *-- "0..1" User
Account "1" *-- "0..1" AdminProfile
Account "1" *-- "*" UserVerification
Account "1" *-- "*" RefreshToken
Account "1" *-- "*" OauthProvider
User "1" *-- "1" UserProfile

' --- Friend ---
User "1" -- "*" FriendRequest : gửi / nhận
User "1" -- "*" Friendship : tham gia
User "1" -- "*" UserBlock : chặn / bị chặn

' --- Content ---
User "1" -- "*" Post : đăng
Post "1" *-- "*" PostMedia
Post "1" *-- "*" PostReaction
User "1" -- "*" PostReaction
Post "1" *-- "*" Comment
User "1" -- "*" Comment
Comment "0..1" o-- "*" Comment : trả lời
Comment "1" *-- "*" CommentLike
User "1" -- "*" CommentLike
Post "1" -- "*" PostHashtag
Hashtag "1" -- "*" PostHashtag
User "1" -- "*" SavedPost
Post "1" -- "*" SavedPost
User "1" -- "*" PostShare
Post "1" -- "*" PostShare
User "1" -- "*" Story : đăng
Story "1" *-- "*" StoryViewer
User "1" -- "*" StoryViewer : xem

' --- Dating ---
User "1" -- "0..1" DatingProfile
DatingProfile "1" *-- "*" DatingMedia
DatingProfile "1" *-- "1" DatingPreference
User "1" -- "*" SwipeInteraction : vuốt / được vuốt
User "1" -- "*" DatingMatch : ghép đôi

' --- Conversation & Call ---
User "1" -- "*" Conversation : tạo
DatingMatch "0..1" -- "0..1" Conversation : mở chat hẹn hò
Conversation "1" *-- "*" ConversationMember
User "1" -- "*" ConversationMember
Conversation "1" *-- "*" Message
User "1" -- "*" Message : gửi
Message "1" *-- "*" MessageAttachment
Message "1" *-- "*" MessageReadReceipt
User "1" -- "*" MessageReadReceipt
Conversation "1" *-- "*" CallLog
User "1" -- "*" CallLog : gọi
CallLog "1" *-- "*" CallParticipant
User "1" -- "*" CallParticipant

' --- Notification ---
User "1" -- "*" Notification : nhận / gửi
Notification "1" *-- "*" NotificationDeliveryLog
User "1" -- "0..1" UserNotificationSetting
User "1" -- "*" UserDeviceToken

' --- Advertisement ---
User "1" -- "*" Advertisement : tạo
Advertisement "1" *-- "1" AdvertisementTargeting
Advertisement "1" *-- "1" AdvertisementStat
Advertisement "1" *-- "*" AdvertisementImpression
User "0..1" -- "*" AdvertisementImpression

' --- AI Data, Trust & Moderation ---
AiModelVersion "1" -- "*" AiTrainingRun
AiDataset "0..1" -- "*" AiTrainingRun
User "0..1" -- "*" AiCensorshipLog
User "1" -- "*" RecommendationCache
User "1" -- "*" RecommendationLog
User "1" -- "*" UserBehaviorLog
User "0..1" -- "*" SearchLog
User "1" -- "0..1" TrustScore
User "1" -- "*" TrustScoreLog
ReportCategory "0..1" -- "*" UserReport
User "1" -- "*" UserReport : báo cáo / bị báo cáo
UserReport "0..1" -- "*" AppealRequest
User "1" -- "*" AppealRequest : khiếu nại
AdminProfile "0..1" -- "*" AppealRequest : duyệt

@enduml
```

---

## 4. Hướng dẫn vẽ lại trên Visual Paradigm

1. **Tạo sơ đồ:** `Diagram -> New -> Class Diagram`.
2. **Ẩn phần phương thức (Operations) và ẩn kiểu dữ liệu** để giống ảnh `Biểu đồ lớp thực thể.png`:
   - Chuột phải nền sơ đồ → `Presentation Options -> Show Operations` → bỏ tick.
   - Tô màu xanh dương nhạt (`#9BC2E6`) cho toàn bộ lớp thực thể.
3. **Mẹo bố cục 55 lớp trên 1 trang lớn không rối dây:**
   - Đặt lớp trung tâm **`User`** (và `Account`) ở **chính giữa** sơ đồ.
   - Bố trí các cụm xoay quanh `User` theo chiều kim đồng hồ:
     - **Phía trên – trái:** `Account`, `UserProfile`, `AdminProfile`, `RefreshToken`, `UserVerification`, `OauthProvider`.
     - **Bên trái:** Cụm `Friend` (`FriendRequest`, `Friendship`, `UserBlock`) và Cụm `Dating` (`DatingProfile`, `DatingMedia`, `DatingPreference`, `SwipeInteraction`, `DatingMatch`).
     - **Phía trên – phải:** Cụm `Content` (`Post`, `PostMedia`, `PostReaction`, `Comment`, `CommentLike`, `Hashtag`, `PostHashtag`, `SavedPost`, `PostShare`, `Story`, `StoryViewer`).
     - **Bên phải:** Cụm `Conversation & Call` (`Conversation`, `ConversationMember`, `Message`, `MessageAttachment`, `MessageReadReceipt`, `CallLog`, `CallParticipant`).
     - **Phía dưới:** Cụm `Notification`, Cụm `AI & Moderation` và Cụm `Advertisement`.
4. **Dùng Orthogonal Routing (`Right-Angle Connector`)** trên Visual Paradigm để tất cả đường nối vuông góc sạch sẽ giống template.
# 2. Biểu đồ lớp thực thể — Pha Phân tích (1 biểu đồ chung)

> **Tài liệu phục vụ mục 2.4.2 — Báo cáo Đồ án tốt nghiệp**  
> **Trích xuất trực tiếp từ 12 Use Case đã chốt** (gọn gọn **28 lớp thực thể cốt lõi**, loại bỏ hoàn toàn các bảng phụ không thuộc 12 Use Case như quảng cáo, huấn luyện AI, OAuth, hashtag, tìm kiếm…).  
> **Đối chiếu template:** `Biểu đồ lớp thực thể.png` & `Viết về biểu đồ lớp thực thể.png` (Visual Paradigm — hộp lớp màu xanh dương nhạt, không khung package, chỉ hiển thị tên lớp và thuộc tính `-attr`, chưa ghi kiểu dữ liệu, chưa ghi phương thức, chưa tách `<<enumeration>>`).

---

## 1. Phân tích trích lớp thực thể theo 12 Use Case (Theo mẫu `Viết về biểu đồ lớp thực thể.png`)

### 1.1. Ánh xạ từng Use Case → Lớp thực thể cốt lõi
- **UC01 (Đăng kí tài khoản), UC02 (Đăng nhập hệ thống), UC07 (Chỉnh sửa thông tin cá nhân), UC11 (Đăng nhập quản trị viên):**  
  `Account`, `User`, `UserProfile`, `AdminProfile`, `RefreshToken` *(5 lớp)*.
- **UC03 (Xem thông báo):**  
  `Notification` *(1 lớp)*.
- **UC04 (Quản lý bạn bè):**  
  `FriendRequest`, `Friendship`, `UserBlock` *(3 lớp)*.
- **UC05 (Tương tác với bài viết) & UC06 (Quản lý bình luận):**  
  `Post`, `PostMedia`, `PostReaction`, `Comment` *(4 lớp)*.
- **UC08 (Tương tác với câu chuyện - story):**  
  `Story`, `StoryViewer` *(2 lớp)*.
- **UC09 (Nhắn tin, gọi điện):**  
  `Conversation`, `ConversationMember`, `Message`, `MessageAttachment`, `CallLog` *(5 lớp)*.
- **UC10 (Chức năng hẹn hò):**  
  `DatingProfile`, `DatingMedia`, `DatingPreference`, `SwipeInteraction`, `DatingMatch` *(5 lớp)*.
- **UC12 (Quản lý cho quản trị viên):**  
  `UserReport`, `AiCensorshipLog`, `TrustScore` *(3 lớp)*.
- **Tổng cộng:** **28 lớp thực thể cốt lõi**. Các danh từ trừu tượng (*hệ thống, ứng dụng, chức năng, thông tin*) bị loại bỏ.

### 1.2. Xác định quan hệ số lượng và quan hệ đối tượng chính
- **Tài khoản & Hồ sơ:**
  - `Account` (1) – `User` (0..1) và `Account` (1) – `AdminProfile` (0..1): quan hệ hợp thành.
  - `Account` (1) – `RefreshToken` (*): một tài khoản có nhiều phiên đăng nhập.
  - `User` (1) – `UserProfile` (1): quan hệ hợp thành lưu hồ sơ mở rộng & quyền riêng tư.
- **Bạn bè:**
  - `User` (1) – `FriendRequest` (*), `User` (1) – `Friendship` (*), `User` (1) – `UserBlock` (*).
- **Bài viết, Bình luận & Story:**
  - `User` (1) – `Post` (*); `Post` (1) – `PostMedia` (*), `Post` (1) – `PostReaction` (*), `Post` (1) – `Comment` (*) (hợp thành).
  - `Comment` (0..1) – `Comment` (*): bình luận trả lời bình luận cha.
  - `User` (1) – `Story` (*); `Story` (1) – `StoryViewer` (*) (hợp thành).
- **Nhắn tin & Cuộc gọi:**
  - `Conversation` (1) – `ConversationMember` (*), `Conversation` (1) – `Message` (*), `Conversation` (1) – `CallLog` (*) (hợp thành).
  - `Message` (1) – `MessageAttachment` (*) (hợp thành).
  - `DatingMatch` (0..1) – `Conversation` (0..1): mở phòng chat riêng khi ghép đôi.
- **Hẹn hò:**
  - `User` (1) – `DatingProfile` (0..1); `DatingProfile` (1) – `DatingMedia` (*) và `DatingProfile` (1) – `DatingPreference` (1) (hợp thành).
  - `User` (1) – `SwipeInteraction` (*), `User` (1) – `DatingMatch` (*).
- **Thông báo & Quản trị / AI:**
  - `User` (1) – `Notification` (*), `User` (1) – `TrustScore` (0..1), `User` (1) – `UserReport` (*), `User` (0..1) – `AiCensorshipLog` (*).
  - `AdminProfile` (1) – `UserReport` (*) và `AdminProfile` (1) – `AiCensorshipLog` (*): quản trị viên kiểm duyệt báo cáo và log AI.

---

## 2. Code PlantUML — Biểu đồ lớp thực thể (1 biểu đồ chung — 28 lớp)

```plantuml
@startuml BieuDo_LopThucThe_PhanTich
skinparam shadowing false
skinparam linetype ortho
hide circle
hide empty methods

' === Màu sắc Visual Paradigm (khớp ảnh template Biểu đồ lớp thực thể.png) ===
skinparam class {
  BackgroundColor #8FC7F0
  HeaderBackgroundColor #7ABAE8
  BorderColor #1F4E79
  BorderThickness 1.2
  FontColor #000000
  FontStyle bold
  AttributeFontColor #000000
  AttributeFontSize 11
}
skinparam arrow {
  Color #1F4E79
  FontSize 10
}

' === 1. Tài khoản, Hồ sơ & Phiên đăng nhập (UC01, UC02, UC07, UC11) ===
class Account {
  -account_id
  -username
  -email
  -password_hash
  -role
  -is_email_verified
  -is_active
  -created_at
}

class User {
  -user_id
  -full_name
  -date_of_birth
  -gender
  -avatar_url
  -cover_url
  -bio
  -location
  -website
}

class UserProfile {
  -profile_id
  -phone_number
  -relationship_status
  -education
  -work
  -interests
  -privacy_level
}

class AdminProfile {
  -admin_id
  -department
  -permissions
}

class RefreshToken {
  -token_id
  -token_hash
  -device_info
  -ip_address
  -expires_at
  -is_revoked
}

' === 2. Quản lý bạn bè (UC04) ===
class FriendRequest {
  -request_id
  -sender_id
  -receiver_id
  -status
  -message
  -created_at
}

class Friendship {
  -friendship_id
  -user_id_1
  -user_id_2
  -created_at
}

class UserBlock {
  -block_id
  -blocker_id
  -blocked_id
  -created_at
}

' === 3. Tương tác với bài viết & Quản lý bình luận (UC05, UC06) ===
class Post {
  -post_id
  -content
  -visibility
  -is_deleted
  -created_at
}

class PostMedia {
  -media_id
  -url
  -type
  -order_index
}

class PostReaction {
  -reaction_id
  -type
  -created_at
}

class Comment {
  -comment_id
  -parent_comment_id
  -content
  -is_deleted
  -created_at
}

' === 4. Tương tác với câu chuyện - Story (UC08) ===
class Story {
  -story_id
  -media_url
  -media_type
  -caption
  -expires_at
  -created_at
}

class StoryViewer {
  -view_id
  -viewed_at
}

' === 5. Nhắn tin, gọi điện (UC09) ===
class Conversation {
  -conversation_id
  -type
  -name
  -avatar_url
  -dating_match_id
  -created_at
}

class ConversationMember {
  -member_id
  -role
  -joined_at
  -cleared_at
}

class Message {
  -message_id
  -content
  -type
  -is_deleted
  -edited_at
  -created_at
}

class MessageAttachment {
  -attachment_id
  -url
  -file_name
  -file_size
  -mime_type
}

class CallLog {
  -call_id
  -type
  -status
  -duration_seconds
  -started_at
  -ended_at
}

' === 6. Xem thông báo (UC03) ===
class Notification {
  -notification_id
  -type
  -title
  -body
  -data
  -is_read
  -created_at
}

' === 7. Chức năng hẹn hò (UC10) ===
class DatingProfile {
  -dating_profile_id
  -bio
  -is_active
  -region_code
}

class DatingMedia {
  -media_id
  -url
  -type
  -is_primary
}

class DatingPreference {
  -pref_id
  -min_age
  -max_age
  -preferred_gender
  -max_distance_km
  -distance_filter_enabled
}

class SwipeInteraction {
  -swipe_id
  -swiper_id
  -swiped_id
  -direction
  -created_at
}

class DatingMatch {
  -match_id
  -user_id_1
  -user_id_2
  -is_active
  -matched_at
}

' === 8. Quản lý cho quản trị viên & AI (UC12) ===
class UserReport {
  -report_id
  -content_type
  -content_id
  -description
  -status
  -created_at
}

class AiCensorshipLog {
  -log_id
  -content_type
  -content_id
  -result
  -confidence
  -reason
}

class TrustScore {
  -score_id
  -score
  -level
  -updated_at
}

' === QUAN HỆ GIỮA CÁC LỚP THỰC THỂ ===
' Tài khoản & Hồ sơ
Account "1" *-- "0..1" User
Account "1" *-- "0..1" AdminProfile
Account "1" *-- "*" RefreshToken
User "1" *-- "1" UserProfile

' Bạn bè
User "1" -- "*" FriendRequest
User "1" -- "*" Friendship
User "1" -- "*" UserBlock

' Bài viết, Bình luận & Story
User "1" -- "*" Post
Post "1" *-- "*" PostMedia
Post "1" *-- "*" PostReaction
User "1" -- "*" PostReaction
Post "1" *-- "*" Comment
User "1" -- "*" Comment
Comment "0..1" o-- "*" Comment
User "1" -- "*" Story
Story "1" *-- "*" StoryViewer
User "1" -- "*" StoryViewer

' Nhắn tin & Cuộc gọi
User "1" -- "*" Conversation
DatingMatch "0..1" -- "0..1" Conversation
Conversation "1" *-- "*" ConversationMember
User "1" -- "*" ConversationMember
Conversation "1" *-- "*" Message
User "1" -- "*" Message
Message "1" *-- "*" MessageAttachment
Conversation "1" *-- "*" CallLog
User "1" -- "*" CallLog

' Thông báo
User "1" -- "*" Notification

' Hẹn hò
User "1" -- "0..1" DatingProfile
DatingProfile "1" *-- "*" DatingMedia
DatingProfile "1" *-- "1" DatingPreference
User "1" -- "*" SwipeInteraction
User "1" -- "*" DatingMatch

' Quản trị & AI
User "1" -- "0..1" TrustScore
User "1" -- "*" UserReport
User "0..1" -- "*" AiCensorshipLog
AdminProfile "1" -- "*" UserReport
AdminProfile "1" -- "*" AiCensorshipLog

@enduml
```

---

## 3. Mẹo vẽ nhanh trên Visual Paradigm (28 lớp trong 1 trang)
- Đặt **`User`** và **`Account`** ở **giữa trang**.
- Xếp 4 góc xung quanh `User`:
  - **Trên – Trái:** `Account`, `UserProfile`, `RefreshToken`, `FriendRequest`, `Friendship`, `UserBlock`.
  - **Trên – Phải:** `Post`, `PostMedia`, `PostReaction`, `Comment`, `Story`, `StoryViewer`.
  - **Dưới – Trái:** `DatingProfile`, `DatingMedia`, `DatingPreference`, `SwipeInteraction`, `DatingMatch`.
  - **Dưới – Phải:** `Conversation`, `ConversationMember`, `Message`, `MessageAttachment`, `CallLog`, `Notification`, và cụm Admin (`AdminProfile`, `UserReport`, `AiCensorshipLog`, `TrustScore`).
- Tắt `Show Operations`, dùng đường nối vuông góc (`Right-Angle Connector`).

