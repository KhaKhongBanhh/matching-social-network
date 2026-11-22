# Thu hồi tin nhắn trên giao diện Direct — 2026-11-06

Người dùng đã duyệt triển khai. Nhánh local `codex/message-recall` từ `51e921c`.
Backend contract: `docs/backend_docs/MESSAGE_RECALL_API.md` từ repo root.

## Hành vi

Menu ⋯ trên tin của mình (TEXT/IMAGE/FILE) có Thu hồi. Dialog xác nhận focus ở
Giữ tin nhắn; Escape hủy khi không busy. Menu clamped trong viewport, dùng được
với keyboard và mobile. Sau xác nhận thành công, thay bằng Tin nhắn đã được thu
hồi, unmount media/revoke object URL, ẩn read receipt và menu hành động.

Sender/recipient/các tab cập nhật qua recall hint + REST. Preview/unread inbox
lấy lại từ server. Không tạo tin SYSTEM hoặc đổi vị trí inbox vì recall tin cũ.

Mỗi user/conversation/message có state RAM riêng. Chống double click; khi kết quả
chưa rõ chỉ có Kiểm tra trạng thái. GET thấy chưa thu hồi cho xác nhận lại; POST
lặp an toàn. Rời trang abort request, giữ pending để kiểm tra khi quay lại. Logout
xóa RAM. Reload mất state RAM nhưng đọc lại trạng thái server; không tự replay.

ThreadReader kiểm tra ID đã tải theo batch 50 trước forward sync (kể cả khi
forward bị block), sau tải thêm trang cũ và khi focus/reconnect. Giữ cursor,
trang cũ, draft và anchor. Tombstone đã biết không bị GET cũ/POST ACK cũ ghi đè;
xóa content/attachments khỏi các row cache tương ứng. Lookup send đã recall vẫn
được xác nhận an toàn theo identity/key/type và DTO đã redacted.

## File chính

- MessageActions.jsx: menu/dialog, focus, trạng thái recovery (menu nay dùng chung
  với [chỉnh sửa tin nhắn](FRONTEND_MESSAGE_EDIT.md)).
- messageRecall.js, recallRuntime.js: state/mutation lifecycle và session isolation.
- threadReader.js: batch reconciliation, cache tombstone, giữ trang/scroll.
- messageService.js, messageRealtime.js: adapter DTO và hint recall.
- MessagesPage.jsx/messages.css: kết nối action, placeholder và responsive.
- scripts/messageRecallIntegration.cjs, tests/messageRecall.test.js.

## Kết quả xác minh

257/257 client unit (8 recall mới), 9/9 backend message/socket/media unit,
ESLint, production build, git diff --check pass. Mười integration pass:
recall, inbox, messages, media, realtime, receipts, typing, groups,
group-management và direct. Các race/lost-response/authorization được ghi ở API doc.

Browser hai phiên IAB + Edge, tài khoản fixture riêng, desktop 1280×900 và mobile
390×844:

| Ca | Kết quả |
| --- | --- |
| Hủy PDF recall | Focus Giữ tin nhắn; Escape giữ PDF nguyên, mở lại xác nhận được |
| Recall PDF/PNG | Người nhận đổi đúng bubble sang placeholder; link/image/receipt biến mất, preview inbox thay đổi. Mobile menu nằm trong viewport, không tràn ngang |
| Draft | Draft riêng của sender/recipient và GROUP giữ nguyên qua recall/đổi hội thoại |
| Recall tin trang cũ | Tải đủ 67 rows; thu hồi Tin cu QA 01 ở trang cũ vẫn cập nhật phía nhận. Anchor trước/sau cùng -4.203125px, giữ đủ 67 rows và draft |
| Group + lỗi mạng | Dừng API trước xác nhận: hiện chưa rõ kết quả và chỉ cho check. API chạy lại, check chưa recall → xác nhận lại → hai phía thành placeholder; draft còn nguyên |
| Reload | PDF/PNG vẫn placeholder, không attachment/receipt, không tràn ngang |
| Quyền UI | Người nhận không có menu trên tin sender. Quyền API được kiểm tra độc lập |

Đã logout/đóng tab fixture, reset viewport; giữ phiên mẫu. Baseline cuối trùng
trước: Account22/User20/Post25/Conversation15/Message30/MessageAttachment5/
Friendship20/Notification33. Private media fixture/harness tạm đã dọn. Hồi quy
DIRECT lộ thêm notification fixture còn sót; đã sửa cleanup, dọn đúng năm IDs
của lần chạy và chạy lại, baseline vẫn giữ nguyên.

## Giới hạn

- Bản sao người nhận đã tải về, nội dung đã thấy hoặc download đang chạy trước
  recall không thể bị xóa khỏi máy họ. Dữ liệu gốc/private file giữ server-side
  theo policy soft recall/idempotency hiện có, chưa có job xóa retention.
- Hint best-effort; missed hint hội tụ khi focus/reconnect. Không bảo đảm người
  nhận đang offline lập tức mất dữ liệu đã tải.
- UI dùng viewport trình duyệt; chưa thử IME/bàn phím ảo thiết bị thật. Mất mạng
  mô phỏng bằng dừng API local; lost committed response và stale late GET kiểm tra
  qua unit/integration. Không dùng DevTools thay quyền extension/hệ điều hành.
- DIRECT blocked không được recall theo policy ghi hiện có; đọc lịch sử/snapshot
  vẫn được. ADMIN không được recall tin người khác. SYSTEM không có action.
- Không thêm sửa tin hoặc message requests. Ưu tiên task kế tiếp: Hẹn hò theo
  chỉ dẫn người dùng; phần AI local vẫn là công việc riêng chưa tích hợp.

Ảnh tại visualization session: message-recall-mobile-confirm.png,
message-recall-mobile-result.png, message-recall-desktop-result.png.
Commit local, chưa push/merge/deploy.
