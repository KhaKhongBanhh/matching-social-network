# Thu hồi tin nhắn — 2026-11-06

Nhánh local `codex/message-recall` từ `51e921c`. Không migration/dependency mới.

## POST /api/v1/conversations/:id/messages/:messageId/recall

Bearer access token. Body không cần field. Người gọi phải là sender, account
active, còn membership và tin sau cleared_at. DIRECT áp dụng cùng policy ghi
với gửi tin: block hai chiều hoặc peer không hoạt động bị từ chối. Chỉ hỗ trợ
TEXT/IMAGE/FILE; SYSTEM không được thu hồi kể cả ADMIN. Không giới hạn tuổi tin.

200 trả `{ conversation_id, message_id, is_deleted: true }`. Gọi lặp trả cùng
kết quả, không tạo thêm hint/notification/SYSTEM message. Người khác cùng nhóm
cũng không được thu hồi thay sender. 400 cho loại không hỗ trợ, 403 cho sai sender
hoặc block, 404 cho không thấy tin trong đúng hội thoại/quyền, 401 cho guest.
Response no-store. Không chuyển hội thoại lên đầu inbox khi thu hồi tin cũ.

Transaction dùng withAccess: DIRECT khóa ordered User pair trước Conversation;
GROUP khóa Conversation. Đọc lại membership/active/cleared/sender dưới khóa.
Cập nhật is_deleted và redaction body notification liên quan cùng transaction;
rollback giữ trạng thái cũ. Gửi TEXT tạo notification dưới cùng cơ chế khóa để
side effect chạy muộn không ghi lại preview gốc sau recall.

Sau commit phát `conversation_changed` kind `recall` tới user rooms qua helper
hiện có. Payload chỉ có conversation_id/kind; notification có thể bị lỡ khi mất
kết nối, REST là nguồn xác nhận. Không phát lại khi POST lặp.

## GET /api/v1/conversations/:id/messages/recalled?message_ids=[...]

Một batch tối đa 50 IDs. Trả mảng IDs đã is_deleted trong batch, không trả nội
dung hoặc metadata tệp. Active/current membership, đúng conversation và sau
cleared_at được kiểm tra dưới Conversation lock. Nếu có ID không hợp lệ trong
phạm vi đọc, trả 404 cho cả batch. Sai JSON/giới hạn trả 400. Response no-store.
Read này theo policy lịch sử/tệp, vẫn dùng được khi DIRECT bị block; mutation
recall vẫn bị chặn theo policy ghi.

Client kiểm tra các ID đã tải, gồm cả trang lịch sử cũ, khi nhận hint, focus hoặc
reconnect. Forward cursor chỉ phát hiện tin mới, không đủ cho recall tin cũ.

## Dữ liệu và tương thích

- Dùng cờ is_deleted có sẵn. formatMessage luôn trả content=null, attachments=[]
  cho tin thu hồi. Media list/download đã loại is_deleted; request tải mới bị 404.
- Unread count loại tin đã thu hồi; preview tin cuối giữ tombstone, không lộ nội
  dung gốc. Receipts UI ẩn và read-status không phục vụ tin thu hồi.
- Giữ payload/fingerprint gốc trong DB và private file trên disk để giữ contract
  idempotency/retention; đây là soft recall, không phải xóa dữ liệu vật lý.
- Lookup/replay cùng send key có thể trả tombstone đã commit. Client chấp nhận
  khi đúng sender/conversation/key/type, nội dung null và không attachment.
- Bản sao đã tải, URL/blob bên ngoài ứng dụng hoặc download đã được cấp quyền
  trước commit không thể thu hồi. DTO/cache trên client chỉ được cập nhật khi
  nhận hint hoặc REST reconciliation; không phải thu hồi dữ liệu đã được nhìn thấy.

## Kiểm chứng

`client: npm.cmd run test:recall:integration` pass API/PostgreSQL/socket thật:
DIRECT/GROUP TEXT/PNG/PDF, tám concurrent POST chỉ một hint/user, quyền sender/
outsider/foreign/SYSTEM/left/cleared/inactive/block, unread/preview, download/list
bị chặn, lookup/send replay tombstone, atomic rollback, lost committed response,
notification chạy muộn và reconciliation tin cũ. Fixture notification/file/account
đều dọn theo IDs riêng. Hồi quy inbox/messages/media/realtime/receipts/typing/
groups/group-management/direct pass; DIRECT script được sửa cleanup notification.
