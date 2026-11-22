# API xem hồ sơ thành viên

2026-11-04, branch `codex/frontend-user-profile` từ `6c6dda4`. Local, không
migration/dependency mới; chưa push/merge/deploy.

`GET /api/v1/account/users/:userId` cần đăng nhập và trả `Cache-Control: private,
no-store`. DTO giữ các field hiện có và thêm:

- `visibility.can_view_details`, `visibility.can_view_bio`: quyền cho snapshot
  này; field bị ẩn được bỏ khỏi response, field được phép nhưng chưa nhập có thể
  là `null`. Không suy luận quyền từ null hoặc trộn field của response cũ.
- `relationship`: cùng snapshot, `NONE`, `REQUEST_SENT`, `REQUEST_RECEIVED`,
  `FRIENDS`, `SELF` và ID request/friendship khi có. Endpoint status riêng vẫn
  dùng cho preflight trước mutation; không đổi contract của Bạn bè.

| Trường hợp | DTO |
| --- | --- |
| PUBLIC, hoặc chính mình | Cơ bản + bio + chi tiết cho phép |
| FRIENDS, đã kết bạn | Cơ bản + bio + chi tiết cho phép |
| FRIENDS, chưa kết bạn | Cơ bản + bio theo chính sách hiện có |
| PRIVATE, người khác | Chỉ tên, avatar, username và metadata quan hệ/quyền |
| Chặn bất kỳ chiều, inactive, không tồn tại | 404 chung, không có dữ liệu hồ sơ |

Chi tiết gồm ngày sinh, giới tính, cover, địa điểm, website và whitelist profile
mở rộng. Không chọn/trả email, password hash, role hay phone_number. Route
frontend tự chuyển hồ sơ chính mình về `/profile`; endpoint vẫn dùng whitelist
này ngay cả khi GET self. Không đổi cách static `/uploads` phục vụ URL đã biết.

`withUserPair` và `readRelationship` tách vào `friend.helper.js`. Profile read
khóa cùng các row User theo thứ tự ID với send/accept/unfriend/block, kiểm tra
active, đọc quan hệ và trả DTO trong cùng transaction. GET status dùng chung
helper đọc. Mỗi response có quyền tại thời điểm đọc; thay đổi từ thiết bị khác
cần đọc lại, chưa có realtime. Cơ chế khóa serialize các cặp chung user, giống
giới hạn của `FRIEND_ACTIONS_FIX.md`.

Đã pass `client: node scripts/userProfileIntegration.cjs`: ba user tạm, guest/
identity/no-store, ba mức privacy/self, đúng field null/omitted, không có field
nhạy cảm, block hai chiều/inactive/missing, 3 vòng mỗi read/accept, read/unfriend,
read/block. Cleanup chỉ các account và quan hệ fixture của lần chạy.

Luồng giao diện và cách chạy kiểm thử: [Frontend user profile](../../client/docs/FRONTEND_USER_PROFILE.md).
