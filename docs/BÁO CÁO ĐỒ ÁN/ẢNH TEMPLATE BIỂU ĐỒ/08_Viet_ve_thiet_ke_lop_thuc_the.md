# Viết về thiết kế lớp thực thể (Mục 2.4.3)

> Tài liệu viết theo đúng bố cục mẫu `Viết về thiết kế lớp thực thể.png`, đồng bộ hoàn toàn với **28 lớp thực thể + 17 `<<enumeration>>`** trong file `03_Thiet_ke_lop_thuc_the.md`. Có thể sao chép trực tiếp vào mục **2.4.3. Thiết kế lớp thực thể** của báo cáo đồ án.

---

### 2.4.3. Thiết kế lớp thực thể

Từ biểu đồ lớp thực thể ở pha phân tích, nhóm tiến hành chi tiết hóa các lớp để phục vụ trực tiếp cho giai đoạn cài đặt bằng các bước chuyển đổi sau:

- **Bổ sung và chuẩn hóa thuộc tính định danh (`id`) và dấu thời gian cho toàn bộ 28 lớp thực thể:** mỗi lớp đều có khóa định danh duy nhất kiểu chuỗi (`string`, sinh bằng UUID) như `account_id`, `user_id`, `profile_id`, `admin_id`, `token_id`, `request_id`, `friendship_id`, `block_id`, `post_id`, `media_id`, `reaction_id`, `comment_id`, `story_id`, `view_id`, `conversation_id`, `member_id`, `message_id`, `attachment_id`, `call_id`, `notification_id`, `dating_profile_id`, `pref_id`, `swipe_id`, `match_id`, `report_id`, `log_id`, `score_id`, cùng các trường thời điểm tạo/cập nhật (`created_at`, `updated_at`) cần thiết cho việc sắp xếp và kiểm soát dữ liệu.

- **Bổ sung kiểu dữ liệu cụ thể cho các thuộc tính** phù hợp với môi trường phát triển của hệ thống (Node.js/JavaScript kết hợp Sequelize ORM và cơ sở dữ liệu PostgreSQL), bao gồm: `string` (chuỗi ký tự), `int` (số nguyên), `bigint` (số nguyên lớn cho kích thước tệp), `float` (số thực cho điểm tin cậy và độ tin cậy dự đoán AI), `boolean` (giá trị đúng/sai), `date` (ngày tháng), `timestamp` (ngày giờ chi tiết), `string[]` (mảng chuỗi cho sở thích và danh sách quyền quản trị) và `jsonb` (dữ liệu có cấu trúc cho phần dữ liệu điều hướng của thông báo).

- **Chuẩn hóa các thuộc tính mang tập giá trị cố định sang kiểu liệt kê (`<<enumeration>>`):** để tránh sai lệch giá trị khi lập trình và giúp mô hình thiết kế tường minh hơn, nhóm tách 17 kiểu liệt kê và liên kết tụ hợp với lớp sử dụng:
  - Nhóm tài khoản và hồ sơ: `AccountRole` (`USER`, `ADMIN`), `Gender` (`MALE`, `FEMALE`, `OTHER`), `PrivacyLevel` (`PUBLIC`, `FRIENDS`, `PRIVATE` — dùng chung cho `UserProfile` và `Post`).
  - Nhóm bạn bè và nội dung: `FriendRequestStatus` (`PENDING`, `ACCEPTED`, `REJECTED`, `CANCELLED`), `MediaType` (`IMAGE`, `VIDEO` — dùng chung cho `PostMedia`, `Story` và `DatingMedia`), `ReactionType` (`LIKE`, `LOVE`, `HAHA`, `WOW`, `SAD`, `ANGRY`).
  - Nhóm hẹn hò: `PreferredGender` (`MALE`, `FEMALE`, `OTHER`, `ANY`), `SwipeDirection` (`LEFT`, `RIGHT`, `SUPER`).
  - Nhóm nhắn tin, gọi điện và thông báo: `ConversationType` (`DIRECT`, `GROUP`), `MemberRole` (`ADMIN`, `MEMBER`), `MessageType` (`TEXT`, `IMAGE`, `VIDEO`, `FILE`, `AUDIO`, `SYSTEM`), `CallType` (`AUDIO`, `VIDEO`), `CallStatus` (`MISSED`, `ANSWERED`, `DECLINED`, `ENDED`), `NotificationType` (`FRIEND_REQUEST`, `FRIEND_ACCEPT`, `POST_LIKE`, `POST_COMMENT`, `DATING_MATCH`, `MESSAGE`, `CALL`, `SYSTEM`).
  - Nhóm quản trị và kiểm duyệt AI: `ReportStatus` (`PENDING`, `REVIEWED`, `RESOLVED`, `DISMISSED`), `CensorshipResult` (`SAFE`, `FLAGGED`, `BLOCKED`), `TrustLevel` (`HIGH`, `MEDIUM`, `LOW`, `BANNED`).

- **Chuyển hóa các mối quan hệ giữa các lớp thực thể thành thuộc tính tham chiếu đối tượng:**
  - Quan hệ giữa `Account` với `User`, `AdminProfile` và `RefreshToken` được bổ sung các thuộc tính `-user : User`, `-adminProfile : AdminProfile`, `-refreshTokens : RefreshToken[]` trong `Account`, đồng thời các lớp thành phần giữ tham chiếu `-account : Account`.
  - Quan hệ giữa `User` và `UserProfile` bổ sung `-profile : UserProfile` trong `User` và `-user : User` trong `UserProfile`; tương tự với `DatingProfile` (`-datingProfile : DatingProfile`) và `TrustScore` (`-trustScore : TrustScore`).
  - Các lớp quan hệ hai phía giữa người dùng như `FriendRequest`, `Friendship`, `UserBlock`, `SwipeInteraction`, `DatingMatch`, `Notification`, `UserReport` được bổ sung đầy đủ cả mã tham chiếu và đối tượng `User` tương ứng (ví dụ `-sender : User`, `-receiver : User` trong `FriendRequest`; `-swiper : User`, `-swiped : User` trong `SwipeInteraction`; `-user1 : User`, `-user2 : User` trong `Friendship` và `DatingMatch`).
  - Quan hệ nhiều – nhiều giữa `User` và `Conversation` thông qua lớp trung gian `ConversationMember` được chuyển thành lớp `ConversationMember` chứa đồng thời đối tượng `-conversation : Conversation` và `-user : User`.
  - Quan hệ `Post` với `PostMedia`, `PostReaction`, `Comment` được bổ sung các danh sách thành phần `-media : PostMedia[]`, `-reactions : PostReaction[]`, `-comments : Comment[]` trong `Post`; lớp `Comment` bổ sung thêm `-parent : Comment` và `-replies : Comment[]` để biểu diễn bình luận lồng nhau; lớp `Story` bổ sung `-viewers : StoryViewer[]`.
  - Quan hệ `Conversation` với `Message`, `CallLog` và `DatingMatch` được bổ sung `-members : ConversationMember[]`, `-messages : Message[]`, `-callLogs : CallLog[]`, `-datingMatch : DatingMatch` trong `Conversation`; lớp `Message` bổ sung `-attachments : MessageAttachment[]` cùng trường phiên bản chỉnh sửa `-edit_version : int`.
  - Quan hệ `DatingProfile` với `DatingMedia` và `DatingPreference` được bổ sung `-media : DatingMedia[]` và `-preference : DatingPreference` trong `DatingProfile`.
  - Ở nhóm quản trị và kiểm duyệt AI, các lớp `UserReport`, `AiCensorshipLog` và `TrustScore` được gắn trực tiếp với `User` và `AdminProfile` thông qua các khóa tham chiếu và kiểu liệt kê `ReportStatus`, `CensorshipResult`, `TrustLevel`.

Sau khi hoàn tất việc bổ sung định danh, kiểu dữ liệu, các lớp liệt kê và các thuộc tính thành phần của quan hệ hợp thành/tụ hợp, nhóm thu được biểu đồ thiết kế lớp thực thể toàn hệ thống như hình dưới đây. *(Chèn ảnh vẽ từ file `03_Thiet_ke_lop_thuc_the.md` tại vị trí này.)*
