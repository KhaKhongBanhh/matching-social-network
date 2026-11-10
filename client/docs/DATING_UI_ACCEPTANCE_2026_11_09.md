# Nghiệm thu Hẹn hò qua giao diện — 2026-11-09

Đã kiểm tra luồng bằng hai tài khoản QA mới (An/Bình), ba hồ sơ phụ tách biệt.
Giữ phiên Nam và dữ liệu mẫu hiện có. Không sửa source chức năng Hẹn hò trong
lượt này; đây là bằng chứng UI bổ sung cho các integration của mốc trước.

## Đã xác nhận

- Đăng nhập các tài khoản QA; tạo hai hồ sơ qua form, giới thiệu tiếng Việt,
  chọn Hà Nội/Bắc Ninh và upload hai ảnh PNG mỗi người bằng file chooser.
  Đổi ảnh chính An, xem trước và chuyển đến ảnh 2/2 hoạt động.
- Lưu bộ lọc tuổi/giới tính/khoảng cách hai chiều. Dùng tuổi QA 58–61 để tách
  khỏi dữ liệu mẫu. Bán kính 1 km không gợi ý Bình; mở rộng 500 km hiển thị
  Bình cách khoảng 56 km. Bình thấy An với bộ lọc Nam/58 tuổi/100 km.
- Tạm ẩn An rồi làm mới bên Bình: An biến mất; hiện lại An và làm mới Bình:
  An xuất hiện lại. Các thao tác thực hiện qua giao diện.
- An Bỏ qua hồ sơ phụ 59 tuổi, Thích thường hồ sơ phụ 60 tuổi và Thích nổi
  bật Bình. Lọc đến hồ sơ phụ 61 tuổi: nút SUPER đã khóa khi hết lượt.
  Bình thấy An ở Đã thích bạn với nhãn Thích nổi bật; mở hồ sơ, Thích lại.
- Dialog tương hợp xuất hiện; hai phía có thẻ tương hợp. Mở hội thoại từ
  Hẹn hò, An và Bình gửi/nhận một tin TEXT mỗi người, cập nhật trực tiếp.
  Tải lại trang vẫn giữ hai tin. Hội thoại có một SYSTEM message tạo match.
- An xác nhận Hủy tương hợp: danh sách hai bên rỗng, Bình đang mở chat tự
  chuyển sang chỉ đọc; mở lại chat bên An cũng giữ lịch sử và bỏ composer.
  Hai tin cũ vẫn xem được, UI không còn ô gửi/đính kèm tin mới.
- Desktop Edge và UI hẹp của trình duyệt tích hợp; Edge 390×844/320×740:
  lịch sử/chỉ đọc, điều hướng và danh sách tương hợp rỗng không tràn ngang.
  Width/scrollWidth tại hai viewport đều 390/390 và 320/320. Không Uncaught
  error trên hai tab QA. Các viewport đã reset và tab QA đã đóng.

## Đối chiếu DB và cleanup

Xác nhận 4 swipe đúng hướng (LEFT/RIGHT/SUPER/RIGHT), đúng 1 match đã inactive,
1 conversation giữ lịch sử, 2 TEXT và 1 SYSTEM; hai hồ sơ chính có 2 ảnh.
Không phát sinh swipe SUPER thứ hai. Sau dọn đúng 5 account, hồ sơ/preferences/
7 media/files, swipe/match/chat/members/messages/receipts và notification/log,
24 số đếm và 24 hash toàn bảng nghiệp vụ khớp baseline. File credential QA
đã xóa. SwipeInteraction baseline hiện là 33 (dữ liệu có trước lượt thử).

Artifacts trong visualization session `01a1b555-b208-7961-b0b5-d2005ff482eb`:
dating-ui-evidence.json, dating-ui-before/after.json, dating-ui-chat.png,
dating-ui-readonly-390/320.png. Không ghi token/password vào báo cáo/status.

## Môi trường và giới hạn

Ban đầu Docker/DB/API/Vite đều tắt. Docker gặp lại stale
userAnalyticsOtlpHttp.sock; chuyển riêng Docker/run sang backup runtime cùng
thư mục rồi khởi động lại. Dùng nguyên msn_postgres và volume DB cũ; API/Vite
chạy Hidden, không reset/seed lại dữ liệu mẫu, không sửa .env hoặc dependency.

Edge extension thiếu quyền file URLs nên bước upload ảnh của Bình được làm
bằng phiên QA trong trình duyệt tích hợp, sau đó tiếp tục Bình trên Edge.
Một số thao tác CDP Edge bị timeout; quan sát lại kết quả và dùng điều khiển
bàn phím. Không thay quyền của extension. Không coi lỗi công cụ là lỗi app.
Chưa kiểm tra điện thoại cảm ứng thật, ngắt mạng/timeout thật ở giữa swipe
hoặc upload; các ca đó vẫn có bằng chứng unit/API từ các mốc trước.
Lượt này không chạy lại suite cũ để thay thế nghiệm thu UI.
