# Thông báo

Triển khai ban đầu 2026-11-04 trên `codex/frontend-notifications`; đã bổ sung
realtime và nghiệm thu UI hai tài khoản/nhiều tab ngày 2026-11-09. Chưa push/merge.
Chi tiết: [nghiệm thu UI realtime](NOTIFICATIONS_UI_ACCEPTANCE_2026_11_09.md).

## Luồng sử dụng

- Chuông dẫn đến `/notifications`, hiển thị số chưa đọc (trên 99 là `99+`).
- Tab Tất cả/Chưa đọc lưu trong URL, mới nhất trước, phân trang 12 mục. Có Làm
  mới, Xem thêm, loading/rỗng/error/thử lại. Thông báo chưa đọc có nền/viền khác,
  nút Đánh dấu đã đọc; đã đọc có nhãn riêng.
- Bấm nội dung thông báo có đích sẽ mở trang và yêu cầu đánh dấu đã đọc. Lời mời
  đến `/friends?tab=received`; chấp nhận đến hồ sơ người gửi; like/comment/share
  đến `/posts/:postId`. Không dùng URL tùy ý trong payload. Loại chưa có màn hình
  đích chỉ hiển thị nội dung, vẫn đánh dấu đã đọc được. MESSAGE mở đúng chat
  bằng conversation_id hợp lệ; DATING_MATCH mở tab Tương hợp.
- Đánh dấu tất cả dùng API riêng. Sau ghi được xác nhận, đọc lại trang 1 và số
  đếm từ server (cả khi đang lọc Chưa đọc). Tab khác nhận read/read_all cập nhật
  trạng thái dòng ngay; snapshot Chưa đọc được đối chiếu khi tải cập nhật.
  Nội dung đích bị xóa hoặc mất quyền
  do trang đích xử lý; notification không cấp quyền xem bài.

## Code

`NotificationProvider` bao layout, tạo store theo user đã đăng nhập và hủy khi
đổi tài khoản/kết thúc phiên. `NotificationBell` và `NotificationsPage` dùng
chung store. Realtime dùng socket/session đã có qua
`messageRealtime.listenNotifications`, không mở socket riêng hoặc polling.
Thông báo mới cập nhật badge và hiện nút tải, giữ trang/dòng đang đọc; vị trí
dòng được giữ khi banner thay đổi. Tải thêm khóa đến khi tải bản cập nhật.
Focus/reconnect đối chiếu lại count. Không lưu dữ liệu vào localStorage.

`notificationService` kiểm tra recipient, ID, thời gian, boolean đọc, metadata,
số đếm và response ghi; chỉ giữ field cần dùng. `notificationStore` hủy GET cũ,
không để count/list cũ ghi đè sau đổi tab/mutation; dedup khi tải thêm. Một mutation
mỗi thời điểm, không tự replay. Timeout/kết quả không rõ yêu cầu đọc lại thành
công trước khi ghi tiếp. Nếu chuyển tab trong mutation, tải tab mới sau ghi.
Lỗi đọc lại sau ghi không biến thành gửi lại PUT.

API sử dụng: GET `/notifications`, GET `/notifications/unread-count`, PUT
`/notifications/:id/read`, PUT `/notifications/read-all`, đều dưới `/api/v1`.

## Bằng chứng kiểm thử

- Mốc hiện tại 2026-11-09: 372 tests/lint/build và notifications HTTP/realtime,
  reactions realtime integration đạt. UI hai user/nhiều tab, đọc một/tất cả,
  12→24→31, đường mở bài/lời mời/hồ sơ/chat, reload trực tiếp, API ngắt rồi
  reconnect, desktop/390/320 đạt. Sửa MESSAGE link, read_all dòng cũ, giữ
  vị trí đọc và initial loading/StrictMode. QA dọn, 26 số đếm/hash khớp sau
  mọi suite; dữ liệu cũ giữ nguyên. Main chunk cảnh báo 508,30 kB.
- Các mục 186 tests/bước browser bị tắt bên dưới là bằng chứng mốc đầu 2026-11-04.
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

Còn điện thoại thật/screen reader, badge99+ và gián đoạn đúng lúc ghi qua UI.
Lỗi count ẩn badge, không giả0. Offset có thể dịch khi có ghi mới nên đọc lại
trang đầu khi tải bản cập nhật. UI xóa/push hệ điều hành chưa có; tuỳ chọn nhóm
thông báo nằm ở Cài đặt. Notification là lịch sử sự kiện; title/body theo DTO
API, quyền nội dung đích kiểm tra riêng. Ghi chưa rõ không tự replay; lifecycle/
race đã kiểm tra ở unit/integration, không thay cho nghiệm thu UI tương ứng.
