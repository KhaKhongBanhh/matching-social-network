# Chia sẻ bài viết qua liên kết và tin nhắn

Triển khai local 2026-11-07. Không migration, dependency hoặc backend writer mới.
Không commit/push/merge/deploy trong task này.

Nghiệm thu UI đã hoàn tất 2026-11-09; đã sửa avatar kéo ngang, vòng focus,
khóa scroll và focus sau đóng. Xem [báo cáo nghiệm thu](POST_PHOTOS_SHARE_UI_ACCEPTANCE_2026_11_09.md).

## Luồng

- PostCard có nút Chia sẻ ở bảng tin, hồ sơ, chi tiết và Đã lưu. Bốn tác vụ
  nằm một hàng desktop, hai cột dưới 760px. Dialog tải lazy.
- Hộp thoại kiểm tra quyền đọc bài gốc, có URL canonical cùng origin, Sao chép
  và fallback chọn/copy thủ công khi clipboard không khả dụng.
- Chọn DIRECT/GROUP từ inbox API, phân trang 15 mục, tìm tên trong các mục đã
  tải, có tải thêm/trạng thái rỗng/lỗi. Gửi một đích mỗi lần.
- TEXT gồm lời nhắn tùy chọn + URL, tối đa 5.000 ký tự Unicode đã tính URL.
  Thành công có tên đích, mở hội thoại và nút gửi vào hội thoại khác.
- MessageText biến URL canonical `/posts/:id` cùng origin thành Router Link;
  chi tiết bài có đường quay lại chat. Không fetch/xem trước tên/ảnh/nội dung bài.

## Vòng đời, quyền và lỗi

ShareProvider giữ registry theo user/post trong RAM, tách khỏi nháp Tin nhắn.
Đóng dialog/chuyển trang giữ note/đích/receipt hoặc pending key. Logout/đổi user
bỏ workspace và hủy request; không localStorage hoặc cache nội dung bài gốc.

Dùng createMessageSender/service hiện có: UUID, validation receipt, lookup
by-client-id và chống trùng backend. Pending khóa note/đích; kết quả chưa rõ
yêu cầu Kiểm tra lần gửi. Lookup null cho phép gửi lại chủ động cùng key/payload.
Close/Escape khóa khi sending/checking; navigation/unmount hủy request và giữ
pending chưa rõ cho lần mở tiếp. Không tự replay, bỏ phản hồi cũ sau dispose.

Kiểm tra quyền đọc trước send/retry. Source 404 không gửi tin mới; lookup lần gửi
đã xảy ra vẫn hoạt động nếu source không còn xem được. API tin nhắn tiếp tục
kiểm tra thành viên/chặn/tài khoản. Người nhận mở bài theo quyền API của họ;
không có preview nội dung riêng tư. Note do người gửi tự nhập.

Không gọi POST share legacy: copy/gửi tin không tạo PostShare, tăng repost hay
POST_SHARE notification. MESSAGE notification vẫn theo cài đặt hiện có.

## Kiểm chứng

- 317 client tests (11 mới) đạt: URL/Unicode/filter, preflight, bấm lặp,
  note/đích bất biến, receipt/reset, lost-response/lookup/retry, navigate/logout,
  abort và link an toàn/đường quay lại. Lint và production build đạt.
- `npm run test:share:integration`: HTTP qua Vite/API/PostgreSQL thật với ba
  user/17 hội thoại; paging/search, DIRECT/GROUP send/receive/unread, note+URL,
  một tin khi bấm lặp, quyền private/friends, source mất quyền, committed lost
  response rồi lookup không replay, removed member/outsider/block. Fixture
  tokens/posts/chat/notifications/settings/quan hệ đã dọn; không thay seed.
- Tại mốc triển khai 2026-11-07 chưa dùng được browser. Đã bổ sung UI
  2026-11-09: đủ bốn entry point, clipboard khớp URL, 15→17/search/note/giữ
  nháp, gửi/nhận DIRECT và GROUP, link public/PRIVATE/quay lại chat,
  desktop/390/320, keyboard/focus/scroll. DB bốn TEXT, không tăng PostShare;
  368 tests/lint/build và photos/share integrations đạt. Hai lượt QA dọn,
  24 số đếm/hash khớp baseline; chi tiết và bằng chứng ở báo cáo đầu file.

## Giới hạn và nghiệm thu tiếp

Tìm tên chỉ trong hội thoại đã tải; tải thêm để tìm trong trang sau. Chưa tạo
hội thoại mới hoặc repost feed. Nháp/key mất khi reload, cần kiểm tra lịch sử
nếu lần gửi chưa xác nhận. URL theo origin đang mở; localhost chỉ truy cập trên
máy local, gửi sang thiết bị khác cần địa chỉ deploy truy cập được. URL khác
origin vẫn là text thường. Không có preview nội dung kể cả link PUBLIC.

Còn nghiệm thu clipboard bị từ chối, ngắt mạng/uncertain/logout/đổi user ngay
trong dialog, thay quyền/thành viên trong lúc gửi qua UI. Các ca này đã được
kiểm tra ở service/store/integration; chưa điện thoại cảm ứng thật/screen reader.
