# Tạo hoặc mở hội thoại cá nhân

Mốc 2026-11-04, nhánh `codex/frontend-direct-conversations` từ `4d47bf1`.
Không có migration/dependency mới. Dùng endpoint tạo conversation hiện có:

```http
POST /api/v1/conversations
Authorization: Bearer <access-token>
Content-Type: application/json

{ "type": "DIRECT", "participant_id": "target-user-id" }
```

Actor lấy từ phiên đăng nhập; created_by/participant_ids/name trong body không
thay thế actor hoặc thêm người vào DIRECT. Hai account phải active, hai user tồn
tại, khác nhau và không block một trong hai chiều. Không bắt buộc là bạn bè;
privacy hồ sơ không tự biến thành chính sách cấm nhắn tin mới. Không sửa settings.

## Contract

Giữ HTTP 201 và DTO chi tiết hội thoại như API cũ cho cả tạo mới và
dùng lại; không dựa vào status để suy ra số hội thoại vừa tạo. `data.type` DIRECT,
`data.members` đúng hai user đã chọn, chỉ gồm user_id/full_name/avatar_url/role
member. Có conversation_id/name/avatar_url/created_at/updated_at, không email/
phone/account role/password. Thành công và lỗi trong controller có no-store.

- 400: self hoặc body không hợp lệ; 401: chưa đăng nhập.
- 404: user/account không tồn tại hoặc inactive (actor/target).
- 403: block một trong hai chiều, kể cả khi đã có cuộc chat trước đó.

Tạo mới chỉ tạo conversation và hai memberships, không tự gửi TEXT/SYSTEM,
không đánh dấu đọc/chấp nhận request hoặc tạo notification MESSAGE. Sau commit
phát một invalidation về các member để hộp thư hiện cuộc chat rỗng.
Dùng lại không thay updatedAt/cleared_at/read receipts/tin nhắn và không phát hint
tạo mới; frontend vào route vẫn đọc lại theo quyền hiện tại.

## Transaction và mọi writer DIRECT

`withUserPair(..., true)` khóa User theo thứ tự ID chung với block/unblock rồi
kiểm tra block trong transaction. `directConversation.helper.getOrCreateDirectLocked`
tìm DIRECT có **đúng hai membership rows**, gồm hai ID đó, khóa Conversation cũ
nếu có. GROUP và DIRECT có thành viên thứ ba/duplicate membership không được
nhận nhầm. Nếu có nhiều DIRECT legacy hợp lệ, chọn created_at cũ nhất rồi ID;
không xóa/gộp dữ liệu cũ. Nếu chưa có thì insert conversation + hai member và
đọc DTO cùng transaction. Thất bại rollback toàn bộ; hint chỉ sau commit.

Swipe match là writer DIRECT thứ hai trong repo, đã chuyển sang cùng pair lock
và helper **trong transaction match hiện tại**, không tạo nested transaction khóa
lại User. Match vẫn có SYSTEM message như contract cũ; touch updatedAt và phát
hint sau commit. Recheck block/duplicate swipe trong lock. Ghi SYSTEM lỗi rollback
swipe/match/conversation/members. UI hẹn hò không nằm trong task này.

Mọi API writer DIRECT hiện có dùng chung helper. Chưa có unique constraint theo
cặp trong DB; script/writer trực tiếp bỏ qua khóa có thể tạo duplicate. Không
backfill/cleanup legacy; listing dating legacy không được audit toàn bộ ở mốc này.

## Kiểm chứng

`client: npm.cmd run test:direct:integration` dùng API/PostgreSQL thật và fixture riêng:

- 24 create đồng thời cả hai chiều chỉ một DIRECT đúng cặp; bỏ qua GROUP và
  DIRECT ba member, DTO basic, không tự gửi/đọc, giữ timestamp/cleared/unread.
- Guest/self/missing/inactive hai phía, block hai chiều; block giữ pair lock trước
  create buộc request chờ rồi từ chối. Không có partial write.
- Realtime hint một lần; mất response rồi frontend retry dùng cùng cuộc chat.
- Lỗi insert member rollback, legacy duplicate được giữ và chọn ổn định.
- Match dùng lại canonical legacy; match/open đồng thời cùng một chat mới;
  SYSTEM lỗi rollback cả swipe/match/chat. Fixture dating và conversation đã dọn.

Hồi quy gửi tin, realtime, Bạn bè, hồ sơ và 5 unit message/socket pass local.
Browser nghiệm thu hai phiên desktop/mobile ở `client/docs/FRONTEND_DIRECT_CONVERSATIONS.md`.
