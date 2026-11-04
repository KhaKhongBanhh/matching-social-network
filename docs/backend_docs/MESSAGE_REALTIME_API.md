# Tin nhắn realtime và đồng bộ chiều mới

Mốc 2026-11-04, từ `3f71a81`. Không có migration mới; giữ migration key gửi tin
của phần 2. Gửi tin và xác nhận đã đọc tiếp tục dùng REST.

## Socket authentication và invalidation

Handshake nhận access token qua `auth.token`. Server chỉ nhận HS256, kiểm tra
accountId/userId/exp, account active và user thuộc account; role lấy lại từ DB.
Socket tự ngắt tại expiry, phát `session_expired` trước khi đóng; packet sau
expiry bị chặn. `connect_error.data.code` là TOKEN_EXPIRED hoặc AUTH_INVALID.
Không truyền token trong URL hay log. Logout tại client đóng socket ngay; thu hồi
refresh session ở nơi khác vẫn tuân theo giới hạn access JWT stateless đến TTL.

Server tự join room `user:<verifiedUserId>`. Frontend mới không join toàn bộ room
conversation và không render DTO từ sự kiện legacy `new_message`.

```json
{ "conversation_id": "conversation-id", "kind": "messages" }
```

`conversation_changed` chỉ chứa ID và kind, gửi sau commit:

- messages: TEXT mới, media hoặc SYSTEM; gửi tới các member hiện tại. DIRECT
  đang block không phát invalidation tin mới.
- read: gửi về mọi kết nối của chính người đọc, chỉ khi có receipt mới; POST
  read lặp không tạo vòng lặp sự kiện.
- reset: clear-chat của chính người dùng.
- access: reject cuộc chat hoặc block/unblock. Với block/unblock ID là null,
  client kiểm tra lại các view đang mở qua API.

TEXT retry cùng key không phát thêm sự kiện. Emit vẫn best-effort sau commit;
focus/reconnect tải DB bù, chưa có durable outbox. Writer trực tiếp vào DB không
tự tạo invalidation. Legacy typing/read đã được kiểm tra membership/block trước
thao tác; legacy read dùng chung REST service và kiểm tra ID thuộc hội thoại.
Đây không phải audit toàn bộ module call/notification hoặc room legacy.

## Forward sync qua REST

`GET /api/v1/conversations/:id/messages?sync=1&after=<message_id>&limit=30`

`after` cũng tự chọn chế độ sync nếu thiếu sync=1. Không dùng cùng cursor tin cũ.
Thiếu after và sync=1 trả từ đầu lịch sử còn được phép xem, theo chiều ASC.
Mỗi trang tối đa 50. Cursor so sánh tuple `(created_at, message_id)` trong DB,
giữ độ chính xác timestamp và tie-break ID. DTO như lịch sử, thêm meta:

```json
{ "has_more": false, "next_after": "last-returned-or-input-id", "cleared_at": null }
```

Trang rỗng giữ next_after bằng after đầu vào (hoặc null khi chưa có mốc).
Trả `Cache-Control: no-store`. Actor lấy từ access token. Dùng chung ordered User
locks và Conversation lock với gửi TEXT; kiểm tra member/account active/block
trong transaction. Non-member/missing trả 404, DIRECT block trả 403, anchor
foreign/đã clear trả 400 để client rebase. API lịch sử cũ vẫn giữ chính sách xem
cũ sau block; client không ngầm coi block là xóa lịch sử đã lưu.

## Verification local

- `server: npm.cmd run test:messages:unit`: 5/5, gồm JWT/claims/identity/role/lifetime.
- `client: npm.cmd run test:realtime:integration`: Socket.IO WebSocket thật qua
  Vite proxy và PostgreSQL; DIRECT/GROUP, outsider không nhận hint, 75 tin trùng
  timestamp sau disconnect, cursor/dedup/REST race, read đồng bộ cùng user không
  loop, block/unblock, clear/rebase, mất member, token 3 giây hết hạn rồi refresh/
  reconnect, logout và inactive account. Fixture riêng được dọn.
- Hồi quy gửi tin, inbox và auth pass. Một lượt auth bị gián đoạn bởi nodemon
  restart lúc sửa source; chạy lại sau khi backend ổn định đã pass toàn bộ.
- Browser hai origin độc lập trong in-app browser, Chrome kiểm tra focus/tab nền,
  desktop/mobile. Chi tiết `client/docs/FRONTEND_MESSAGE_REALTIME.md`.
