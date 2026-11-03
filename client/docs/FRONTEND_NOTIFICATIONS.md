# Thông báo

2026-11-04, branch `codex/frontend-notifications` từ `0a52542`. Đã triển khai và
kiểm thử unit/HTTP local; chưa push/merge. Không sửa backend/schema/dependencies.

## Luồng sử dụng

- Chuông dẫn đến `/notifications`, hiển thị số chưa đọc (trên 99 là `99+`).
- Tab Tất cả/Chưa đọc lưu trong URL, mới nhất trước, phân trang 12 mục. Có Làm
  mới, Xem thêm, loading/rỗng/error/thử lại. Thông báo chưa đọc có nền/viền khác,
  nút Đánh dấu đã đọc; đã đọc có nhãn riêng.
- Bấm nội dung thông báo có đích sẽ mở trang và yêu cầu đánh dấu đã đọc. Lời mời
  đến `/friends?tab=received`; chấp nhận đến hồ sơ người gửi; like/comment/share
  đến `/posts/:postId`. Không dùng URL tùy ý trong payload. Loại chưa có màn hình
  đích chỉ hiển thị nội dung, vẫn đánh dấu đã đọc được.
- Đánh dấu tất cả dùng API riêng. Sau ghi được xác nhận, đọc lại trang 1 và số
  đếm từ server (cả khi đang lọc Chưa đọc). Nội dung đích bị xóa hoặc mất quyền
  do trang đích xử lý; notification không cấp quyền xem bài.

## Code

`NotificationProvider` bao layout, tạo store theo user đã đăng nhập và hủy khi
đổi tài khoản/kết thúc phiên. `NotificationBell` và `NotificationsPage` dùng
chung store. Không lưu dữ liệu vào localStorage, không thêm polling/Socket.IO.

`notificationService` kiểm tra recipient, ID, thời gian, boolean đọc, metadata,
số đếm và response ghi; chỉ giữ field cần dùng. `notificationStore` hủy GET cũ,
không để count/list cũ ghi đè sau đổi tab/mutation; dedup khi tải thêm. Một mutation
mỗi thời điểm, không tự replay. Timeout/kết quả không rõ yêu cầu đọc lại thành
công trước khi ghi tiếp. Nếu chuyển tab trong mutation, tải tab mới sau ghi.
Lỗi đọc lại sau ghi không biến thành gửi lại PUT.

API sử dụng: GET `/notifications`, GET `/notifications/unread-count`, PUT
`/notifications/:id/read`, PUT `/notifications/read-all`, đều dưới `/api/v1`.

## Bằng chứng kiểm thử

- 186 client tests pass (8 mới cho notification), lint/build pass.
- `npm.cmd run test:notifications:integration`: hai tài khoản mới, 16 thông báo
  fixture, một bài; guest 401, recipient isolation, unread count/filter, hai trang
  không trùng, destination mapping, mark người khác 404, repeated/concurrent mark,
  frontend store mark-all/load more, tài khoản khác không đổi. API bài PRIVATE
  vẫn trả 404 với người nhận notification. Cleanup đúng dữ liệu fixture.
- Unit mô phỏng GET/count chậm, đổi tab trong ghi, retry trang lỗi, ghi chưa rõ,
  đọc lại lỗi sau ghi và hủy controller khi dispose. Không khẳng định đã cắt mạng
  thật trên browser.
- **Browser chưa kiểm thử:** Work settings báo local browser use bị tắt. Không
  có ảnh nghiệm thu mới; checklist hai task trước vẫn còn ở
  [timeline và chi tiết](FRONTEND_PROFILE_POSTS_AND_DETAIL.md).

## Nghiệm thu tiếp và giới hạn

Khi bật browser, kiểm tra desktop 1280×900/mobile 390×844: hai tab, tải thêm,
badge và mark-one/all, điều hướng tới lời mời/hồ sơ/bài, reload và đổi tài khoản,
focus và không tràn ngang. Dùng fixture riêng, không dùng dữ liệu demo để sửa.

Count cập nhật khi layout có phiên và khi đọc trang/ghi thông báo; chưa realtime
hoặc tự đồng bộ giữa các tab. Lỗi count ẩn badge, không giả số 0. Offset pagination
có thể lệch khi thông báo mới tới; refresh để lấy danh sách mới. Không có xóa,
cài đặt thông báo hoặc push trong task này. Notification là lịch sử sự kiện;
nội dung title/body được hiển thị theo DTO API, quyền nội dung đích kiểm tra riêng.
