# Tin nhắn: hộp thư, lịch sử và gửi văn bản

> Thu hồi tin nhắn đã triển khai và nghiệm thu 2026-11-06; xem
> [FRONTEND_MESSAGE_RECALL.md](FRONTEND_MESSAGE_RECALL.md).

> Cập nhật 2026-11-05: các ca browser đã thực hiện và giới hạn còn lại được ghi
> trong [báo cáo nghiệm thu giao diện mới](FRONTEND_MESSAGES_ACCEPTANCE.md).
> Phần xác minh bên dưới giữ lịch sử của mốc triển khai ban đầu.

Tạo/mở chat từ Bạn bè và hồ sơ đã có ở `FRONTEND_DIRECT_CONVERSATIONS.md`;
task này giữ contract gửi/đọc/realtime của các phần trước.

Mốc realtime tiếp theo đã triển khai ở `FRONTEND_MESSAGE_REALTIME.md`: nhận tin
trực tiếp, tải bù và chỉ xác nhận tin thực sự hiển thị tại tab có focus. Các mô tả
dưới đây ghi lại phạm vi phần 1/2 trước mốc realtime.

Mốc 2026-11-04, nhánh `codex/frontend-message-send` từ `05eb217`.

## Phạm vi

`/messages` đọc danh sách hội thoại, preview/số chưa đọc. `/messages/:id` hiển thị
lịch sử, phân trang tin cũ, xác nhận đúng batch đã đọc và gửi TEXT trong hội thoại
DIRECT/GROUP đã có. Thứ tự/preview khi quay về hộp thư lấy lại từ API.

Composer có nhãn, số ký tự, validation 1–5.000 Unicode code points sau trim.
Enter gửi, Shift+Enter xuống dòng; bỏ qua Enter đang composition/IME hoặc modifier.
Khóa thao tác gửi trùng khi đang request. Tin chỉ xuất hiện và draft chỉ được xóa
sau khi DTO xác nhận đúng user/conversation/key/content. Nội dung hiển thị qua React.

`messageDrafts` giữ RAM riêng theo user/conversation qua navigation/lỗi auth tạm;
xóa khi guest/sign-out/login. Reload/đóng tab mất draft và key chưa xác nhận;
không lưu văn bản riêng tư vào localStorage. Request cũ/disposed không publish vào
view/tài khoản mới. Chỉ xóa draft khớp snapshot đã gửi, giữ phần nhập mới nếu có.

`messageSender` giữ một UUID cho mỗi lần gửi. Lỗi mạng/5xx/DTO chưa rõ giữ nguyên
payload, khóa chỉnh sửa và cho **Kiểm tra lại tin đã gửi**. Lookup tìm được thì
xác nhận; lookup trả null cho **Gửi lại cùng tin** với đúng key/payload cũ.
Không tự replay POST; lookup null không bị hiểu là bằng chứng chắc chắn chưa lưu.
Lỗi từ chối rõ 400/401/403/404 hoặc auth RETRY_REQUIRED giữ draft để sửa/gửi lại.
409/response không khớp vẫn giữ trạng thái chưa xác nhận.

Tin xác nhận merge theo message_id, giữ cursor và trang cũ; cuộn về tin vừa gửi.
Tải tin cũ giữ anchor; send/refresh/load-more được khóa phù hợp để tránh xung đột
cuộn. Người nhận cần Làm mới/mở lại để thấy tin mới trong task này.

## File chính

- `src/features/messages/MessageComposer.jsx`: form gửi/recovery.
- `messageSender.js`: validation, state gửi/kiểm tra/retry và vòng đời request.
- `messageDrafts.js`, `messageRuntime.js`: RAM/session isolation.
- `messageService.js`: HTTP adapter, kiểm tra DTO xác nhận.
- `MessagesPage.jsx`, `inboxReader.js`, `messages.css`: hội thoại và merge/scroll.
- API và migration: `docs/backend_docs/TEXT_MESSAGE_SEND_API.md` từ repo root.

## Kiểm tra đã chạy

- 206 client unit tests (9 mới): Unicode/IME, double submit, mất response,
  lookup null + retry cùng mã, known rejection, navigation/late response,
  session/account isolation, response mismatch, merge/dedup/cursor.
- ESLint và Vite production build pass.
- `test:messages:integration`, `test:inbox:integration`, `test:auth:integration`
  pass qua backend/PostgreSQL local thật; xem API doc cho các ca backend.
- Browser desktop 1280×900/mobile 390×844: login-return, đọc 30 tin đầu,
  tải thêm 30 tin giữ anchor offset -88px, gửi Enter/Shift+Enter nhiều dòng,
  gửi bằng nút, DIRECT/GROUP, draft riêng qua navigation, chặn rỗng/quá dài,
  cuộn tới tin gửi, reload chỉ một bản, inbox đúng preview/thứ tự.
- Đổi sang người nhận: draft rỗng, thấy tin gửi và reply; unread 37→21 sau khi
  chỉ tải batch mới nhất. Mobile form 335px trong viewport 390px, không tràn ngang.
  Không console warn/error; đã logout, reset viewport và dọn hai account fixture
  cùng hội thoại/tin/notification, giữ nguyên demo/AI.

Mất mạng và composition được mô phỏng ở unit/integration; chưa cắt mạng hoặc
dùng bộ gõ IME thật trong browser. Chưa có nhận realtime, tạo cuộc chat, typing,
read receipts của người nhận, gửi ảnh/tệp, sửa/thu hồi hoặc tìm kiếm tin nhắn.

Ảnh/PDF trong chat và tải tệp có quyền truy cập được mô tả tại [FRONTEND_MESSAGE_ATTACHMENTS.md](FRONTEND_MESSAGE_ATTACHMENTS.md).
