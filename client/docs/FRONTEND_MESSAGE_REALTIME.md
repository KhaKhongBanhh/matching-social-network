# Tin nhắn phần 3 — realtime

> Cập nhật 2026-11-05: các ca browser đã thực hiện và giới hạn còn lại được ghi
> trong [báo cáo nghiệm thu giao diện mới](FRONTEND_MESSAGES_ACCEPTANCE.md).
> Phần xác minh bên dưới giữ lịch sử của mốc triển khai ban đầu.

Mốc 2026-11-04, `codex/frontend-message-realtime` từ `3f71a81`.
Thêm duy nhất dependency trực tiếp `socket.io-client` 4.8.3, cập nhật lockfile;
backend cùng phiên bản. Không có migration mới.

## Vòng đời và đồng bộ

`MessageRealtimeProvider` trong AppLayout tạo một kết nối cho mỗi tab/phiên đã
đăng nhập. `session.openRealtime` giữ token trong auth callback nội bộ, dùng chung
refresh flight với HTTP. Logout/đổi user/checking/error đóng socket, bỏ generation
cũ; không có token getter hoặc token trong snapshot/storage/URL/log.

Socket chỉ báo `conversation_changed`. Route đăng ký listener trước đồng bộ;
connect/reconnect/focus/visible đều tải lại dữ liệu từ REST có kiểm tra quyền.
UI phân biệt đang kết nối/đồng bộ/đã kết nối/mất kết nối và cho thử lại. REST gửi
tin và Làm mới vẫn dùng được khi socket lỗi. Proxy `/socket.io` hỗ trợ WebSocket;
mặc định cùng origin. Nếu API/socket khác origin, cấu hình VITE_SOCKET_URL trong
môi trường frontend và CLIENT_URL ở backend phù hợp deployment.

`threadReader` serialize initial/older/forward reads, coalesce invalidation trong
lúc request đang chạy, tải hết các trang forward và dedup theo message_id.
Cursor forward chỉ lấy từ response server, không lấy ID từ POST vừa xác nhận,
tránh bỏ sót tin đến trước POST trong khoảng mất kết nối. Tin xác nhận qua REST
merge với socket sync mà không tạo bản sao; giữ draft/pending key của phần 2.
Anchor 400 rebase theo lịch sử đã clear; mất membership 404 xóa view cũ. Block
403 dừng live sync, giữ chính sách xem lịch sử cũ và draft.

Inbox âm thầm đọc lại tất cả trang đã tải khi có invalidation, cập nhật preview,
thứ tự và unread từ server, loại trùng và gộp event dồn. Không tự cộng/trừ count.
REST read chỉ phát hint khi thực sự tạo receipt mới, tránh echo loop giữa các tab.

`threadViewport` giữ DOM anchor khi tải cũ/nhận tin trong lúc đọc lịch sử; hiện
nút X tin mới. Gần cuối thì tự cuộn; chính mình gửi luôn cuộn tới tin xác nhận.
`visibleReads` chỉ ACK những tin của người khác giao với vùng đọc và viewport,
document visible **và có focus**; batch tối đa 50, dedup, lỗi cần thử lại rõ ràng.
Khi tab/cửa sổ ở nền không tự đọc. ACK đang gửi cho tin vừa thực sự xem vẫn có
thể hoàn tất sau khi chuyển tab, không bị coi là một lần đọc mới ở nền.

## Kiểm chứng

- 216/216 client tests: 10 mới cho catch-up nhiều trang, cursor không nhảy theo
  POST, invalidation trong khi sync, rebase/block/mất quyền, dispose/late response,
  read batching/retry, inbox trang đổi thứ tự, socket generation/expiry, shared
  refresh và DOM anchor/new-message action.
- Lint/build pass; 5 backend message/auth-socket tests pass.
- Realtime integration thật và hồi quy message-send/inbox/auth pass; xem
  `docs/backend_docs/MESSAGE_REALTIME_API.md` cho API và phạm vi backend.
- In-app browser hai tài khoản qua 127.0.0.1 và localhost (cookie/sessionStorage
  độc lập): DIRECT nhận tức thì, draft không mất, đọc cũ giữ anchor 17px và có
  nút 1 tin mới; tin ngoài vùng đọc có 0 receipt, vào vùng đọc mới xác nhận.
- Chrome: focus thực tế ở inbox thì receipt tin mới trong hội thoại nền = 0;
  đưa hội thoại/vùng đọc lên foreground thì = 1. Đã dùng native AX focus vì DOM
  automation có thể để cửa sổ/tab được chọn khác với giả định của lần kiểm tra.
- Desktop 1280×900/mobile 390×844: inbox preview/unread tự cập nhật; nhóm nhận và
  trả lời hai chiều không reload, một bản tin, giữ draft; tải lịch sử 30→60 giữ
  anchor -88px và không tràn ngang. Mobile không console warn/error.
- Đã logout/dọn hai browser account cùng conversation/message/notification,
  reset viewport/đóng tab kiểm thử và khôi phục đăng nhập demo; giữ nguyên dữ liệu
  demo/AI. Reconnect mất 75 tin/expiry kiểm tra bằng socket thật ở integration;
  chưa cắt mạng hệ điều hành trong browser.

## Giới hạn

Chưa tạo hội thoại, gửi media từ UI, typing, Đã xem của người nhận, push hoặc
durable outbox. Không lưu draft/key/cache riêng tư qua reload. Writer DB bên ngoài
service có thể cần focus/reconnect/Làm mới để được phản ánh. Access JWT vẫn
stateless; logout nơi khác không thu hồi tức thì socket trước TTL. Chưa triển khai
production/multi-node Socket.IO adapter. Unread mới theo tin thực sự hiện trong
vùng đọc thay cho việc đánh dấu toàn bộ batch vừa tải ở phần 1/2.
