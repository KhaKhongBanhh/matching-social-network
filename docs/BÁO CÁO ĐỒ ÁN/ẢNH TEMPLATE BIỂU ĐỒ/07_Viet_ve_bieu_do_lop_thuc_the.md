# Viết về biểu đồ lớp thực thể (Mục 2.4.2)

> Tài liệu viết theo đúng bố cục mẫu `Viết về biểu đồ lớp thực thể.png`, đồng bộ hoàn toàn với **12 Use Case** và **28 lớp thực thể** trong file `02_Bieu_do_lop_thuc_the.md`. Có thể sao chép trực tiếp vào mục **2.4.2. Biểu đồ lớp thực thể** của báo cáo đồ án.

---

### 2.4.2. Biểu đồ lớp thực thể

- Hệ thống là một ứng dụng mạng xã hội kết hợp chức năng hẹn hò có hỗ trợ gợi ý tương thích bằng học máy, giúp người dùng xây dựng hồ sơ cá nhân, kết nối bạn bè, chia sẻ nội dung và tìm kiếm đối tượng phù hợp. Trong đó, người dùng có thể đăng kí tài khoản, đăng nhập vào hệ thống, chỉnh sửa thông tin cá nhân, quản lý bạn bè (gửi, chấp nhận, từ chối lời mời, hủy kết bạn, chặn người dùng), tương tác với bài viết (đăng, sửa, xóa bài viết kèm ảnh/video, thả cảm xúc), quản lý bình luận, tương tác với câu chuyện (story) có thời hạn 24 giờ, nhắn tin kèm tệp đính kèm, gọi âm thanh/gọi video, xem thông báo và sử dụng chức năng hẹn hò (tạo hồ sơ hẹn hò, thiết lập bộ lọc tiêu chí, xem gợi ý tương thích, vuốt chọn, ghép đôi và trò chuyện hẹn hò). Quản trị viên có thể đăng nhập vào khu vực quản trị, theo dõi danh sách tài khoản, xem xét các báo cáo vi phạm từ người dùng cũng như nhật ký kiểm duyệt nội dung do AI đánh dấu, từ đó ẩn/xóa nội dung vi phạm, cập nhật điểm tin cậy hoặc khóa tài khoản khi cần thiết.

- **Các danh từ liên quan đến con người và tài khoản:** tài khoản, người dùng, hồ sơ cá nhân, quản trị viên, phiên đăng nhập (refresh token).
- **Các danh từ liên quan đến tài nguyên quản lý:** bài viết, ảnh/video bài viết, bình luận, câu chuyện (story), cuộc hội thoại, tin nhắn, tệp đính kèm tin nhắn, cuộc gọi, hồ sơ hẹn hò, ảnh/video hẹn hò, thông báo, báo cáo vi phạm.
- **Các danh từ liên quan đến thông tin quản lý và tương tác:** lời mời kết bạn, quan hệ bạn bè, danh sách chặn, cảm xúc bài viết, lượt xem câu chuyện, thành viên hội thoại, bộ lọc tiêu chí hẹn hò, tương tác vuốt, kết nối tương hợp (match), nhật ký kiểm duyệt AI, điểm tin cậy (trust score).
- **Các danh từ trừu tượng:** hệ thống, ứng dụng, nền tảng, chức năng, thông tin, trải nghiệm, dịch vụ -> loại.

---

#### 1. Trích các lớp thực thể và thuộc tính cơ bản

- **Nhóm các lớp liên quan đến tài khoản, người dùng và phiên đăng nhập:**
  - Tài khoản -> lớp `Account`: mã tài khoản (`account_id`), tên đăng nhập (`username`), email (`email`), mật khẩu mã hóa (`password_hash`), vai trò (`role`), trạng thái xác thực email (`is_email_verified`), trạng thái hoạt động (`is_active`), thời gian tạo (`created_at`).
  - Người dùng -> lớp `User`: mã người dùng (`user_id`), họ tên hiển thị (`full_name`), ngày sinh (`date_of_birth`), giới tính (`gender`), ảnh đại diện (`avatar_url`), ảnh bìa (`cover_url`), tiểu sử (`bio`), nơi ở (`location`), trang web cá nhân (`website`).
  - Hồ sơ cá nhân mở rộng -> lớp `UserProfile`: mã hồ sơ (`profile_id`), số điện thoại (`phone_number`), tình trạng quan hệ (`relationship_status`), học vấn (`education`), công việc (`work`), sở thích (`interests`), mức độ riêng tư (`privacy_level`).
  - Hồ sơ quản trị viên -> lớp `AdminProfile`: mã quản trị viên (`admin_id`), bộ phận phụ trách (`department`), danh sách quyền hạn (`permissions`).
  - Phiên đăng nhập -> lớp `RefreshToken`: mã token (`token_id`), chuỗi token mã hóa (`token_hash`), thông tin thiết bị (`device_info`), địa chỉ IP (`ip_address`), thời điểm hết hạn (`expires_at`), trạng thái thu hồi (`is_revoked`).

- **Nhóm các lớp liên quan đến quản lý bạn bè:**
  - Lời mời kết bạn -> lớp `FriendRequest`: mã lời mời (`request_id`), mã người gửi (`sender_id`), mã người nhận (`receiver_id`), trạng thái (`status`), lời nhắn kèm theo (`message`), thời điểm gửi (`created_at`).
  - Quan hệ bạn bè -> lớp `Friendship`: mã quan hệ (`friendship_id`), mã người dùng 1 (`user_id_1`), mã người dùng 2 (`user_id_2`), thời điểm kết bạn (`created_at`).
  - Chặn người dùng -> lớp `UserBlock`: mã bản ghi chặn (`block_id`), mã người chặn (`blocker_id`), mã người bị chặn (`blocked_id`), thời điểm chặn (`created_at`).

- **Nhóm các lớp liên quan đến bài viết, bình luận và câu chuyện:**
  - Bài viết -> lớp `Post`: mã bài viết (`post_id`), nội dung (`content`), phạm vi hiển thị (`visibility`), trạng thái xóa mềm (`is_deleted`), thời gian đăng (`created_at`).
  - Ảnh/video bài viết -> lớp `PostMedia`: mã media (`media_id`), đường dẫn tệp (`url`), loại media (`type`), thứ tự hiển thị (`order_index`).
  - Cảm xúc bài viết -> lớp `PostReaction`: mã cảm xúc (`reaction_id`), loại cảm xúc (`type`), thời điểm bày tỏ (`created_at`).
  - Bình luận -> lớp `Comment`: mã bình luận (`comment_id`), mã bình luận cha (`parent_comment_id`), nội dung (`content`), trạng thái xóa mềm (`is_deleted`), thời điểm bình luận (`created_at`).
  - Câu chuyện 24 giờ -> lớp `Story`: mã câu chuyện (`story_id`), đường dẫn media (`media_url`), loại media (`media_type`), chú thích (`caption`), thời điểm hết hạn (`expires_at`), thời gian đăng (`created_at`).
  - Lượt xem câu chuyện -> lớp `StoryViewer`: mã lượt xem (`view_id`), thời điểm xem (`viewed_at`).

- **Nhóm các lớp liên quan đến nhắn tin, gọi điện và thông báo:**
  - Cuộc hội thoại -> lớp `Conversation`: mã hội thoại (`conversation_id`), loại hội thoại (`type`), tên nhóm (`name`), ảnh đại diện nhóm (`avatar_url`), mã tương hợp hẹn hò liên kết (`dating_match_id`), thời gian tạo (`created_at`).
  - Thành viên hội thoại -> lớp `ConversationMember`: mã thành viên (`member_id`), vai trò trong nhóm (`role`), thời điểm tham gia (`joined_at`), mốc xóa lịch sử trò chuyện (`cleared_at`).
  - Tin nhắn -> lớp `Message`: mã tin nhắn (`message_id`), nội dung (`content`), loại tin nhắn (`type`), trạng thái thu hồi/xóa (`is_deleted`), thời điểm chỉnh sửa (`edited_at`), thời điểm gửi (`created_at`).
  - Tệp đính kèm tin nhắn -> lớp `MessageAttachment`: mã tệp đính kèm (`attachment_id`), đường dẫn tệp (`url`), tên tệp (`file_name`), kích thước tệp (`file_size`), định dạng MIME (`mime_type`).
  - Nhật ký cuộc gọi -> lớp `CallLog`: mã cuộc gọi (`call_id`), loại cuộc gọi (`type`), trạng thái cuộc gọi (`status`), thời lượng (`duration_seconds`), thời điểm bắt đầu (`started_at`), thời điểm kết thúc (`ended_at`).
  - Thông báo -> lớp `Notification`: mã thông báo (`notification_id`), loại thông báo (`type`), tiêu đề (`title`), nội dung (`body`), dữ liệu điều hướng bổ sung (`data`), trạng thái đã đọc (`is_read`), thời điểm tạo (`created_at`).

- **Nhóm các lớp liên quan đến chức năng hẹn hò:**
  - Hồ sơ hẹn hò -> lớp `DatingProfile`: mã hồ sơ hẹn hò (`dating_profile_id`), giới thiệu bản thân (`bio`), trạng thái kích hoạt hiển thị (`is_active`), mã khu vực (`region_code`).
  - Ảnh/video hẹn hò -> lớp `DatingMedia`: mã media (`media_id`), đường dẫn tệp (`url`), loại media (`type`), cờ ảnh chính (`is_primary`).
  - Bộ lọc tiêu chí hẹn hò -> lớp `DatingPreference`: mã bộ lọc (`pref_id`), tuổi tối thiểu (`min_age`), tuổi tối đa (`max_age`), giới tính mong muốn (`preferred_gender`), khoảng cách tối đa (`max_distance_km`), cờ bật/tắt lọc theo khoảng cách (`distance_filter_enabled`).
  - Tương tác vuốt -> lớp `SwipeInteraction`: mã lượt vuốt (`swipe_id`), mã người vuốt (`swiper_id`), mã người được vuốt (`swiped_id`), hướng vuốt (`direction`), thời điểm thực hiện (`created_at`).
  - Kết nối tương hợp -> lớp `DatingMatch`: mã tương hợp (`match_id`), mã người dùng 1 (`user_id_1`), mã người dùng 2 (`user_id_2`), trạng thái còn hiệu lực (`is_active`), thời điểm ghép đôi (`matched_at`).

- **Nhóm các lớp liên quan đến quản trị viên và hỗ trợ AI:**
  - Báo cáo vi phạm -> lớp `UserReport`: mã báo cáo (`report_id`), loại nội dung bị báo cáo (`content_type`), mã đối tượng bị báo cáo (`content_id`), mô tả chi tiết (`description`), trạng thái xử lý (`status`), thời điểm báo cáo (`created_at`).
  - Nhật ký kiểm duyệt AI -> lớp `AiCensorshipLog`: mã nhật ký (`log_id`), loại nội dung (`content_type`), mã nội dung (`content_id`), kết quả phân loại (`result`), độ tin cậy dự đoán (`confidence`), lý do cảnh báo (`reason`).
  - Điểm tin cậy -> lớp `TrustScore`: mã điểm (`score_id`), điểm số hiện tại (`score`), mức độ tín nhiệm (`level`), thời điểm cập nhật (`updated_at`).

---

#### 2. Xác định quan hệ số lượng giữa các thực thể

- Một tài khoản (`Account`) gắn với tối đa một người dùng (`User`) và tối đa một hồ sơ quản trị (`AdminProfile`) -> quan hệ `Account – User` là `1 – 0..1`, quan hệ `Account – AdminProfile` là `1 – 0..1`.
- Một tài khoản có thể đăng nhập trên nhiều thiết bị, sinh ra nhiều phiên làm việc -> quan hệ `Account – RefreshToken` là `1 – n`.
- Một người dùng có một hồ sơ cá nhân mở rộng -> quan hệ `User – UserProfile` là `1 – 1`.
- Một người dùng có thể gửi hoặc nhận nhiều lời mời kết bạn, có nhiều quan hệ bạn bè và chặn nhiều tài khoản khác -> các quan hệ `User – FriendRequest`, `User – Friendship`, `User – UserBlock` đều là `1 – n`.
- Một người dùng có thể đăng nhiều bài viết -> quan hệ `User – Post` là `1 – n`.
- Một bài viết có thể đính kèm nhiều ảnh/video, nhận nhiều lượt cảm xúc và nhiều bình luận -> các quan hệ `Post – PostMedia`, `Post – PostReaction`, `Post – Comment` đều là `1 – n`.
- Một người dùng có thể bày tỏ nhiều cảm xúc và viết nhiều bình luận trên các bài viết -> quan hệ `User – PostReaction` và `User – Comment` là `1 – n`.
- Một bình luận có thể có nhiều bình luận trả lời thuộc về nó -> quan hệ đệ quy `Comment – Comment` là `0..1 – n`.
- Một người dùng có thể đăng nhiều câu chuyện, một câu chuyện có nhiều lượt xem từ bạn bè -> quan hệ `User – Story`, `Story – StoryViewer`, `User – StoryViewer` đều là `1 – n`.
- Một người dùng có thể tham gia nhiều cuộc hội thoại, một cuộc hội thoại gồm nhiều người dùng -> quan hệ `User – Conversation` là `n – n`, do đó tách qua lớp trung gian `ConversationMember` với quan hệ `Conversation – ConversationMember` là `1 – n` và `User – ConversationMember` là `1 – n`.
- Một cuộc hội thoại chứa nhiều tin nhắn và nhiều nhật ký cuộc gọi; một tin nhắn có thể đính kèm nhiều tệp -> các quan hệ `Conversation – Message`, `User – Message`, `Message – MessageAttachment`, `Conversation – CallLog`, `User – CallLog` đều là `1 – n`.
- Một người dùng nhận nhiều thông báo -> quan hệ `User – Notification` là `1 – n`.
- Một người dùng có tối đa một hồ sơ hẹn hò; một hồ sơ hẹn hò có nhiều ảnh/video và một bộ lọc tiêu chí -> quan hệ `User – DatingProfile` là `1 – 0..1`, `DatingProfile – DatingMedia` là `1 – n`, `DatingProfile – DatingPreference` là `1 – 1`.
- Một người dùng có nhiều tương tác vuốt và nhiều lần tương hợp; mỗi cặp tương hợp có thể gắn với tối đa một cuộc hội thoại hẹn hò riêng -> quan hệ `User – SwipeInteraction` và `User – DatingMatch` là `1 – n`, quan hệ `DatingMatch – Conversation` là `0..1 – 0..1`.
- Một người dùng có tối đa một bản ghi điểm tin cậy, có thể phát sinh nhiều báo cáo vi phạm và nhiều nhật ký kiểm duyệt AI -> quan hệ `User – TrustScore` là `1 – 0..1`, `User – UserReport` là `1 – n`, `User – AiCensorshipLog` là `0..1 – n`.
- Một quản trị viên có thể tiếp nhận và xử lý nhiều báo cáo vi phạm cũng như rà soát nhiều nhật ký kiểm duyệt AI -> quan hệ `AdminProfile – UserReport` và `AdminProfile – AiCensorshipLog` là `1 – n`.

---

#### 3. Xác định quan hệ đối tượng giữa các thực thể

- `User`, `AdminProfile` và `RefreshToken` là các thành phần gắn chặt với vòng đời của `Account` (quan hệ hợp thành): khi một tài khoản bị xóa thì thông tin người dùng, hồ sơ quản trị và các phiên đăng nhập thuộc tài khoản đó không còn tồn tại độc lập.
- `UserProfile` là thành phần mở rộng thuộc `User` (quan hệ hợp thành).
- `PostMedia`, `PostReaction` và `Comment` là các thành phần trực thuộc `Post` (quan hệ hợp thành); giữa `Comment` cha và các `Comment` phản hồi có quan hệ tụ hợp đệ quy.
- `StoryViewer` là thành phần ghi nhận lượt xem trực thuộc `Story` (quan hệ hợp thành).
- `ConversationMember`, `Message` và `CallLog` là các thành phần trực thuộc `Conversation`, còn `MessageAttachment` là thành phần trực thuộc `Message` (quan hệ hợp thành).
- `DatingMedia` và `DatingPreference` là các thành phần cấu thành nên `DatingProfile` (quan hệ hợp thành).
- Các cặp lớp còn lại như `User` với `Post`, `Story`, `FriendRequest`, `Friendship`, `UserBlock`, `DatingProfile`, `SwipeInteraction`, `DatingMatch`, `Notification`, `TrustScore`, `UserReport`, cũng như `DatingMatch` với `Conversation` và `AdminProfile` với `UserReport`, `AiCensorshipLog` được liên kết với nhau thông qua quan hệ kết hợp (association).

Từ các phân tích trên, nhóm xây dựng được biểu đồ lớp thực thể tổng quan của hệ thống như hình dưới đây. *(Chèn ảnh vẽ từ file `02_Bieu_do_lop_thuc_the.md` tại vị trí này.)*
