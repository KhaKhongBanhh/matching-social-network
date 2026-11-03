# Friend transactions và reconciliation

2026-11-04, branch `codex/frontend-friends` từ `d8bd388`. Chưa push/merge/deploy.
Không schema migration/dependency mới hoặc sửa dữ liệu cũ.

## Vấn đề và bản sửa

Integration trước sửa tái hiện 2 lời mời thành công khi gửi đồng thời thay vì 1.
Send kiểm tra rồi create ngoài transaction; accept đọc PENDING/block trước
transaction, reject/cancel/block có thể chen giữa và tạo trạng thái không nhất quán.

`friend.service.js` dùng `_withPair`: khóa row User của hai người theo thứ tự ID
ổn định trong transaction. Send, accept/reject/cancel, unfriend, block/unblock dùng
cùng thứ tự. Khóa cả khi chưa có request/friendship row để ngăn gửi trùng/hai chiều.
Request được đọc lại/kiểm tra chủ thể/PENDING và khóa sau khi đã giữ khóa cặp.
Block check, request transition và tạo/xóa friendship nằm cùng transaction.
Gửi/accept/status từ chối tài khoản inactive. Cleanup unfriend/block/unblock vẫn
có thể xử lý quan hệ cũ với user inactive. Notify chỉ được gọi sau transaction commit;
delivery hiện vẫn best-effort theo notification module, không có transactional outbox.

`GET /api/v1/friends/status/:userId` dùng khóa cặp để đọc một trạng thái nhất quán,
phục vụ frontend xác nhận sau lỗi mạng. Giữ contract NONE/REQUEST_SENT/
REQUEST_RECEIVED/FRIENDS/SELF/BLOCKED; user chặn mình, không tồn tại/inactive trả 404.
Danh sách request/friends và search users thêm ID tie-break cho thứ tự phân trang.

## Verification

`client: node scripts/friendsIntegration.cjs` pass HTTP/Vite/PostgreSQL local thật:

- Ba tài khoản tạm, lifecycle send/accept/reject/cancel/unfriend, search/pagination,
  Unicode message/invalid query, quyền sender/receiver/outsider, guest 401.
- Bài FRIENDS-only: không đọc trước accept, đọc được sau accept, 404 sau unfriend.
- 3 vòng mỗi send cùng/hai chiều, accept/reject/cancel, double accept, accept/block,
  send/double-block, unfriend/block; không duplicate pending/friendship hoặc HTTP 500.
- Unblock và inactive target; search ẩn chính mình, blocked/inactive.
- Hook lỗi chỉ trong process test/user tạm: send afterCreate rollback không còn
  request, accept afterCreate rollback giữ PENDING/không friendship. Spy notifier
  chỉ được gọi sau commit thành công. Không thay đổi process API để inject lỗi.
- Cleanup chỉ account/user/session/request/friendship/block/post/search/settings
  của lần chạy. UserNotificationSetting của fixture tắt friend notifications để
  không để background notification writes sau khi dọn tài khoản.

Giới hạn: khóa theo User làm serialize cả các quan hệ khác cùng user; cần đánh giá
contention khi scale. Không có DB unique constraint mới; writer trực tiếp ngoài
service không được bảo vệ bởi cơ chế khóa này. Không tự gộp dữ liệu duplicate cũ.
Offset pagination vẫn có thể lệch khi người khác thay đổi dữ liệu giữa hai trang.
Luồng frontend, kiểm thử và file:
[FRONTEND_FRIENDS.md](../../client/docs/FRONTEND_FRIENDS.md).
