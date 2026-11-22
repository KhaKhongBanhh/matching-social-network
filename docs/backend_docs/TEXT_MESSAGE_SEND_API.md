# Gửi tin nhắn văn bản

Phần realtime sau mốc này được mô tả ở `MESSAGE_REALTIME_API.md`, gồm socket
authentication/lifetime, invalidation và forward sync. Contract gửi TEXT giữ nguyên.

Triển khai local ngày 2026-11-04. Áp dụng migration
`20260011_message_send_keys.js` **trước khi chạy backend mới**. Migration thêm
`conversation.messages.client_message_id` nullable varchar(36), unique index
`(conversation_id, sender_id, client_message_id)`. Giữ nguyên toàn bộ tin cũ;
NULL không xung đột. Không có dependency mới.

## REST

`POST /api/v1/conversations/:id/messages` cần access token và JSON:

```json
{ "content": "Chào bạn", "client_message_id": "7980f606-590e-49d4-a0f7-d26ede0e99be" }
```

Nội dung phải là string, trim hai đầu, từ 1 đến 5.000 Unicode code points;
giữ newline ở giữa. Key là UUID v4, được chuẩn hóa lowercase. Sender lấy từ
phiên đăng nhập; type luôn TEXT. `type` khác TEXT bị từ chối. Các field định danh
khác từ body không thay thế sender hoặc conversation trong URL.

- 201: tạo mới; 200: cùng key/sender/conversation và nội dung đã được lưu.
- 400: nội dung/key/type không hợp lệ; 401: chưa đăng nhập.
- 404: hội thoại thiếu hoặc người gọi không là thành viên.
- 403: DIRECT bị chặn một trong hai chiều.
- 409: cùng key đã được dùng cho nội dung khác; không ghi đè tin cũ.

`data` là Message DTO hiện có, thêm `conversation_id` và `client_message_id`.
Response gửi/tra cứu dùng `Cache-Control: no-store`.

`GET /api/v1/conversations/:id/messages/by-client-id/:clientId` chỉ tra key của
**chính người gọi** trong hội thoại. Có tin trả DTO; chưa có trả rõ `data: null`.
Membership và block được kiểm tra lại. Không tìm thấy chưa chứng minh POST trước
đã kết thúc: mọi retry vẫn phải dùng **cùng key và cùng nội dung**. Key không phải
chứng cứ quyền truy cập. Lookup có thể tìm lại tin của mình sau clear-chat vì
clear chỉ ẩn lịch sử theo người dùng, không xóa bản ghi chống trùng.

## Transaction và tương thích socket

`TextMessageService` dùng chung cho REST và socket `send_message`. DIRECT khóa
User theo thứ tự ID giống block/unblock, sau đó khóa Conversation; kiểm tra lại
membership/block trong transaction. GROUP khóa Conversation. Insert message và
touch updatedAt cùng commit; lỗi touch rollback cả tin. Dùng instance.save vì
Sequelize 6 bỏ qua static update chỉ chứa timestamp.

Emit `new_message` và tạo notification chỉ sau commit, chỉ khi có insert mới;
lỗi side effect không làm request báo thất bại sau khi đã lưu. Không có durable
outbox nên side effects vẫn best-effort nếu process chết sau commit.

Socket TEXT cũ có thể bỏ key và giữ callback `{ success: true, data }` /
`{ error }`. Client socket cũ không có key không được bảo đảm chống replay.
Socket không còn cho giả type SYSTEM/media qua đường gửi TEXT; upload vẫn dùng
endpoint media hiện có. Không thêm socket client vào frontend ở task này.

## Kiểm chứng

- `npm.cmd run test:messages:unit` trong server: validation, Unicode, socket legacy.
- `npm.cmd run test:messages:integration` trong client: REST/API/DB thật qua Vite;
  tám POST đồng thời cùng key, unique DB khi bypass service, xung đột nội dung,
  tách key theo sender/conversation, một notification, block hai chiều, rollback
  cưỡng bức, lost-response frontend reconciliation, adapter socket legacy,
  thứ tự/preview hộp thư và lịch sử. Fixture riêng được dọn sau chạy.
- Hồi quy `test:inbox:integration` và `test:auth:integration` pass local.

Backend đọc lịch sử, media và các socket typing/read cũ vẫn có giới hạn bảo vệ
riêng; task này không coi việc sửa gửi TEXT là audit toàn bộ module conversation.
