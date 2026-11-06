# PROJECT STATUS — Matching Social Network

Cập nhật **2026-11-06**. Đã triển khai và nghiệm thu **lọc khoảng cách trong Hẹn hò**. Người dùng tự chọn khu vực, bật lọc theo bán kính và xem khoảng cách ước tính trong Khám phá. Kiểm thử API, giao diện desktop/mobile và bản build local đều đạt.
Đây là trạng thái workspace local, không phải xác nhận code đã được đẩy lên GitHub.

## Môi trường đã dựng lại 2026-11-05

Người dùng đã duyệt dựng DB mới từ khung/mẫu của nhóm, giữ source local với các
feature đã làm. Container `msn_postgres`, PostgreSQL 16-alpine, port 5433, volume
mới `matching-social-network-rebuild-20261105_postgres_data`. Volume này thuộc
Compose project `matching-social-network-rebuild-20261105`, dùng docker-compose.yml
hiện có, không sửa cấu hình source. Lệnh bật lại từ thư mục repo:
`docker compose -p matching-social-network-rebuild-20261105 up -d postgres`.

Đã chạy đủ 14 migrations trên DB rỗng, xác nhận 9 schema và các unique index
message_send/group_creation/read_receipt. Nhập cả 6 file SQL mock của nhóm trong
một transaction, xác nhận 22 account/20 user, 20 friendship, 25 post/20 comment,
15 conversation/30 message, 25 notification. Đây là dữ liệu mẫu mới, không phải
khôi phục dữ liệu phát sinh trong DB cũ. Chưa xác định được kho DB cũ trước đó.
Không chạy reset/prune/xóa volume hoặc sửa ml/CSV.

Docker trước đó kẹt resource-saver/pause và lỗi DNS pull. Đã dừng riêng Docker
Desktop, terminate đúng distro docker-desktop, sao lưu runtime run thêm tại
C:/Users/asus/AppData/Local/Docker/run.codex-backup-20261105-rebuild và khởi động
lại. Tải image postgres:16-alpine thành công sau khi thử lại kết nối registry.
PostgreSQL healthy, Vite :5173 HTTP 200, API qua /api/health trả OK. Backend chạy
node index.js với NODE_ENV=test (tắt SQL debug), không đổi .env hoặc secrets.

Browser Use đã mở được login, đăng nhập tài khoản mẫu của nhóm, chuyển /feed và
thấy bài mẫu; /messages hiển thị hội thoại, nhóm và Đã kết nối trực tiếp. Giữ tab
đăng nhập này cho người dùng. Ảnh xác nhận ở visualization session:
`restored-environment-inbox.png`. Đây là smoke test môi trường, chưa thay thế
checklist nghiệm thu desktop/mobile chi tiết của các feature đã ghi phía dưới.
Group-management integration chạy lại trên DB mới pass, dọn đúng fixture; giữ
nguyên toàn bộ seed. Lượt dựng môi trường chỉ cập nhật PROJECT_STATUS, không thay
mã nguồn hoặc kéo/ghi đè nhánh Git của nhóm. Chưa push/merge/deploy.

## Lịch sử chẩn đoán trước khi dựng lại 2026-11-05

Browser Use đã liệt kê được IAB/Chrome/Edge, không còn lỗi disabled. IAB mở trang
local bị timeout webview attach; tab cũ còn ERR_CONNECTION_REFUSED. Chưa xác nhận
đã nghiệm thu trực quan tính năng nào trong lượt kiểm tra này.

Vite được chạy lại tại 127.0.0.1:5173, HTTP 200. Backend :3000 chưa chạy vì DB
chưa truy cập được. Docker ban đầu dừng, khởi động lỗi OTel stale socket
userAnalyticsOtlpHttp.sock. Đã dừng tiến trình lỗi, chuyển riêng thư mục runtime
C:/Users/asus/AppData/Local/Docker/run thành hai bản sao lưu trong cùng thư mục:
run.codex-backup-20261105-browser-check và run.codex-backup-20261105-browser-check-2.
Không chạy reset/prune hoặc compose tạo DB mới trong lượt này.

Engine có lúc trả version 28.0.1 nhưng docker ps/volume ls không thấy tài nguyên,
sau đó lại mất pipe dockerDesktopLinuxEngine. Chưa xác nhận được kho dữ liệu DB cũ.
Start-Process thường/Wait và native launch đều chưa giữ được Docker hoạt động;
native launch báo không có targetable window. Cần mở Docker Desktop thủ công,
xác nhận engine ổn định và tìm đúng volume/container msn_postgres trước khi chạy
backend. Không thay source ứng dụng hay dữ liệu AI trong lượt kiểm tra.

Kiểm tra tiếp sau ảnh Docker Desktop: engine đã phản hồi ổn định version 28.0.1,
context desktop-linux và default đều không có container; containers=0/images=0,
volume ls và compose ls -a rỗng. UI đang mở Compose app cũ báo không còn chạy.
Ổ docker_data.vhdx hiện có tại AppData/Local/Docker/wsl/disk (~1.25 GB). Chưa xác
định vì sao tài nguyên cũ không xuất hiện hoặc vị trí bản sao lưu DB. Chưa tạo DB
mới để thay thế. Backend/nghiệm thu vẫn chờ xác minh kho dữ liệu cũ.

## 1. Mục tiêu & Tech Stack

Ứng dụng mạng xã hội kết hợp hẹn hò: người dùng xây dựng hồ sơ, chia sẻ bài viết,
kết bạn, nhắn tin và tìm người phù hợp. Tên giao diện tạm là **Gần**.

| Phần | Công nghệ đang dùng |
| --- | --- |
| Frontend | React 19, JavaScript/JSX, Vite 8, React Router 7, CSS thuần, SVG icons |
| State/API frontend | React Context, useSyncExternalStore, fetch, AbortController, FormData, socket.io-client 4.8.3; chưa dùng Redux hoặc thư viện UI |
| Backend | Node.js, Express 5, Sequelize 6, PostgreSQL, Socket.IO; JWT, cookie-parser, bcryptjs, Multer, sharp 0.35.5, Nodemailer |
| Development | Docker Compose PostgreSQL 16; DB localhost:5433, API :3000, Vite :5173 |
| AI thử nghiệm riêng | Python, pandas/NumPy, scikit-learn, XGBoost; artifacts/report trong ml/, chưa nối backend |
| Kiểm tra frontend | ESLint, Node test runner, Vite production build, HTTP integration, Chrome/in-app browser desktop và mobile |

## Mốc hiện tại — Lọc khoảng cách Hẹn hò

Hồ sơ Hẹn hò có khu vực tùy chọn. Mục **Bạn muốn gặp ai?** có công tắc
lọc bán kính mặc định tắt và bán kính từ 1 đến 500 km. Khi bật, Khám phá lọc
theo khoảng cách đường thẳng giữa hai điểm đại diện, cùng tuổi và giới tính.
Ứng viên thiếu khu vực bị loại khi lọc. Gỡ khu vực đồng thời tắt lọc.
Thẻ Khám phá hiển thị khoảng cách làm tròn hoặc Cùng khu vực khi có đủ dữ liệu.
Vị trí đến từ lựa chọn cấp tỉnh, thành và không có dữ liệu GPS. Hồ sơ
người khác không trả mã khu vực hoặc tọa độ.

Danh mục trong `server/modules/dating/helpers/datingRegions.js` lấy điểm
đại diện từ Open Admin Data (CC BY 4.0), với mã tỉnh, thành theo Quyết định
19/2025/QĐ-TTg. API `GET /v1/dating/regions` trả mã và tên. Migration
`20260017_dating_region_filter.js` đã chạy local. Xác nhận 20 hồ sơ cũ có
khu vực rỗng và 20 cấu hình cũ có công tắc tắt sau migration.

266 kiểm thử client, lint/build, integration dating/direct đều đạt. Browser
desktop 1280×900 xác nhận chọn khu vực, bật lọc 50 km và nhận trạng thái rỗng.
Mobile viewport 390×844 hiển thị hồ sơ Bắc Ninh ở khoảng 56 km khi tăng bán
kính lên 60 km. Tắt lọc vẫn giữ sau tải lại. Đã dọn bốn hồ sơ thử, xác nhận
số liệu DB khớp trước nghiệm thu và API health 200. Nhánh local
`codex/dating-distance` từ `6be6541`, chưa push/merge/deploy.

## Mốc trước — Thích nổi bật

Khám phá có nút **Thích nổi bật** và xác nhận khi gửi thành công. Đã thích bạn
hiện nhãn có biểu tượng riêng cho lượt `SUPER`. Danh sách vẫn theo thứ tự lượt
mới nhất. Người nhận chọn Thích lại để tương hợp hoặc Bỏ qua. Dùng cơ chế
kiểm tra lựa chọn sau mất phản hồi và quy tắc hủy tương hợp đã có.

API lượt thích đến bổ sung `like_direction` cho người nhận. Dùng schema hiện
có. Không cần migration. Kiểm thử dating/direct xác nhận gửi lặp chỉ lưu một
lượt, quyền xem nhãn, thứ tự giữa lượt thường và nổi bật, thích lại, bỏ qua,
và không tạo lại tương hợp đã hủy. 266 client tests, lint/build pass.
Vite và API local trả 200. Giao diện tại `client/src/features/dating/`.
Nhánh local `codex/dating-super-like` từ `1fc7264`.

Nghiệm thu Browser Use trên desktop 1280×900 và mobile 390×844 bằng hai phiên
đăng nhập thử. Desktop thấy nút và xác nhận gửi. Mobile thấy nhãn, bỏ qua
một hồ sơ và thích lại hồ sơ còn lại, sau đó mở đúng hội thoại tương hợp.
Đã dọn dữ liệu thử và đối chiếu số lượng bản ghi trước và sau.

## Mốc trước — Hủy tương hợp

Mục Tương hợp có menu **⋯ → Hủy tương hợp**. Hộp xác nhận giải thích tác động
theo loại hội thoại. Hủy gỡ cặp ở cả hai phía và loại khỏi Khám phá/Đã thích
bạn. API DELETE trả cùng trạng thái khi thử lại. Hủy, tương hợp, mở DIRECT và
gửi tin dùng cùng khóa cặp người dùng. Socket phát tín hiệu đổi trạng thái sau
khi ghi DB, có đối chiếu lại khi kết nối hoặc focus.

Migration `20260016_dating_conversation_origin.js` thêm cột nullable
`conversation.conversations.dating_match_id` và index unique. Đã áp dụng trên
DB local. Khi Hẹn hò tạo DIRECT mới, lưu match ID. DIRECT đã có từ trước không
đổi nguồn. Hội thoại tạo trước migration chưa có dữ liệu nguồn gốc nên giữ quyền
hiện tại. Không suy đoán nguồn từ nội dung tin hoặc mốc thời gian.

Chat có nguồn Hẹn hò đã hủy giữ lịch sử đọc, tệp cũ và trạng thái đọc. Máy chủ
chặn gửi TEXT, tệp, chỉnh sửa, thu hồi, typing và khởi tạo cuộc gọi. Mở lại qua
đường dẫn cũ hoặc nút chat thông thường vẫn chỉ đọc. Chat có nguồn độc lập tiếp
tục theo quyền hiện tại. Dữ liệu nằm trong `server/modules/dating/`,
`server/modules/conversation/` và giao diện ở `client/src/features/dating/`,
`client/src/features/messages/`.

Kiểm thử local pass 266 client tests, 9 backend message tests, lint/build và
8 integration (dating, direct, send, media, edit, recall, receipts, typing).
Hai tài khoản thử xác nhận hộp hủy và Quay lại ở desktop, danh sách hai bên
được cập nhật, tab chat đang mở ở mobile viewport chuyển sang chỉ đọc qua
socket và tin cũ vẫn hiển thị. Mất phản hồi kiểm tra bằng API retry, chưa cắt
mạng trên browser. Đã dọn dữ liệu thử. Local còn 22 account, 20 user, 15 hội
thoại cũ, 30 tin, 5 tệp, 33 thông báo, 10 tương hợp và 27 lượt swipe thuộc
tài khoản mẫu. API qua Vite trả 200. Nhánh local `codex/dating-unmatch` từ `bc1172b`, chưa
push/merge/deploy.

## Mốc trước — Hẹn hò bản đầu

Người dùng chọn luồng Facebook Dating làm mẫu cho Gần và duyệt triển khai.
Route `/dating` có hồ sơ opt-in, giới thiệu, tối đa 6 ảnh/video lưu trên hồ sơ
(UI tải ảnh), chọn ảnh chính, tạm ẩn/bật lại, bộ lọc tuổi và giới tính. Ba mục
**Khám phá**, **Đã thích bạn** và **Tương hợp** dùng thanh icon chung của Gần.
Thích hai chiều mở hộp tương hợp. Nút Nhắn tin từ hộp thoại hoặc danh sách mở
DIRECT chuẩn, dùng lại hội thoại cũ và tạo khi tương hợp seed chưa có hội thoại.
Thông báo DATING_MATCH dẫn tới danh sách Tương hợp.

Backend kiểm tra ngày sinh đủ 18, tài khoản hoạt động, opt-in và chặn hai chiều.
Hồ sơ công khai trong Hẹn hò trả tuổi, không trả ngày sinh hay bộ lọc cá nhân.
Ảnh tải lên trong `/uploads/dating` được đọc qua API có xác thực và kiểm tra
quyền; URL ảnh mẫu ngoài máy chủ vẫn theo nhà cung cấp. Danh sách lượt thích
đến phân trang theo lượt mới nhất. Cùng lựa chọn gửi lại trả kết quả cũ;
`GET /dating/swipe/:userId` giúp đối chiếu sau mất phản hồi. Cùng khóa cặp người
dùng với DIRECT để tránh trùng match/hội thoại/tin hệ thống. Preview ở API
tương hợp tôn trọng cleared_at, bỏ tin đã thu hồi. Dùng schema, unique index và
dữ liệu mẫu hiện có, không cần migration hoặc reset DB trong mốc này.

Browser local dùng hai phiên đăng nhập riêng trong IAB, viewport 1280×900 và
390×844. Đã tạo hồ sơ, tải/đọc ảnh, lọc ứng viên, tạm ẩn/bật lại, Thích, Thích
lại, thấy hộp tương hợp, mở cùng hội thoại từ hai phía và mở mục Tương hợp từ
thông báo. Ca cạnh tranh, truy vấn trạng thái sau gửi, phân trang lượt thích,
quyền ảnh, tài khoản dưới 18/không hoạt động, chặn hai chiều và cleared_at đã
được kiểm tra qua integration. Chưa thử thiết bị thật hoặc cắt mạng ở browser.
Danh sách có Làm mới để thấy lượt đến khi đang mở trang.

266 client tests, 9 backend message tests, lint/build và integration dating,
direct, media đã pass. Dữ liệu thử đã dọn về baseline: 22 account, 20 user, 15 hội
thoại, 30 tin, 33 thông báo, 20 hồ sơ Hẹn hò, 20 preferences, 20 media,
25 lượt swipe và 10 tương hợp. API/Vite/DB local hoạt động. Mã thay đổi ở
`client/src/features/dating/` và `server/modules/dating/`. Nhánh local
`codex/dating-mvp` từ `ff7b103`, chưa push/merge/deploy.

## Mốc trước — chỉnh sửa tin nhắn

Nhánh local `codex/message-edit` từ `ca1c90f`. Chỉ người gửi còn quyền ghi sửa
được tin TEXT trong lịch sử chat cá nhân/nhóm. Hộp sửa có Lưu/Hủy, 1–5.000 ký tự
Unicode; cập nhật nhãn Đã chỉnh sửa, giữ giờ gửi, vị trí hộp thư, unread/receipt.
Không thêm tin/thông báo mới; chỉ cập nhật preview thông báo đã có. Hai tab sửa
cùng lúc dùng phiên bản để tránh ghi đè; bản nháp giữ lại và người dùng chọn tiếp
tục với bản mới. Tin đã thu hồi không thể sửa lại. Chưa push/merge/deploy.

Migration `20260015_message_edit_metadata.js` thêm phiên bản, thời điểm sửa và
hash gửi ban đầu trên `Message`. Đã áp dụng trên DB local, đủ 15 migrations.
Checksum các trường có sẵn của 30 tin giống trước/sau migration
(`cac3163e988ba851790d52be2beac72a`); không reset dữ liệu. Hash giữ retry theo
khóa gửi cũ trả về tin đã sửa thay vì tạo trùng. `messageEdit.service.js` lưu
có kiểm phiên bản trong transaction chung với thu hồi; `messageState.service.js`
cấp trạng thái theo ID/phiên bản cho cả tin ở trang lịch sử cũ. UI nằm trong
`client/src/features/messages/` (`MessageActions.jsx`, `MessageEdit.jsx`,
`threadReader.js`, runtime bản nháp). Tài liệu `client/docs/FRONTEND_MESSAGE_EDIT.md`
và `docs/backend_docs/MESSAGE_EDIT_API.md`.

Hai tài khoản trên IAB/Edge xác nhận cập nhật trực tiếp hai bên và preview hộp
thư, hủy/giới hạn nội dung, lịch sử 65 tin giữ điểm cuộn và nháp khi sửa tin cũ,
hai tab xử lý xung đột và thu hồi khi đang sửa, sửa tin nhóm tồn tại qua tải lại.
Viewport 1280×900 và 390×844. Ca mất phản hồi/retry đã pass unit/integration;
chưa mô phỏng ngắt mạng qua browser và chưa thử điện thoại thật. Integration
đã chạy edit, recall, inbox, send, media, realtime, receipts, typing, tạo và quản
lý nhóm, direct. API :3000 và Vite :5173 trả HTTP 200 trong lượt kiểm thử.
Dữ liệu thử đã dọn; xác nhận về 22 account, 20 user, 25 post, 15 hội thoại,
30 tin, 5 tệp, 20 friendship, 33 thông báo. `ml/` và CSV của nhóm giữ riêng.

## Mốc trước — thu hồi tin nhắn

Người dùng duyệt plan và yêu cầu thực hiện, đồng thời hỏi khi nào đến Hẹn hò.
Đã chốt ưu tiên chuyển sang lên plan Hẹn hò ngay sau hoàn tất task này, chưa tự
triển khai Hẹn hò/AI trước khi duyệt phạm vi. Nhánh `codex/message-recall` từ
`51e921c`. API doc: `docs/backend_docs/MESSAGE_RECALL_API.md`; frontend/QA doc:
`client/docs/FRONTEND_MESSAGE_RECALL.md`.

POST /conversations/:id/messages/:messageId/recall dùng is_deleted sẵn có, không
migration/dependency. Active sender + current membership, tin sau cleared_at,
TEXT/IMAGE/FILE; SYSTEM và tin người khác không được thu hồi kể cả ADMIN. DIRECT
kế thừa policy ghi (block/peer inactive từ chối). Khóa ordered User pair rồi
Conversation như send, GROUP chung Conversation lock với leave. Repeated POST
200 cùng tombstone, chỉ hint đầu tiên sau commit, không thêm SYSTEM/reorder.
Notification body được redact cùng transaction; send notification serialize
qua cùng lock để side effect trễ không khôi phục preview. Payload gốc/fingerprint/
private file giữ server-side theo soft recall/idempotency; DTO null content,
attachments=[], media list/download loại tin recall; unread không đếm tombstone.

GET messages/recalled batch tối đa 50 ID, kiểm tra đầy đủ phạm vi/membership/
active/cleared, trả IDs đã recall. Read theo policy history nên vẫn dùng được khi
DIRECT bị block. Client thực hiện cho mọi trang đã tải khi hint/focus/reconnect,
trước forward sync và sau load-more; cache tombstone monotonic chặn late GET/ACK
khôi phục nội dung, giữ cursor/trang/draft/anchor. Send lookup/replay tombstone
được xác nhận đúng identity/key/type, không kẹt uncertain.

UI menu ⋯ trên tin mình → Thu hồi → dialog, focus Giữ tin nhắn, Escape hủy khi
không busy. State recall RAM theo user/thread/message, logout xóa. Mất response
khóa POST và yêu cầu Kiểm tra trạng thái trước khi xác nhận lại; abort khi rời
trang vẫn giữ pending. Thành công unmount media/revoke blob, ẩn read receipt và
menu; hai phía/tabs nhận hint recall và REST xác minh, inbox tự sync.

257/257 client unit (8 mới), 9/9 backend unit, mười integration recall/inbox/
messages/media/realtime/receipts/typing/groups/group-management/direct pass.
Recall integration kiểm tra tám POST đồng thời chỉ một hint/user, DIRECT/GROUP
TEXT/PNG/PDF, tải/list bị chặn, permission foreign/outsider/SYSTEM/cleared/left/
inactive/block, rollback, lost committed response, delayed notification race,
lookup/replay và loaded-old reconciliation. Lint/build/diff check pass. DIRECT
integration được sửa dọn Notification theo fixture IDs; đã dọn đúng năm record
của lần chạy phát hiện và rerun pass, không dọn orphan cũ ngoài baseline.

Browser IAB + Edge, 1280×900 và 390×844: hủy/confirm PDF, PNG, TEXT cũ và GROUP;
preview/placeholder/tệp/receipt/menu đúng sau realtime và reload. Giữ 67 rows đã
tải và anchor phía nhận -4.203125px trước/sau recall tin trang cũ; draft sender/
recipient/group còn nguyên. Mobile menu/dialog trong viewport. Dừng API trước
confirm → chưa rõ kết quả → restart API → check chưa recall → confirm lại thành
công. API hiện chạy node index.js/NODE_ENV=test (exec session 99184), healthy.
Đã logout/đóng tab thử, reset viewport và giữ phiên mẫu. Ảnh ở visualization:
message-recall-mobile-confirm.png, message-recall-mobile-result.png,
message-recall-desktop-result.png.

Baseline cuối khớp Account22/User20/Post25/Conversation15/Message30/
MessageAttachment5/Friendship20/Notification33; private file fixture và harness
đã dọn. Không đổi ml/CSV. Giới hạn: đã tải/in-flight blob/download và nội dung
đã thấy không thể thu hồi; offline recipient hội tụ khi resume, không tức thì;
chưa thử IME/bàn phím ảo thiết bị thật, cắt mạng OS hoặc response loss sau commit
bằng UI (unit/integration đã kiểm tra). Mốc tiếp sau đã bổ sung sửa tin TEXT;
message requests vẫn hoãn.
Commit local với message `feat(messages): recall sent messages across clients`;
chưa push/merge/deploy.

## Mốc trước — nghiệm thu Tin nhắn trên giao diện mới

Plan đã được người dùng duyệt. Nhánh local `codex/messages-ui-acceptance` từ
`d8d5941`. Báo cáo chi tiết: `client/docs/FRONTEND_MESSAGES_ACCEPTANCE.md`;
bảy tài liệu message cũ có note dẫn tới báo cáo, giữ nguyên lịch sử triển khai.

Browser IAB + Edge có cookie/session độc lập, dùng ba account fixture riêng và
thêm tab cùng account. Desktop 1280×900, mobile 390×844. Đã kiểm tra gửi TEXT hai
chiều/Unicode/nhiều dòng, Enter/Shift+Enter, bản nháp theo hội thoại, khóa quá dài,
chọn/gỡ/preview PNG/PDF, lỗi TXT, gửi ảnh/PDF DIRECT và PNG GROUP, reload một bản,
ảnh lazy load khi vào vùng đọc. PDF tải được, SHA-256 khớp file gốc. Unread
18→19→18 khi nhận rồi đọc; sender thấy Đã xem. DIRECT/GROUP typing và roster
1 người đã xem = đúng peer. Phân trang 30→60 giữ anchor sai lệch <1px; nhận bốn
tin khi đọc cũ không kéo xuống, nút tin mới về đúng đáy.

Tạo nhóm ba người qua UI, validation một người, đổi tên realtime giữ draft;
ADMIN cuối phải chọn successor; dialog mobile 358px/viewport390, focus Ở lại,
Escape giữ bảng thông tin. ADMIN chuyển quyền/rời qua UI hai lần; cả hai tab actor
về inbox, nhóm biến mất. ADMIN mới đổi tên được. URL cũ của người rời không còn
composer. Người cuối rời qua API fixture xác nhận zero member và giữ lịch sử.

Tạm dừng đúng API local để test offline; tin chờ giữ payload/khóa chỉnh sửa.
Khởi động lại bằng node index.js với NODE_ENV=test (session exec 58780); socket
kết nối lại nhưng không replay POST. Kiểm tra rồi Gửi lại cùng tin tạo đúng một
bản. API hiện healthy, frontend/DB không bị reset. Không sửa code sản phẩm trong
lượt này vì các ca chức năng đã pass.

Phát hiện bảy integration cũ còn notification của fixture sau cleanup Account.
Bổ sung Notification.destroy theo recipient IDs của chính fixtures ở messages,
media, realtime, groups, receipts, typing, group-management. Đã chạy lại bảy
integration sau sửa; toàn bộ pass, không còn phát sinh dư notification. 249/249
client unit, 9/9 backend message/socket/media unit, ESLint, Vite build và git diff
--check pass. Dọn đúng 34 notification và ba friendship của lượt thử đầu bằng
UUID/marker đã xác minh, giữ toàn bộ bản ghi cũ ngoài baseline.

Baseline trước/sau cuối: Account22/User20/Post25/Conversation15/Message30/
MessageAttachment5/Friendship20/Notification33. Ba private file UI fixture và
harness/PDF/TXT tạm/PDF tải xuống đã dọn; integration tự dọn các fixture còn lại.
Đã logout/đóng tab thử, reset hai viewport, giữ nguyên phiên mẫu Nguyen Van Nam
ở 127.0.0.1. Ảnh: messages-acceptance-mobile.png, messages-acceptance-group.png,
messages-acceptance-transfer.png trong visualization session.

Giới hạn: viewport chưa phải thiết bị/bàn phím ảo/IME thật; Edge automation chọn
file bị yêu cầu quyền file URL, đã giữ nguyên quyền và dùng IAB để upload, Edge
nhận ảnh/tải PDF. Download event của công cụ timeout nhưng file thực tải thành
công, đã xác minh hash. API restart thay cho cắt mạng OS; mất response sau commit
và các race sâu xác minh bằng integration. Last member leave bằng API, hai lần
ADMIN transfer/leave bằng UI. Không mở lại Message requests đang hoãn, không thêm
sửa/thu hồi/gọi thoại/video. Commit local với message
`test(messages): verify redesigned inbox and clean fixture notifications`;
chưa push/merge/deploy, giữ nguyên ml/CSV.

## Mốc trước — thống nhất thanh điều hướng chỉ có icon

Người dùng chọn phương án icon gọn trên toàn ứng dụng và đã duyệt triển khai.
Nhánh local `codex/unified-icon-navigation` từ `4e7a098`. Đưa quy tắc sidebar từ
messages.css về App.css chung: rail desktop 80px, cùng logo/khoảng cách/icon,
màu active tím. Tooltip tên xuất hiện khi hover hoặc focus bằng bàn phím;
aria-label giữ tên cho trình đọc màn hình. Trang cá nhân dùng NavLink để active
đúng trên desktop/mobile; giữ lối vào chẩn đoán API dạng icon ở môi trường DEV.
Bỏ nội dung trang trí/chữ dài trong rail. Không thêm dependency hoặc API.

Ở <=760px, mọi trang AppLayout dùng thanh icon cố định dưới, có safe-area và
khoảng đệm để không che nội dung. Riêng màn hình chat giữ hành vi đã duyệt: ẩn
thanh dưới để dành chỗ cho hội thoại và dùng nút quay lại. Message-specific CSS
chỉ còn chiều cao/topbar/footer và bố cục inbox/chat, không còn bản sidebar riêng.
Sửa min-width body theo chiều rộng khả dụng để không tràn ngang khi viewport
320px có scrollbar desktop. Không đổi backend/schema hay dữ liệu mẫu/AI/CSV.

Kiểm tra: ESLint, Vite production build, git diff --check pass. Không thêm hoặc
chạy lại unit/integration cho lượt chỉnh layout này; 249 tests và hai integration
ở mốc Tin nhắn trước là kết quả trước đó. Browser 1440×900: Bảng tin, Tin nhắn,
Bạn bè cùng rail 80px và tọa độ icon 110/176/242/308/374px; active đổi đúng route,
nhãn Bảng tin hiển thị khi focus bằng Tab và nhãn Bạn bè khi hover. Chuyển từ
Tin nhắn về Bảng tin vẫn giữ rail chung sau khi CSS lazy load đã tải.
390×844: Bạn bè có nav dưới cao 60px và khoảng đệm nội dung; Cá nhân active đúng.
320×740: Profile không tràn ngang sau sửa min-width; inbox có app-body 680px +
nav 60px, mở DIRECT thì nav ẩn và composer đáy 740px. Đây là kiểm tra viewport
trình duyệt, chưa thay cho kiểm tra thiết bị thật. Đã reset viewport, giữ tab
Bảng tin cho người dùng. Ảnh: unified-sidebar-desktop.png và unified-sidebar-mobile.png
trong visualization session. Commit local với message
`feat(frontend): unify icon navigation across app pages`; chưa push/merge/deploy.

## Mốc trước — giao diện Tin nhắn theo hướng Instagram Direct

Người dùng đã duyệt bố cục rồi yêu cầu triển khai. Nhánh local
`codex/instagram-direct-ui` kế thừa `c88165d` trên group-management. Desktop có
rail điều hướng 80px, danh sách hội thoại và khung chat song song; màn hình chưa
chọn hội thoại có CTA sang Tìm người. Danh sách có avatar, preview/thời gian gọn,
chấm chưa đọc, trạng thái đang chọn, tìm theo tên trong các hội thoại đã tải và
lọc Chưa đọc; giữ nút tải thêm/sync/retry. Search này không phải API tìm toàn bộ
lịch sử/hội thoại. Nút Soạn tin dẫn đến luồng bạn bè/Tìm người hiện có.

Chat có header avatar/tên, bong bóng tím cho tin mình gửi, avatar người gửi,
nhãn Đã xem, SYSTEM căn giữa, thanh nhập bo tròn tự tăng chiều cao (tối đa 120px),
emoji hoạt động và nút chọn ảnh/PDF. Giữ giới hạn tệp/Unicode, pending/check/retry,
RAM draft, typing, receipts, scroll anchor và lịch sử từ service hiện có. Thông tin
hội thoại mở bảng bên phải; thành viên/đổi tên/rời nhóm dùng GroupManagement cũ.
Escape trong dialog rời nhóm chỉ đóng dialog, không đóng cả bảng thông tin;
Escape của bảng thông tin và emoji trả focus về nút/ô nhập phù hợp. Không thêm
nút gọi thoại/video khi chưa có chức năng.

Ở <=760px, inbox dùng thanh điều hướng dưới; mở hội thoại hiển thị riêng chat
với nút quay lại, không có topbar/footer chiếm chỗ. AppLayout chỉ thu gọn bố cục
khi ở /messages; các trang khác giữ bố cục chung. Thay đổi nằm ở AppLayout.jsx,
Icon.jsx và features/messages/{MessagesPage.jsx,MessageComposer.jsx,messages.css}.
Không sửa backend/schema/migration/dependency hay dữ liệu AI/CSV.

Kiểm tra lại: 249/249 client tests, ESLint, Vite production build và git diff
--check pass. test:messages:integration và test:group-management:integration pass
trên API/DB/socket local, dọn fixture của từng script. Browser với DB mẫu:
1440×900/1024×768, 390×844/320×740 không tràn ngang, composer đúng đáy viewport;
inbox tìm Hoa/lọc chưa đọc, mở DIRECT/GROUP, hiển thị Đã xem, xem thành viên,
đóng bảng/Escape, chèn emoji/clear draft, chọn preview và gỡ PNG, mở form tạo nhóm
pass. Thử mở dialog Rời nhóm và Escape xác nhận bảng thông tin còn mở, không thực
hiện rời/đổi tên nhóm mẫu. Không phát hiện console warn/error trong lượt kiểm tra.
Ảnh nghiệm thu trong visualization session: instagram-direct-desktop.png và
instagram-direct-mobile.png. Đã reset viewport và giữ tab cho người dùng.

Giới hạn nghiệm thu: lượt UI này không gửi tin/tệp mới, không chạy hai phiên để
xác minh lại typing/nhận tin, chưa kiểm tra bàn phím ảo thiết bị thật. Các hành vi
backend này có kiểm thử hồi quy; checklist browser đầy đủ của các mốc trước vẫn
còn. Đã lưu thay đổi bằng commit local với message
`feat(frontend): redesign messaging with a direct inbox layout`; chưa push/merge/deploy.

## Mốc trước — đổi tên và rời nhóm

Nhánh `codex/group-management` từ `332cbf5`. Trong Thành viên nhóm có ADMIN đổi
tên với Lưu/Hủy, thành viên rời nhóm qua dialog xác nhận. ADMIN cuối phải chuyển
quyền cho member active nếu còn người khác. ADMIN role inactive vẫn được tính là
ADMIN hiện hữu. Người cuối rời giữ nhóm/lịch sử/tệp, không xuất hiện trong inbox.
Tên 1–255 Unicode sau trim/NFC. Backend khóa Conversation, đọc lại role/membership,
CAS tên qua expected_name, đổi tên đã đúng không thêm SYSTEM. SYSTEM/rename/transfer/
remove membership cùng transaction. Không migration/dependency mới.

RAM draft/uncertain theo user/group, không tự replay, GET xác minh trước ghi tiếp.
Group hint tải lại metadata; left hint dọn draft/typing/blob qua unmount,
đi về inbox ở mọi tab actor. Bỏ lỡ hint thì REST sync focus/reconnect phát hiện 404.
Metadata refresh chỉ cập nhật chi tiết, giữ lịch sử và scroll. Legacy room actor bị
socketsLeave, join_conversations xác nhận quyền/join dưới lock chung để chống
snapshot membership cũ. REST send/history/media/receipt và typing chặn thành viên
đã rời. File đã tải/blob giữ bên ngoài app không thể thu hồi.

249 client tests, lint/build pass. Integration bốn account/DB/socket thật: ADMIN/
outsider, concurrent rename/CAS/dedup, lost-response rename/leave, hai tab left,
last ADMIN transfer, empty group retained, hai ADMIN rename/leave đồng thời,
send-vs-leave, rollback chuyển quyền và thu hồi REST/legacy room/rejoin/typing pass.
Realtime/read-status/group creation hồi quy pass. Fixture đã dọn. Browser Use
vẫn disabled, dialog/focus và desktop/mobile còn chờ. Chi tiết
`client/docs/FRONTEND_GROUP_MANAGEMENT.md`. Backend commit local `fc393ba`,
frontend commit riêng với message `feat(frontend): manage group names and membership exit`. Chưa push/merge/deploy.
Yêu cầu nhắn tin vẫn hoãn theo chỉ dẫn người dùng.

## Mốc trước — Đang nhập

Nhánh `codex/typing-indicators` từ `c44de47`. Composer phát typing khi gõ thật
trong tab visible/focus, throttle 1.5 giây, stop sau 3 giây hoặc clear/send/blur/
đổi visibility/rời trang. Sự kiện volatile không buffer offline, reconnect không
replay. Server một lease/socket/hội thoại, throttle 1 giây, TTL 5 giây, dọn khi
stop/disconnect. Revision chống kết quả async cũ. Multi-tab gộp theo user/lease.

Xác minh actor qua withAccess; recipient phải còn membership/account active và
không block actor hai chiều, cả GROUP. Gửi user rooms đã lọc thay cho conversation
room cũ. Payload không có nội dung/metadata riêng tư, chỉ ID và lease/TTL. DIRECT
hiện Đang nhập, GROUP tối đa hai tên và số còn lại từ roster. Slot chiều cao ổn
định, không thay draft/cuộn/lịch sử/ACK/receipt. Trạng thái cũ mất tối đa 5 giây
khi stop bị mất hoặc quyền đổi. Không migration/dependency mới.

244 client tests (5 typing mới), 9 backend tests, lint/build pass. Typing integration
bốn account/năm socket thật: DIRECT/GROUP, multi-tab/throttle, spoof/outsider/block/
member removal/inactive, TTL/disconnect/offline-no-replay pass. Realtime/read-status/
group creation hồi quy pass. Fixture đã dọn. Browser Use vẫn disabled, UI typing
và checklist các task trước còn chờ desktop/mobile. Chi tiết
`client/docs/FRONTEND_TYPING.md`. Backend commit local `d6abd6c`, frontend commit
riêng với message `feat(frontend): show scoped typing indicators`. Chưa push/merge/deploy.
Yêu cầu nhắn tin vẫn được hoãn theo chỉ dẫn người dùng.

## Mốc trước — trạng thái Đã xem

Nhánh `codex/message-read-status` từ `7fbdd2a`. DIRECT hiển thị Đã xem cho tin
mình gửi, GROUP có count và danh sách tên. Chỉ đếm current active members, loại
sender, tối đa 50 tên/tin và hiển thị số còn lại cho nhóm legacy lớn. GET read-status
batch tối đa 50 ID, chỉ tin mình gửi còn xem được theo membership/cleared/recall,
DIRECT chặn block/inactive. DTO basic, no-store. Reader riêng batch/abort/stale/
retry, slot nhãn có chiều cao, không làm thay history version/draft/ACK.

ACK kiểm tra actor active; migration `20260014_unique_read_receipts.js` đã chạy
local, giữ receipt sớm nhất khi gộp row legacy trùng và thêm unique(message,user).
Hint receipts sau commit tới sender còn là thành viên, chặn DIRECT blocked,
REST là nguồn xác nhận. Giữ hint read cho cùng user và luồng viewport/focus hiện có.
MessagesPage lazy-loaded, bundle chính 477.89 kB, build không cảnh báo chunk lớn.

239 client tests, 9 backend tests, lint/build pass. Integration bốn user/DB/socket
thật: 12 ACK đồng thời một row/hint, DIRECT/GROUP, scoped batch/outsider/foreign/
clear/recall/block/inactive/departed member, reconnect khôi phục 0→1 pass. TEXT,
realtime, group creation hồi quy pass. Fixture đã dọn. Browser Use vẫn disabled,
chưa nghiệm thu trực quan nhãn hoặc desktop/mobile. Chi tiết
`client/docs/FRONTEND_READ_STATUS.md`. Backend commit local `918e3bc`, frontend
commit riêng với message `feat(frontend): show live message read status`. Chưa push/merge/deploy.
Yêu cầu nhắn tin được hoãn theo chỉ dẫn người dùng, chưa triển khai.

## Mốc trước — tạo nhóm chat

Nhánh `codex/group-chat-creation` từ `a9de388`. `/messages/new` chọn 2–49 bạn bè,
đặt tên tùy chọn, tìm/phân trang, xem/bỏ chọn. Nhóm có danh sách thành viên/vai trò.
RAM draft theo user, chống bấm lặp, mất response giữ payload/key để thử lại, abort
và bỏ kết quả cũ khi đổi trang/phiên. Trang được lazy load.
Backend khóa User theo thứ tự chung với block/DIRECT, xác nhận active/block với
người tạo, tạo nhóm và membership trong transaction, creator ADMIN. Mã UUID theo
creator + fingerprint tên/tập ID chống trùng, khác payload trả 409. Legacy bỏ key
vẫn hoạt động nhưng retry không được chống trùng. API giữ policy cho phép nonfriend
hợp lệ, UI chỉ chọn Bạn bè. Hint realtime chỉ sau commit, một lần cho nhóm mới.
Migration `20260013_group_creation_keys.js` đã áp dụng DB local.

235 client tests, lint/build pass. Group integration thật với bốn account: 12 tạo
đồng thời một nhóm/hint, key owner scope, conflict, reordered IDs, size/duplicate,
inactive/block, lost-response sau commit, ba user gửi TEXT/ảnh, outsider denial,
rollback membership pass. DIRECT/dating race, media và realtime hồi quy pass.
Đã dọn fixture. Browser Use vẫn disabled, chưa nghiệm thu desktop/mobile nhóm,
media hoặc checklist search/notifications/timeline/post-detail. Chi tiết
`client/docs/FRONTEND_GROUP_CREATION.md`. Backend commit local `1c1e428`, frontend
commit riêng với message `feat(frontend): create group chats from inbox`. Chưa push/merge/deploy.

## Mốc trước — ảnh/tệp và nghiệm thu giao diện

Nhánh `codex/chat-attachments` từ `2afc7f9`. Backend commit local `26b5bb4`.
Frontend lưu riêng với message `feat(frontend): compose and download private chat attachments`.
Chưa push/merge/deploy. Task ảnh/tệp đã hoàn thành code và
kiểm thử tự động, browser còn chờ. Composer chọn/gỡ/preview JPEG/PNG/WebP/PDF,
5 tệp × 10 MiB, caption tùy chọn, RAM draft, lookup/retry cùng client_message_id.
Private storage ngoài static root; legacy local messages chặn URL công khai và
đọc qua API xác thực. Quyền tải gồm active account/membership/message chưa
thu hồi/sau cleared_at. Block chặn gửi và giữ quyền đọc lịch sử hiện có.
Migration `20260012_message_media_fingerprint.js` đã chạy local. Hash payload
phát hiện reuse key khác caption/byte/tên/thứ tự/MIME. Rollback chỉ dọn file khi
DB xác nhận không còn chủ, outcome COMMIT không rõ thì hoãn cleanup.

230 client tests, 9 backend tests, lint/build pass. Media integration pass 8
request đồng thời một tin/tệp, một WebSocket hint, PDF, guest/outsider/inactive,
clear/recall/list, legacy encoded/case/dot/space, GROUP removal, block/history,
rollback cleanup, mất response sau commit/lookup và retry. Hồi quy TEXT/realtime/search/notifications/user-profile
và timeline pass ngày 2026-11-05. Fixture mỗi script đã dọn.

Task tiếp theo đã bắt đầu là nghiệm thu search/notifications/timeline/post-detail.
Phần API/hồi quy đã pass. Browser Use vẫn báo disabled, kênh Windows báo
`Computer Use app approval timed out`. Người dùng đã trả lời sẽ bật Browser Use,
đang chờ công cụ truy cập được để nghiệm thu desktop/mobile cả hai task.
Chưa có screenshot mới. Chi tiết `client/docs/FRONTEND_MESSAGE_ATTACHMENTS.md`.

## 2. Chức năng đã hoàn thành (Done)

Các mục dưới đây đã được kiểm tra trong quá trình phát triển frontend local:

- **Thu hồi tin nhắn (2026-11-06).** Menu/confirm TEXT/ảnh/PDF, sender-only,
  active/current membership, realtime và catch-up mọi trang cũ, ẩn tệp/Đã xem,
  preview/unread, pending recovery. 257 client + 9 backend tests, mười integration,
  browser hai phiên desktop/mobile pass; soft recall/retention/giới hạn trong
  FRONTEND_MESSAGE_RECALL.md và MESSAGE_RECALL_API.md.

- **Nghiệm thu Tin nhắn sau redesign (2026-11-05).** Hai phiên browser, TEXT,
  PNG/PDF, typing/Đã xem/unread, draft/anchor/tin mới, GROUP create/rename/transfer/
  leave/multi-tab và offline/retry đã qua các ca ghi ở báo cáo nghiệm thu. Sửa
  notification cleanup của bảy integration, chạy lại pass và đối chiếu baseline.
  Chi tiết/giới hạn ở `client/docs/FRONTEND_MESSAGES_ACCEPTANCE.md`.

- **Thanh điều hướng chỉ có icon thống nhất (2026-11-05).** AppLayout dùng chung
  rail 80px/tooltip/active cho desktop và thanh icon dưới trên mobile; không còn
  CSS sidebar riêng cho Tin nhắn. Browser chuyển trang/kích thước và lint/build
  pass; giữ màn hình chat mobile toàn chiều cao.

- **Giao diện Tin nhắn theo hướng Instagram Direct (2026-11-05).** Desktop có
  rail/inbox/chat song song, mobile chuyển riêng danh sách/chat; tìm tên/lọc chưa
  đọc, bong bóng tím, composer gọn/emoji/tệp và bảng thông tin hội thoại. Giữ các
  service và luồng xác nhận gửi/quản lý nhóm hiện có. Browser bốn viewport,
  249 tests, lint/build và hồi quy gửi tin/quản lý nhóm pass; giới hạn UI được ghi
  rõ ở mốc hiện tại phía trên.

- **Tin nhắn phần 4 — bắt đầu chat cá nhân.** Nút Nhắn tin trên thẻ Bạn bè/lời
  mời/Tìm người và hồ sơ thành viên; inbox rỗng có link sang Tìm người. Chỉ điều
  hướng sau DTO xác nhận DIRECT đúng hai user; loading/chống bấm trùng/lỗi/retry,
  abort và bỏ kết quả cũ khi rời trang/đổi phiên. Backend cùng pair lock/helper cho
  nút Nhắn tin và match hẹn hò, chỉ tạo khi chưa có, giữ history/draft/cleared/read
  khi mở lại. 24 request hai chiều/match-open race/rollback pass; browser tạo từ
  inbox rỗng, gửi/nhận, mở lại cùng ID, PRIVATE, stale inactive/retry và mobile pass.

- **Tin nhắn phần 3 — realtime.** Một socket/tab/phiên, auth nội bộ và dùng chung
  refresh với HTTP; ngắt khi logout/đổi user/JWT hết hạn. Invalidation tối thiểu
  sau commit, REST forward sync tải hết trang và dedup/merge với gửi tin; inbox
  tự đồng bộ preview/thứ tự/unread. Giữ anchor khi đọc cũ, nút tin mới; chỉ ACK
  tin giao vùng đọc/viewport ở tab visible và có focus. Integration thật tải bù
  75 tin trùng timestamp, token expiry/reconnect, block/membership và read giữa
  hai kết nối cùng user pass. Browser hai tài khoản, Chrome nền/foreground và
  mobile đã nghiệm thu; không migration mới.

- **Tin nhắn phần 1 + 2.** Hộp thư cá nhân/nhóm, preview/số chưa đọc; đọc và tải thêm lịch sử, xác nhận đúng batch. Gửi TEXT 1–5.000 Unicode code points, Enter/Shift+Enter, draft RAM riêng user/hội thoại, chỉ xóa sau xác nhận. REST/socket dùng chung service; UUID + unique DB chống trùng, tra cứu/retry cùng mã sau mất response. Browser desktop/mobile đã nghiệm thu gửi, draft, cuộn, reload và unread; unit/API integration pass.

- **Tìm kiếm (code/API đã kiểm thử, browser còn chờ):** form và hai tab Mọi người/
  Bài viết, query/tab trên URL, phân trang/dedup/retry, điều hướng hồ sơ/chi tiết
  và quay lại query. Contract chỉ giữ basic identity, request cũ bị hủy khi đổi
  user/query/tab. 193 unit tests, lint/build và search integration pass.

- **Thông báo (code/API đã kiểm thử, UI browser còn chờ):** danh sách Tất cả/
  Chưa đọc, phân trang, trạng thái rỗng/lỗi/thử lại, mark-one/all, badge chuông
  chung store theo tài khoản và điều hướng nội bộ. 186 unit tests, lint/build,
  integration local pass; chưa realtime/push/cài đặt/xóa thông báo.

- **Nền frontend:** layout desktop/mobile, sidebar/header/footer, routing theo URL,
  trang 404, title/focus khi chuyển trang, các component Brand/Icon/Button/Avatar.
- **Kết nối API:** proxy `/api` và `/uploads`; trang development kiểm tra health;
  transport xử lý JSON/FormData, query, lỗi HTTP/network, timeout và hủy request.
- **Đăng nhập:** form validation, lỗi mật khẩu, loading, chặn submit trùng,
  thông tin tài khoản thật từ `/account/me`, menu đăng xuất và route guard.
  Frontend xóa phiên ở trình duyệt; backend hiện thu hồi đúng refresh session.
  Ca replay cookie trước logout đã trả 401 trong kiểm thử thật (trước fix trả 200).
- **Vòng đời phiên:** access token trong bộ nhớ, restore bằng HttpOnly cookie,
  refresh dùng chung cho request hết hạn, kiểm tra lại danh tính, hủy request cũ
  khi logout. Không tự gửi lại POST khi refresh hoặc khi mất mạng.
- **Refresh token v2:** sid riêng mỗi login, jti mới mỗi lần phát, hash SHA-256 toàn
  token, verify HS256/claims/expiry. Một row cho mỗi phiên; rotate digest/expiry
  trong transaction có khóa account, cookie chỉ phát sau commit. Logout bằng cookie
  cũ vẫn đóng được phiên đã rotate; logout-all/settings dùng cùng cơ chế khóa.
  Replay token cũ trả 401 và thu hồi cả phiên đó, không ảnh hưởng phiên khác.
- **Quản lý phiên backend:** nhận đúng một phiên hiện tại bằng sid/digest, thu hồi
  đúng phiên khác hoặc tất cả phiên khác; cookie không hợp lệ không được dùng để
  revoke hàng loạt. Legacy JWT/bcrypt không được refresh/upgrade và không hiển thị
  trong danh sách phiên active; không cần schema migration hay xóa dữ liệu tài khoản.
- **Trang cá nhân:** dữ liệu thật, sửa họ tên/bio/nơi sống/website/ngày sinh/giới tính,
  validation/Lưu/Hủy và thông báo; chỉ gửi field thay đổi, clear tùy chọn bằng null.
  Đồng bộ tên ngay với session/header; GET/refresh cũ không ghi đè tên vừa lưu.
  Draft RAM theo user giữ qua navigation/lỗi phiên tạm, xóa khi logout/guest;
  ghi chưa rõ kết quả cần GET xác nhận trước khi gửi tiếp. Email/username chỉ đọc.
- **Avatar/ảnh bìa:** Đổi → chọn JPEG/PNG/WebP tối đa 5 MiB → preview → Lưu/Hủy;
  gỡ có xác nhận, trở về chữ viết tắt/placeholder. API trả URL WebP sau giải mã,
  xoay EXIF và crop giữa; giới hạn 20 MP/10.000 px, không phóng to ảnh nhỏ. Avatar
  tối đa 512×512, cover 1600×600; ảnh được phục vụ công khai qua `/uploads`.
  Upload/remove khóa row user; rollback dọn ảnh mới, commit rồi mới gỡ ảnh cũ đúng
  user/slot. Đồng bộ session/header/composer và avatar/tên ở bài/bình luận của mình.
  Draft File trong RAM theo user/slot; lỗi giữ lựa chọn, ghi chưa rõ kết quả cần
  GET xác nhận, không tự replay PUT/DELETE. Dialog có focus, hỗ trợ desktop/mobile.
- **Thông tin thêm và sở thích:** xem/sửa học vấn, công việc, tình trạng mối quan
  hệ, số điện thoại tùy chọn; sở thích dạng thẻ với Thêm/Enter/gỡ, tối đa 10×40 ký
  tự, chuẩn hóa NFC/whitespace và chống trùng không phân biệt hoa/thường. Lưu/Hủy,
  lỗi cạnh field, clear text thành null/sở thích thành []; chỉ gửi field thay đổi,
  không tự cắt dữ liệu legacy. Đồng bộ session.profile sau xác nhận đúng user;
  revision riêng ngăn GET/refresh cũ ghi đè. Draft RAM gồm cả sở thích chưa thêm,
  giữ qua navigation/lỗi tạm, hủy request cũ/không replay khi kết quả chưa rõ.
  API xem profile người khác không trả phone; không đổi privacy settings hiện có.
- **Bạn bè:** `/friends?tab=friends|received|sent|search` có danh sách, lọc tên/sắp
  xếp/phân trang 12 mục, lời mời đã nhận/đã gửi, tìm người theo tên/username. Gửi,
  chấp nhận/từ chối/hủy lời mời; hủy kết bạn có dialog Giữ lại/focus/Escape. Có
  loading/rỗng/không có kết quả/lỗi/thử lại và avatar/fallback/trạng thái.
  GET status trước ghi, kiểm tra ID lời mời/quan hệ cũ, chống gửi trùng, chỉ cập
  nhật sau xác nhận. Ghi chưa rõ cần GET; cờ RAM giữ qua navigation/lỗi phiên tạm,
  xóa khi kết thúc phiên. Request cũ không ghi đè hoặc publish sang user khác.
- **Backend quan hệ:** serialize send/accept/reject/cancel/unfriend/block/unblock
  và GET status bằng khóa User theo thứ tự ID trong transaction; đọc lại quyền/
  PENDING/block, không tạo duplicate mới qua service, notification sau commit.
  Bài FRIENDS-only được phép sau accept và 404 sau unfriend; quay từ Bạn bè về
  feed tạo store mới/tải lại quyền từ server theo lifecycle hiện có.
- **Hồ sơ thành viên:** `/users/:userId` mở từ tên/avatar ở Bạn bè, Tìm người,
  bài viết và bình luận. Đăng nhập xong quay lại URL hồ sơ hợp lệ; ID của mình
  chuyển về `/profile`. Trang chỉ đọc hiển thị theo quyền PUBLIC/FRIENDS/PRIVATE;
  email/phone không trả về, block hai chiều/inactive/missing dùng 404 chung.
  Các thao tác quan hệ dùng chung với Bạn bè và tải lại quyền sau xác nhận.
  Không giữ chi tiết cũ lúc làm mới hoặc khi quyền chưa xác nhận.
- **Bảng tin thật:** lấy bài từ backend, trạng thái loading/rỗng/lỗi/thử lại,
  làm mới, phân trang cursor và loại ID trùng khi tải thêm.
- **Đăng bài:** chữ hoặc ảnh hoặc cả hai; quyền Công khai/Bạn bè/Chỉ mình tôi;
  giới hạn 10.000 ký tự, 10 ảnh, 10 MB/ảnh; preview/gỡ ảnh; chống gửi trùng.
  Chỉ thêm bài vào danh sách và xóa draft sau khi API xác nhận thành công.
- **LIKE:** thích/bỏ thích, khóa khi đang gửi, dùng số đếm từ server; nếu kết quả
  ghi không rõ do lỗi mạng thì yêu cầu đọc lại trạng thái trước lần toggle kế tiếp.
- **Tách dữ liệu theo tài khoản:** feed cache theo user; draft chỉ nằm trong RAM,
  giữ qua lỗi phiên tạm thời và xóa khi logout/phiên kết thúc/đăng nhập lại.
- **Bình luận:** mở/thu gọn dưới bài, tải theo yêu cầu, phân trang bình luận gốc và
  trả lời riêng; avatar/tên/nội dung/thời gian; mới nhất trước cho bình luận gốc,
  cũ nhất trước cho trả lời. Nút Thích và Bình luận nằm cạnh nhau trong cùng hàng
  thao tác trên desktop/mobile; panel bình luận mở bên dưới hàng này.
- **Gửi và trả lời:** chọn/hủy đích trả lời, tối đa hai cấp, nội dung 1–2.000 ký tự
  Unicode sau trim, chống gửi trùng; chỉ xóa draft khi server xác nhận. Draft riêng
  theo user + bài; lỗi mạng giữ nội dung và không tự gửi lại POST.
- **Đồng bộ comment/feed:** lấy tổng bình luận từ bài (gồm replies), nút thử lại
  khi đồng bộ lỗi; bài mất quyền/đã xóa được bỏ và không xuất hiện lại từ request
  feed cũ. Request cũ bị hủy khi rời trang/đổi tài khoản.
- **Backend comment actions:** xóa mềm cả gốc và replies trong transaction; serialize
  create/edit/delete/LIKE theo bài, kiểm tra quyền và parent còn hoạt động. Có GET
  một comment để xác nhận trạng thái sau lỗi mạng. Integration local thật đã pass
  cả rollback, quyền user/friend/block và thao tác đồng thời.
- **Frontend comment actions:** menu dấu ba chấm cho chủ comment, sửa tại chỗ với
  Lưu/Hủy và validation, dialog xác nhận xóa có cảnh báo cả hội thoại. Root/reply có
  Thích/Đã thích + số đếm cạnh Trả lời. Editor giữ draft khi lỗi; mutation chưa rõ
  kết quả bị khóa đến khi GET xác nhận. Sau xóa đồng bộ danh sách và tổng server.
- **Sửa/xóa bài của mình:** menu góc phải card, dialog sửa có sẵn chữ/quyền/media;
  gỡ/giữ lại media cũ, thêm/preview/gỡ ảnh mới. Validation tổng tối đa 10 media,
  10 MB/ảnh mới và 10.000 Unicode code points. Chỉ cập nhật card/xóa draft sau API
  xác nhận; Hủy giữ nguyên bản đã lưu. Xóa có dialog focus Giữ lại, bỏ card và draft
  bình luận sau thành công, không bị feed response cũ khôi phục lại.
- **An toàn khi sửa:** draft RAM theo user/bài, giữ nội dung/File khi lỗi và qua
  rời trang/kiểm tra phiên tạm thời. Upload chưa rõ kết quả cần “Tải bản đã lưu”
  trước khi ghi tiếp; có thông báo bỏ thay đổi/ảnh mới chưa xác nhận khi reload.
- **Backend post actions:** update/delete khóa row bài trong transaction, đọc lại
  quyền/trạng thái/media, chặn vượt 10 media và sửa bài đã xóa; xóa lặp không giảm
  hashtag hai lần. Rollback dọn file mới và giữ file cũ; chỉ gỡ file cũ sau commit.

Backend của nhóm đã có các module account/auth, friend, content, conversation,
search, notification, dating, advertisement và ai_data. Báo cáo của nhóm ở
`docs/backend_todo/PROGRESS.md` và `docs/TEST_REPORT_2026_10_29.md`.
Mốc frontend này kiểm tra lại auth/feed liên quan; chưa xác nhận lại toàn bộ API
của các module khác hoặc triển khai đầy đủ giao diện cho chúng.

## 3. Trạng thái hiện tại

**Hiện tại — thu hồi tin nhắn.** Đã triển khai và nghiệm thu API/UI trên nhánh
local codex/message-recall. Xem mốc hiện tại và docs recall. **Task kế tiếp ưu tiên
Hẹn hò**, lên plan để người dùng duyệt. Các đoạn sau là lịch sử mốc trước.

**Mốc trước — hộp thư.** Nhánh `codex/frontend-message-inbox` kế thừa `9be14db`.
React hiển thị `/messages` và `/messages/:conversationId` qua route bảo vệ,
có trạng thái tải, rỗng, thử lại và tải thêm. Mỗi tài khoản/hội thoại có reader riêng.
Khi mở lại hộp thư, frontend lấy số chưa đọc từ API. Phần gửi tin là task sau.
Backend `fc43e48` sửa lỗi phân trang chỉ trả 2/5 tin trùng timestamp và cho phép
đánh dấu đúng batch đã tải. Client cũ vẫn dùng POST read không có body.
197 tests frontend pass, lint/build pass. `npm.cmd run test:inbox:integration`
pass với hai thành viên, một người ngoài, hai hội thoại. Đã kiểm tra cursor khác
hội thoại, đánh dấu đồng thời, số chưa đọc và preview sau khi clear. Fixture đã
dọn. Desktop/mobile và giữ vị trí cuộn chưa nghiệm thu vì browser bị tắt trong
Work settings. Hai commit local, chưa push/merge.

**Mốc trước — gửi tin văn bản.** Nhánh `codex/frontend-message-send` từ
`05eb217`. REST `POST /api/v1/conversations/:id/messages` và GET
`/:id/messages/by-client-id/:clientId`, service TEXT chung REST/socket. Kiểm tra
1–5.000 Unicode code points sau trim, UUID v4, membership/block hai chiều;
DIRECT dùng cùng khóa User với block/unblock, khóa Conversation và commit tin/
updatedAt cùng nhau. Đã sửa touch timestamp bị Sequelize bỏ qua để inbox lên
đúng thứ tự. Migration `20260011_message_send_keys.js` thêm nullable key và unique
index theo conversation/sender/key, đã áp dụng DB local, giữ tin cũ/dependencies.
Socket TEXT cũ vẫn gửi được khi thiếu key; không bảo đảm chống replay cho client đó.

Composer giữ draft/pending key RAM riêng user/hội thoại, hủy/ignore request cũ,
không replay POST. Mất response khóa payload đến khi lookup xác nhận hoặc cho
retry cùng mã; chỉ merge tin/xóa draft khớp snapshot sau xác nhận đúng DTO.
Giữ cursor/trang cũ, cuộn tới tin vừa gửi, giữ anchor khi tải cũ. Tạo hội thoại,
upload, nhận realtime và typing/read-status của người nhận để task sau.

**206/206 client tests** (9 mới), **2/2 backend message tests**, lint/build pass.
Message-send integration thật pass tám POST đồng thời, unique DB bypass service,
key scoping/conflict, một notification, rollback tin/timestamp, block hai chiều,
lost response/reconcile, socket adapter legacy, preview/thứ tự inbox. Hồi quy
inbox/auth integration pass. Browser 1280×900/390×844 pass Enter/Shift+Enter,
DIRECT/GROUP, rỗng/quá dài, draft qua navigation, tài khoản mới không lộ draft,
reload một bản, cuộn và preview/unread 37→21 đúng batch; không tràn ngang hoặc
console warn/error. Đã logout, reset viewport và dọn toàn bộ fixture riêng;
demo/AI giữ nguyên. Mất mạng/IME mô phỏng ở unit/integration, chưa cắt mạng hoặc
dùng bộ gõ IME thật ở browser. Chi tiết `client/docs/FRONTEND_MESSAGES.md` và
`docs/backend_docs/TEXT_MESSAGE_SEND_API.md`. Backend ở commit `556a293`;
frontend ở commit `3f71a81` (`feat(frontend): compose and safely retry text messages`).
Chưa push/merge/deploy.

**Mốc trước — nhận tin realtime.** Nhánh `codex/frontend-message-realtime`
 từ `3f71a81`. Backend xác thực HS256/claims/account active/user mapping và role
 từ DB, timer ngắt socket tại access JWT expiry. Event `conversation_changed`
 chỉ chứa conversation_id/kind về room user sau commit; TEXT/media/SYSTEM, read
 (chỉ receipt mới), clear, block/unblock/reject đều có hint thích hợp. Giữ event
 legacy; typing/read cũ kiểm tra quyền. Forward GET `messages?sync=1&after=...`
 so tuple timestamp/ID trong DB, kiểm tra membership/block/account, phân trang
 ASC; cursor mất/cleared trả 400 để rebase. Chính sách đọc lịch sử cũ sau block
 giữ nguyên; mới dừng live route 403. Không migration mới.

Frontend thêm `socket.io-client` 4.8.3 và proxy WebSocket `/socket.io`; một kết
nối/tab/phiên, adapter token bên trong auth session, shared refresh, generation
chặn dữ liệu cũ và cleanup StrictMode/logout. `threadReader` serialize các read,
gộp event lúc đang tải, tải hết trang forward, cursor chỉ từ server (không nhảy
qua tin bỏ lỡ theo ID từ POST), merge/dedup giữ draft/pending key. Inbox đồng bộ
âm thầm mọi trang đã tải; count từ API. Scroll giữ DOM anchor khi đọc cũ, tự xuống
cuối khi thích hợp và có nút tin mới. ACK chỉ tin của người khác giao viewport/
vùng đọc khi document visible và có focus; lỗi có retry, read lặp không echo loop.

**216/216 client tests** (10 mới), **5/5 backend message/socket tests**, lint/build
pass. Realtime integration WebSocket thật qua Vite/DB: DIRECT/GROUP/outsider,
75 tin trùng timestamp sau disconnect, dedup/REST race, read giữa hai kết nối cùng
user, block/unblock, clear/rebase, mất member, token 3 giây expiry→refresh→reconnect,
logout/inactive. Hồi quy gửi tin/inbox/auth pass; một lượt auth bị nodemon restart
lúc sửa source, chạy lại backend ổn định đã pass toàn bộ. Browser hai phiên độc lập
127.0.0.1/localhost: nhận tức thì, giữ draft, đọc cũ giữ offset 17px với nút tin mới,
inbox preview/unread live. Chrome focus thực tế ở inbox: receipt tin ở hội thoại
nền 0; đưa vùng đọc lên foreground thành 1. Mobile 390×844 nhận/trả lời nhóm một
bản không reload, tải cũ 30→60 giữ anchor -88px, không tràn ngang/warn/error.
Đã logout/reset viewport/đóng tab/dọn fixture riêng và khôi phục đăng nhập demo;
giữ demo/AI. Chưa cắt mạng OS trong browser; reconnect/expiry đã kiểm tra socket
thật trong integration. Hợp đồng `docs/backend_docs/MESSAGE_REALTIME_API.md`,
chi tiết `client/docs/FRONTEND_MESSAGE_REALTIME.md`. Backend commit `d01e6cc`;
frontend ở commit `4d47bf1` (`feat(frontend): receive messages live and recover missed history`).
Chưa push/merge/deploy.

**Mốc trước — tạo/mở DIRECT.** Nhánh `codex/frontend-direct-conversations`
 từ `4d47bf1`. Dùng POST `/api/v1/conversations` hiện có, giữ HTTP 201/DTO và thêm
 no-store. `withUserPair(..., true)` kiểm tra hai account active, khóa User chung
 với block/unblock; block hai chiều kiểm tra trong transaction. Helper dùng chung
 tìm đúng DIRECT hai memberships/đúng cặp, chọn created_at/ID ổn định nếu legacy
 trùng; GROUP và DIRECT sai số member không được nhận nhầm. Tạo conversation,
 hai memberships và đọc DTO cùng transaction, chỉ hint realtime sau commit.
 Dùng lại không chạm updatedAt/cleared_at/read/tin; không auto gửi/accept request.

Đã rà mọi API writer DIRECT: swipe match hẹn hò cũng dùng cùng helper/pair lock
trong transaction match hiện có, recheck block/swipe, touch timestamp sau SYSTEM
và hint sau commit. Tránh match và Nhắn tin sinh hai chat; rollback SYSTEM lỗi
hoàn tác swipe/match/chat mới. Không sửa UI hẹn hò/migration/dependency và không
xóa/gộp dữ liệu legacy. Chưa có DB unique constraint theo cặp cho script ngoài service.

`StartDirectMessageButton` dùng chung tại FriendsPage/UserProfilePage; chỉ hiện
cho FRIENDS/NONE/REQUEST_SENT/REQUEST_RECEIVED, không self/block/unavailable/unknown.
Khóa khi đang mở hoặc quan hệ chưa xác nhận; chỉ navigate `/messages/:id` nếu
response DIRECT đúng hai ID. Lỗi giữ nguồn để retry bằng same actor/target, không
replay tự động; dispose/generation bỏ late result. Inbox rỗng dẫn tới Tìm người.
Hồ sơ PRIVATE vẫn mở chat theo policy nhắn tin cũ; không lộ thêm chi tiết hồ sơ.

**224/224 client tests** (8 mới), lint/build, **5/5 backend message/socket tests**
pass. Direct integration thật: 24 create hai chiều chỉ một chat, self/guest/active/
block, block giữ lock trước queued create, rollback member, legacy, lost-response
manual retry, hint một lần, không auto-message/read/reorder; match/open đồng thời
cùng ID và SYSTEM rollback toàn bộ. Hồi quy gửi tin/realtime/friends/user-profile
pass. Browser hai account: inbox rỗng → Bạn bè → tạo chat rỗng, người nhận thấy
ngay, gửi/nhận hai tin; mở từ hồ sơ PRIVATE cùng ID và giữ draft, reload một bản.
Desktop 1280×900/mobile đo 390×844: mở ngược chiều từ hồ sơ/Bạn bè cùng chat, card
335px/actions 297px, không tràn ngang; mobile không warn/error; self không có nút.
Stale card C bị inactive nhận 404, giữ nguồn/nút retry; active lại retry tạo chat C
được. DB cuối đúng hai chat A-B/A-C với hai tin/không tin. Đã logout/reset viewport/
đóng tab/khôi phục demo, dọn ba account và chat/tin/notification/friendship; giữ AI.
Mất response/late result mô phỏng ở unit/integration, chưa cắt mạng OS ở browser.
Chi tiết `client/docs/FRONTEND_DIRECT_CONVERSATIONS.md`,
`docs/backend_docs/DIRECT_CONVERSATION_OPEN_API.md`. Backend commit local `ad58873`;
frontend lưu riêng với message `feat(frontend): start direct chats from friends and profiles`.
Chưa push/merge/deploy.

**Mốc trước — search:** nhánh `codex/frontend-search` từ `a767dba`.
Backend `f368113` bỏ bio khỏi search user DTO/SELECT và thêm tie-break post_id
khi phân trang bài trùng timestamp. Frontend `/search?q=...&type=users|posts`:
form submit, hai tab, người dùng cơ bản/liên kết hồ sơ; bài dùng card hiện có,
click thời gian và quay lại đúng query/tab. Có loading/rỗng/lỗi/retry/pagination,
abort và controller riêng theo user/query/tab. **193 client tests** (7 mới),
lint/build, search integration thật và friends regression pass. Đã dọn ba user
fixture và dữ liệu liên quan; giữ nguyên demo/AI. Browser vẫn bị tắt trong Work
settings nên chưa nghiệm thu UI desktop/mobile. Không migration/dependency mới.
Chi tiết `client/docs/FRONTEND_SEARCH.md`, `docs/backend_docs/SEARCH_PRIVACY_FIX.md`.
Frontend lưu commit riêng; chưa push/merge.

**Mốc trước — notifications:** branch `codex/frontend-notifications` từ
`0a52542`. Trang `/notifications?tab=all|unread`, phân trang 12 mục, đánh dấu một/
tất cả, badge chuông chung store theo tài khoản và điều hướng nội bộ tới Bạn bè,
hồ sơ/bài viết. Có loading/rỗng/error/retry, dedup, abort request cũ, giữ trạng thái
chưa rõ sau lỗi ghi đến khi đọc lại. Không replay PUT, không tự trừ số đếm.
**186 tests frontend** (8 mới), lint/build và notifications integration API/DB
thật pass: hai tài khoản, quyền recipient, pagination/count/unread, mark-one/all/
concurrent, frontend store và quyền bài đích. Đã dọn đúng fixture. Không sửa
backend/schema/dependencies. Browser vẫn bị tắt trong Work settings; chưa nghiệm
thu UI desktop/mobile cho task này và hai task trước. Chi tiết
`client/docs/FRONTEND_NOTIFICATIONS.md`. Lưu commit local riêng, chưa push/merge.


**Mốc trước — post-detail:** nhánh `codex/frontend-post-detail` từ `27bc32c`
(task profile-posts). Route `/posts/:postId`, link thời gian từ feed/timeline,
login-return an toàn, quay về nguồn hợp lệ, bình luận tự mở, LIKE/sửa/xóa qua
controller dùng chung, refresh/404 bỏ dữ liệu cũ. Thêm PostDetailPage,
postDetailService, postPath và ba tests. **178 tests client**, lint/build pass;
user-profile/feed/comments integration thật pass, fixture đã dọn. Chưa xác minh
browser vì local browser use đang tắt. Chi tiết và checklist nghiệm thu UI:
`client/docs/FRONTEND_PROFILE_POSTS_AND_DETAIL.md`. Không thay backend/schema/
dependency; chưa push/merge. Task 1 local commit `27bc32c`; task 2 local commit
có message `feat(frontend): open individual posts with comments`.


**Mốc profile-posts (2026-11-04):** nhánh `codex/frontend-profile-posts` từ
`f15392a`. Thêm `ProfilePosts`, `PostCollection`, `profilePostsService` và ba tests.
Hồ sơ mình/thành viên có bài theo tác giả, page pagination/dedup, thích/bình luận/
sửa/xóa qua card hiện có. Thay đổi quan hệ unmount danh sách, tải lại quyền sau
xác nhận; refresh xóa nội dung cũ, 404 khi tải thêm xóa cả danh sách.
175 tests client, lint/build và user-profile integration mở rộng pass. API thật
kiểm tra PUBLIC/FRIENDS/PRIVATE, self, pagination, accept/unfriend/block bằng ba
fixture đã dọn. Không sửa backend/schema/dependency. Browser kiểm tra lượt này
chưa thực hiện được vì local browser use bị tắt trong Work settings.
Task trang chi tiết bài viết đã triển khai ở mốc trên. Chưa push/merge.


**Mốc trước — user profile:** branch `codex/frontend-user-profile` từ
`6c6dda4`. Backend `5dd8274` đọc visibility/relationship cùng transaction,
dùng chung khóa User với Bạn bè; API `no-store`, 404 chung khi block hai chiều/
inactive/missing, không trả email/phone/role/password. Frontend lưu commit riêng:
route bảo vệ, link tên/avatar, hồ sơ chỉ đọc theo quyền, điều khiển quan hệ dùng
chung và đọc lại sau ghi. Không migration/dependency mới. Chưa push/merge/deploy.
Đã pass **172 client tests** (17 mới), lint/build, **15 backend tests**, profile
integration thật và hồi quy friends/feed/auth/profile-details. Browser desktop
1280×900 và mobile 390×844 đã kiểm tra login/reload/self redirect, các liên kết,
đủ năm thao tác quan hệ, quyền thay đổi sau accept/unfriend, PRIVATE và block.
Đã reset viewport, logout và dọn đúng ba tài khoản, bài/bình luận/ảnh thử; dữ liệu
demo giữ nguyên. Chi tiết `client/docs/FRONTEND_USER_PROFILE.md` và
`docs/backend_docs/USER_PROFILE_VIEW_API.md`.

**Mốc trước — friends:** branch `codex/frontend-friends` từ `d8bd388`.
Backend fix `3738335`, frontend `6c6dda4`. Tái hiện 2 lời mời khi gửi đồng
thời trước sửa; sau sửa chỉ 1, transaction giữ request/friendship/block nhất quán.
Trang bốn tab với filter/sort/pagination, lifecycle lời mời, confirm unfriend,
preflight/status reconcile và cờ lỗi mạng RAM đã hoàn thành. Không migration/
dependency mới, không thêm shared feed cache; feed vốn tải lại khi quay vào route.
Đã pass **155 client tests** (18 friends mới), lint/build, **15 backend unit tests**;
friends integration HTTP/DB thật (3 vòng mỗi 6 nhóm race, quyền/rollback/blocked/
inactive/FRIENDS posts và frontend service/store), auth/feed regression pass.
Auth test cũ từng fail vì cố định avatar brand.svg trong khi demo đã đổi ảnh;
đã sửa test so với user hiện tại trong DB và cleanup phiên test, không đặt lại
hồ sơ/password/avatar demo. Browser desktop 1280×900/mobile 390×844 pass cả bốn
tab, send/accept/reject/cancel/unfriend, reload, lọc/name sort/no-results, Enter,
Giữ lại/focus, không tràn ngang hoặc runtime warn/error. Reset viewport/logout
fixture, xác nhận pending/friendship/notification bằng 0 và dọn đúng ba account/
user/profile/token/request/search/settings browser thử; dữ liệu demo giữ nguyên.
Mất mạng/timeout/race mô phỏng unit; pagination unit/HTTP, browser chỉ ba user.
Chi tiết `client/docs/FRONTEND_FRIENDS.md` và
`docs/backend_docs/FRIEND_ACTIONS_FIX.md`. Chưa push/merge/deploy.

**Mốc trước — profile details:** branch `codex/frontend-profile-details` từ
`440ce88`. Backend validation ở `b7c3fd8`, frontend `d8bd388`. Phone 20 ký
tự, relationship 50, education/work 500, interests tối đa 10×40, NFC/whitespace/
chống trùng; PUT response có user_id. Form Thông tin thêm, tags, Lưu/Hủy/clear và
session/draft/error/reconcile đã hoàn thành. Không migration/dependency mới.
Đã pass **137 client tests**, lint/build, **15 backend tests** (4 details, 5 image,
6 auth); details integration API/DB thật cùng auth/profile/profile-media regression.
Browser desktop 1280×900 và mobile 390×844: prefill/focus, Hủy, lỗi phone/duplicate
interest giữ form, thêm bằng Enter, draft/pending input qua route, Lưu/reload, clear
bốn text + gỡ hết sở thích và reload; không tràn ngang. Đã reset viewport, đăng xuất
và dọn đúng account/user/profile/token thử; dữ liệu demo có sẵn giữ nguyên. Lỗi
mạng/timeout/race mô phỏng ở unit tests, chưa cắt mạng thật trong browser.
Chi tiết `client/docs/FRONTEND_PROFILE_DETAILS.md` và
`docs/backend_docs/PROFILE_DETAILS_API.md`. Chưa push/merge/deploy.

**Mốc trước — profile media:** branch `codex/frontend-profile-media` từ
`8131c4d`, backend ở `722efeb`, frontend `440ce88`. Đổi/gỡ avatar và cover,
preview/Lưu/Hủy, xác nhận gỡ, draft/error/reconcile và session sync đã hoàn thành.
Controller dùng API của AuthProvider đang hiển thị; chỉ patch đúng field xác nhận,
tránh response profile/GET cũ ghi đè ảnh mới hoặc publish sang phiên khác.
Đã pass **122 client tests**, lint/build, **5 image + 6 auth unit tests backend**,
media integration API/DB thật và chạy lại auth/profile/feed integration liên quan.
Browser desktop/mobile 390×844 đã chọn PNG thật, upload cả hai ảnh, reload còn ảnh,
đồng bộ header/profile/composer/post/comment, Hủy/Giữ lại/gỡ và fallback; không tràn
ngang. Đã reset viewport, dọn đúng tài khoản/bài/bình luận/token/file thử và khôi
phục đăng nhập demo. Dữ liệu demo có sẵn giữ nguyên. Lỗi mạng/timeout được mô phỏng
ở unit tests, chưa cắt mạng thật trong browser.
Chi tiết `client/docs/FRONTEND_PROFILE_MEDIA.md` và
`docs/backend_docs/PROFILE_MEDIA_API.md`. Không migration; upload ảnh vẫn public.
npm audit còn 14 advisories dependency có sẵn (10 moderate, 3 high, 1 critical),
không thuộc sharp; chưa sửa dependency ngoài phạm vi. Chưa push/merge/deploy.

**Mốc trước — refresh token fix:** branch `codex/backend-refresh-token-fix`
từ `d926689`. Sửa nguyên nhân bcrypt chỉ xét tiền tố JWT, phát token thiếu random ID
và các race rotate/logout. Đã pass 6 unit tests backend, 110 tests frontend,
lint/build, auth integration cũ, profile integration và integration mới về replay/
settings/races/rollback thật. Ca trước logout trả 200 nay trả 401. Không sửa UI,
không migration, không reset/xóa token toàn hệ thống; chỉ restart backend local.
Chi tiết `docs/backend_docs/AUTH_REFRESH_TOKEN_FIX.md`. Chưa push/merge/deploy.

**Ảnh hưởng:** cookie refresh cũ phải đăng nhập lại một lần khi restore/refresh.
Token đã rotate mà bị replay sẽ đóng cả phiên đó, gồm token mới nhất; hai raw
refresh cùng token có thể gây đăng nhập lại theo chính sách strict replay. Access
JWT đã phát vẫn sống đến expiry; chưa có denylist/session DB check trên mỗi API.

**Mốc trước — profile edit:** nhánh `codex/frontend-profile-edit` từ `e63f20d`.
Form sáu trường, session sync, draft/error/reconcile và responsive đã kiểm tra.
Backend validation riêng ở `abaf087`: clear tùy chọn, type, ngày sinh thực/không
tương lai (ngày UTC), URL HTTP(S) tối đa 255 ký tự. Pass 110 unit tests, lint/build,
profile integration thật và browser desktop/mobile, lưu qua reload, clear fields,
Hủy, draft khi đổi route và lỗi HTTP 400 giữ draft. Hai user integration và một
user browser tạm đã dọn; dữ liệu demo có sẵn giữ nguyên. Không đổi avatar/cover/
profile mở rộng/migrations. Chi tiết `client/docs/FRONTEND_PROFILE_EDIT.md` và
`docs/backend_docs/PROFILE_FIELDS_FIX.md`; frontend lưu commit riêng, chưa push/merge.

**Phát hiện tại mốc profile (đã sửa):** auth integration từng pass guest/login/restore/refresh,
nhưng fail ca cookie trước logout vẫn được refresh (200 thay vì 401). Tái hiện cùng
lỗi với session.js trước task ở `e63f20d`, xác nhận vấn đề backend sẵn có. Chẩn đoán
RAM: hai JWT khác nhau cùng 72 bytes đầu được bcrypt chấp nhận cùng hash; helper
phát token cũng chưa có nonce/jti. Mốc refresh-token-fix đã sửa và chạy lại toàn bộ auth
integration pass; lưu phát hiện gốc và liên kết bản sửa ở báo cáo:
`docs/backend_docs/AUTH_REFRESH_REVOKE_FINDING.md`.

**Mốc trước — post actions:** menu sửa/xóa bài của chính chủ, editor
content/visibility/media, confirm xóa, draft và đồng bộ feed. Đã pass 95 unit tests,
lint/build, feed/comments integration với DB/API thật và in-app browser desktop/
mobile, có chọn PNG thật và lưu qua reload. Backend fix riêng ở `4004f37`.
Luồng, file và giới hạn: `client/docs/FRONTEND_POST_ACTIONS.md`;
backend: `docs/backend_docs/POST_ACTIONS_FIX.md`. Nhánh `codex/frontend-post-actions`
từ `2390d49`; frontend lưu commit riêng sau fix backend. Chưa push/merge.

**Mốc trước:** sửa/xóa bình luận của mình và LIKE/unlike root/reply, xử lý
draft/mutation/lỗi mạng, dialog xác nhận xóa và backend xóa mềm cả thread. Đã pass
82 unit tests, lint/build, integration DB/API thật và browser desktop/mobile.
Luồng/file/giới hạn ở `client/docs/FRONTEND_COMMENT_ACTIONS.md`; backend ở
`docs/backend_docs/COMMENT_THREAD_FIX.md`.

**Mốc comments:** panel bình luận/trả lời trong `/feed`, phân trang riêng theo
page, form chọn đích trả lời, draft theo tài khoản/bài, đồng bộ tổng từ server,
xử lý lỗi và request chồng nhau. Thêm 19 tests và script integration DB/API thật.
Chi tiết ở `client/docs/FRONTEND_COMMENTS.md`; mốc feed trước ở
`client/docs/FRONTEND_FEED.md`.

Luồng chính:

```text
/feed → RequireAuth → FeedPage → feedStore → postService → authSession/api
                                                        ↓
                          Vite /api proxy → Express → PostgreSQL

Đăng bài → validate → FormData → POST /posts → bài thật đứng đầu feed
Thích → POST /posts/:id/reactions → cập nhật my_reaction và số đếm từ server
Xem thêm → GET /posts/feed?cursor=... → nối trang, loại ID trùng
Bình luận → GET /posts/:id/comments?page=... → danh sách gốc
Trả lời → GET /comments/:id/replies?page=... → hội thoại hai cấp
Gửi → POST /posts/:id/comments → giữ comment thật, tải lại trang 1 + tổng bài
Sửa/Thích → PUT comment / POST likes → patch dữ liệu server
Xóa → DELETE comment (cả thread nếu gốc) → tải lại danh sách + tổng bài
Kết quả chưa rõ → GET comment → xác nhận trạng thái trước thao tác tiếp
Sửa bài → kiểm tra media/chữ → PUT post multipart → thay card tại vị trí cũ
Xóa bài → confirm → DELETE post → bỏ card/draft liên quan sau xác nhận
Upload sửa chưa rõ → GET post → nạp bản đã lưu, bỏ file mới chưa xác nhận
/profile → validate + diff field → PUT account/me → xác nhận user ID → publish session
Hồ sơ chưa rõ kết quả → GET account/me → thay draft bằng bản đã lưu, không replay PUT
Đổi ảnh → preview File → PUT account/me/avatar|cover multipart → WebP URL → patch session
Gỡ ảnh → confirm → DELETE account/me/avatar|cover → null → chữ viết tắt/placeholder
Ảnh chưa rõ kết quả → GET account/me → bỏ File đang chọn, xác nhận trước khi ghi tiếp
Thông tin thêm → validate + diff → PUT account/me/profile → xác nhận user_id → patch session.profile
Sở thích → normalize + Thêm/Enter/gỡ → array; gỡ hết gửi [], xóa text tùy chọn gửi null
Details chưa rõ kết quả → GET account/me → xác nhận và thay draft bằng profile đã lưu
/friends → tab/filter/page → friendsStore/service → authSession → API/DB
Gửi/accept/reject/cancel/unfriend → GET status → kiểm tra ID/quyền → write → xác nhận → reset các tab/tải trang 1
Quan hệ chưa rõ → cờ RAM theo viewer/target → GET status trước khi ghi tiếp; không replay write
Quay về /feed → controller mới → server áp dụng quyền FRIENDS hiện tại
Tên/avatar → /users/:userId → RequireAuth → profile GET → quyền + quan hệ + DTO
Quan hệ trên hồ sơ → chung preflight/write với Bạn bè → GET hồ sơ → hiện/ẩn chi tiết
Login → sid/jti v2 → lưu SHA-256 toàn token → commit → HttpOnly cookie
Refresh → verify + khóa account/session → rotate digest tại row cũ → commit → cookie mới
Replay token cũ → commit thu hồi phiên sid → 401 (phiên khác giữ nguyên)
Logout → xác nhận account/sid cookie → thu hồi row hiện tại → commit → clear cookie
```

### Kết quả kiểm tra

| Kiểm tra | Kết quả |
| --- | --- |
| `npm.cmd test` trong client | **249/249 pass:** 5 group management mới, 5 typing, 4 read status, 5 group creation, 6 media, 8 direct-open, 10 realtime, 9 message-send; 4 inbox, 7 search; 8 notifications; 3 profile-posts + 3 post-detail; 7 transport, 23 auth, 22 feed/media/draft, 19 comments/feed races, 11 comment actions, 13 post actions, 15 profile/session sync, 12 profile-media/session/author, 15 profile-details, 18 friends, 17 user profile |
| `npm.cmd run test:media:integration` 2026-11-05 | Pass API/DB/WebSocket thật, quyền tải/legacy/clear/recall/GROUP removal, concurrent dedup, conflict, PDF/retry, rollback cleanup |
| `npm.cmd run test:groups:integration` 2026-11-05 | Pass concurrent create, key scoping/conflict, active/block, lost-response, roles, TEXT/media ba user, outsider, rollback |
| `npm.cmd run test:receipts:integration` 2026-11-05 | Pass DIRECT/GROUP, concurrent ACK, quyền batch, active/block/clear/recall, current readers, reconnect khôi phục receipt |
| `npm.cmd run test:typing:integration` 2026-11-05 | Pass WebSocket thật DIRECT/GROUP, multi-tab/throttle/TTL/disconnect, quyền block/member/active và không replay offline |
| `npm.cmd run test:group-management:integration` 2026-11-05 | Pass rename/leave/transfer, concurrent admins/send, lost responses, rollback, last member retention, REST/socket revocation |
| Browser thiết kế Direct inbox 2026-11-05 | Pass tìm tên/lọc chưa đọc, DIRECT/GROUP, thông tin/thành viên, emoji, chọn/gỡ PNG, form tạo nhóm, Escape dialog; 1440×900/1024×768/390×844/320×740 không overflow. Không gửi tin/tệp mới hoặc thử hai phiên trong lượt UI này |
| Hồi quy sau thiết kế Direct inbox 2026-11-05 | 249 client tests, test:messages:integration, test:group-management:integration pass; fixture scripts đã dọn |
| Browser thanh icon chung 2026-11-05 | Pass rail 80px/vị trí icon giữa Feed/Messages/Friends, tooltip hover/keyboard, active Profile mobile; 1440×900/390×844/320×740. Đã reset viewport và giữ tab Feed |
| Nghiệm thu UI Tin nhắn 2026-11-05 sau redesign | Pass hai phiên IAB/Edge, 1280×900/390×844: TEXT/media/typing/read/unread/draft/anchor/GROUP/transfer/multi-tab/offline/retry; giới hạn trong FRONTEND_MESSAGES_ACCEPTANCE.md |
| Hồi quy và cleanup 2026-11-05 sau nghiệm thu | 249 client + 9 backend tests và bảy integration pass; sửa cleanup notification, chạy lại bảy integration, baseline 8 model trước/sau khớp; API healthy |
| Thu hồi 2026-11-06 | 257 client/9 backend tests + recall integration và chín hồi quy pass; races/permission/private media/redaction/rollback/old-loaded sync. Browser 1280×900/390×844, 67 rows/anchor/draft/reload/group/recovery pass; baseline khớp |
| `npm.cmd run lint` | Pass |
| `npm.cmd run build` | Pass |
| `server: npm.cmd run test:messages:unit` 2026-11-05 | 9/9 pass: 4 media validation/storage, 2 text/legacy validation, 3 socket HS256/claims/identity/role/lifetime |
| `npm.cmd run test:direct:integration` 2026-11-04 | Pass API/DB: 24 reciprocal creates chỉ một DIRECT, exact pair/DTO/active/block, queued create sau block lock, rollback member, giữ metadata/unread, một hint, mất response retry, legacy giữ nguyên; match/open race và SYSTEM rollback. Fixture dating/chat đã dọn |
| Browser direct-open 2026-11-04 | Hai phiên tạo từ inbox rỗng/Friends, gửi/nhận, profile PRIVATE mở cùng ID giữ draft/reload; mobile thực 390×844 profile/Friends ngược chiều cùng chat, card 335/actions 297px không overflow/warn/error. Self ẩn nút, inactive stale card lỗi giữ nguồn/retry rồi thành công. Đã dọn fixture/khôi phục demo |
| `npm.cmd run test:realtime:integration` 2026-11-04 | Pass WebSocket thật qua Vite/PostgreSQL: 75 tin tied timestamp catch-up, DIRECT/GROUP/outsider, cursor/dedup/REST race, same-user read/no loop, block/history policy, clear/rebase, member removal, expiry/shared refresh/reconnect/logout/inactive. Fixture đã dọn |
| Browser realtime 2026-11-04 | Hai phiên độc lập nhận DIRECT/GROUP tức thì, draft/anchor/nút tin mới, inbox live; Chrome background receipt 0→foreground 1. Desktop 1280×900/mobile 390×844, 30→60 giữ -88px, không tràn ngang; mobile không warn/error. Đã reset/logout/dọn fixture/khôi phục demo |
| `npm.cmd run test:messages:integration` 2026-11-04 | Pass DB/API thật: validation/guest/outsider/block, tám concurrent POST cùng key chỉ một tin/notification, unique index bypass service, key scoping/conflict, rollback tin/timestamp, lost-response reconciliation, socket adapter legacy, inbox order/preview. Fixture đã dọn |
| Hồi quy inbox/auth 2026-11-04 sau message-send | Pass lại tied timestamp/cursor/receipts/unread/clear và login/restore/shared refresh/logout/replay 401 |
| Browser inbox/message-send 2026-11-04 | Pass desktop 1280×900/mobile 390×844: login-return, phân trang 30→60 giữ anchor -88px, gửi cá nhân/nhóm, Enter/Shift+Enter, validation, draft navigation/account isolation, reload một bản, scroll, inbox order/preview, nhận/trả lời và unread 37→21. Form mobile 335px, không tràn ngang/warn/error. Đã logout/reset viewport/dọn đúng fixture |
| `npm.cmd run test:search:integration` 2026-11-04 | Pass guest/name/username/private fields/self/inactive, post visibility/deleted/paging/tied timestamp/wildcard/block hai chiều, frontend service/store/LIKE; cleanup scoped. Friends regression pass |
| `npm.cmd run test:notifications:integration` 2026-11-04 | Pass guest/recipient isolation/filter/count/pagination/destination, mark-one/all/repeated/concurrent, frontend store và quyền bài đích; cleanup đúng hai user, notifications và bài fixture |
| `npm.cmd run test:user-profile:integration` 2026-11-04 | Pass HTTP/DB thật: guest, PUBLIC/FRIENDS/PRIVATE/self, field null/omitted, no-store/no sensitive fields, block hai chiều/inactive/missing; 3 vòng mỗi read/accept, read/unfriend, read/block; frontend store/service kiểm tra quyền sau ghi. Cleanup scoped |
| Browser user-profile 2026-11-04 | Pass login quay lại đúng URL, reload, self redirect, link từ Bạn bè/Tìm người/bài/bình luận, avatar/cover tải được, đủ năm thao tác quan hệ, quyền hiện/ẩn và 404 chung khi block. Desktop 1280×900/mobile 390×844, Giữ lại/focus và không tràn ngang. Logout, reset viewport và dọn fixture |
| `npm.cmd run test:friends:integration` 2026-11-04 | Pass HTTP/DB thật: lifecycle/search/pagination/guest/sender/receiver/outsider; FRIENDS-only post trước/sau accept/unfriend; 3 vòng mỗi 6 nhóm races, inactive/blocked, forced send/accept rollback + notify chỉ sau commit; frontend service/store. Cleanup scoped ba user/run |
| Browser friends 2026-11-04 | Pass bốn tab, accept/reject/send/cancel/unfriend, reload giữ trạng thái, tìm theo tên/username/Enter, friend name filter/sort/no-results, dialog Giữ lại/focus opener/fallback h1. Desktop 1280×900, mobile 390×844 page 375/card 335/dialog 337 không tràn ngang; không warn/error. Reset viewport/logout/dọn đúng ba fixture |
| Auth/feed regression 2026-11-04 | Pass lại auth login/restore/shared refresh/logout/replay 401 và feed visibility/media/LIKE/post-actions/rollback/races. Auth test đọc tên/avatar demo hiện tại từ DB thay hằng seed cũ, giữ nguyên hồ sơ đã chỉnh sửa |
| `server: npm.cmd run test:auth:unit` | **6/6 pass:** unique sid/jti, hash đầy đủ, strict claim/algorithm/type, legacy/tamper/expiry, TTL cấu hình |
| `server: npm.cmd run test:profile-media:unit` | **5/5 pass:** decode/metadata/orientation/format, ảnh nhỏ, giới hạn/ảnh động/MIME giả, đường dẫn owned đúng user/slot |
| `server: npm.cmd run test:profile-details:unit` | **4/4 pass:** optional/trim/null/omission, type/phone/Unicode limits, interests NFC/whitespace/duplicates/count/length, JSON object payload; chạy cùng 5 image + 6 auth = 15/15 pass |
| `npm.cmd run test:profile-details:integration` | Pass API/DB thật: 5 fields/partial/null/empty/Unicode/type/array/count/duplicates/invalid atomicity; ownership/role/privacy/basic/media isolation; phone không trả cho user khác; frontend session sync/restore/clear/reload. Cleanup đúng hai user tạm |
| Browser profile-details 2026-11-03 | Pass prefill/focus, no-op Save khóa, Hủy/bản cũ/focus, lỗi phone + duplicate giữ form, Enter thêm NFC interest, draft/pending input qua route, Lưu/reload. Desktop 1280×900 và mobile 390×844 không tràn ngang; clear bốn text + gỡ hết interests còn qua reload; reset viewport/logout/dọn fixture, dữ liệu demo giữ nguyên |
| `npm.cmd run test:profile-media:integration` | Pass API/DB thật: upload/remove/WebP assets, invalid/oversized/MIME spoof/multiple/wrong field, ownership/foreign file, rollback PUT/DELETE, concurrent same/different slot và 3 upload/delete races, repeated DELETE, legacy clear; frontend session/basic-profile/restore không ghi đè media; cleanup scoped |
| Browser profile-media 2026-11-03 | Pass chọn PNG/preview/upload avatar + cover, reload còn ảnh; header/profile và composer/post/comment cùng avatar; Hủy/Giữ lại/gỡ cả hai/fallback. Mobile 390×844 không tràn ngang, focus dialog đúng; đã reset viewport và dọn user/post/comment/token/file thử, khôi phục demo |
| `npm.cmd run test:refresh:integration` | Pass HTTP/DB thật: login/rotate/replay/logout/isolation; legacy/invalid/expiry/inactive; 3 lần mỗi double-refresh, refresh/logout, refresh/logout-all; settings exact/bulk revoke; forced login/rotate/logout rollback; cleanup đúng hai user tạm |
| `npm.cmd run test:profile:integration` | Pass: hai user tạm, sáu field, partial/null clear, Unicode/type/date/URL, không partial write khi lỗi, identity/role/account/avatar isolation, frontend session sync/restore/reload; cleanup scoped |
| Browser profile-edit 2026-11-03 | Pass prefill, Hủy, lỗi tên/URL, HTTP 400 cạnh website giữ draft, đổi route giữ draft, lưu sáu field/header đổi ngay/reload, clear năm field tùy chọn trên mobile 390×844. Không tràn ngang, reset viewport, dọn user tạm, khôi phục đăng nhập demo |
| `npm.cmd run test:auth:integration` sau fix 2026-11-03 | **Pass toàn bộ:** login, restore, ba expired GET dùng chung refresh, logout, replay cookie sau logout trả 401. Lỗi 200 trước fix đã tái hiện cả baseline frontend và nay được sửa ở backend |
| `npm.cmd run test:feed:integration` | Pass qua Vite proxy và backend/DB thật: text/ảnh/ảnh-only, ba quyền xem, cursor không trùng, LIKE/unlike, đọc lại, 404 |
| Feed integration post-actions 2026-11-03 | Pass owner/non-owner PUT/DELETE, đổi quyền, empty/media replacement, rollback file/metadata, hai upload chỉ lên tối đa 10 media, double delete decrement hashtag một lần, soft-delete giữ dependencies và 3 update/delete races |
| `npm.cmd run test:comments:integration` | Pass: hai user, root/reply phân trang, reply-to-reply, Unicode 2.000, tổng gồm replies, quyền xem/gửi và deleted 404 |
| Integration mở rộng 2026-11-03 | Pass: GET detail, edit/delete/LIKE, 403/404, FRIENDS/block/moderation, cascade soft delete, rollback cưỡng bức, 24 toggle đồng thời và 3 create/delete races; đã dọn fixture |
| Browser comment-actions 2026-11-03 | Pass: sửa/LIKE còn qua reload, unlike, chặn edit rỗng, hủy sửa, giữ lại/hủy xóa, xóa reply 6→5 và xóa cả thread 5→3. Mobile 390px không tràn ngang, dialog focus Giữ lại, đã reset viewport |
| In-app browser post-actions 2026-11-03 | Pass prefill, chặn rỗng, Hủy, chọn/preview PNG, sửa chữ/quyền/ảnh còn qua reload, gỡ/giữ lại/gỡ-lưu ảnh, confirm giữ/xóa bài tạm. Mobile 390×844 không tràn ngang, viewport reset, không lỗi runtime |
| Dọn dữ liệu integration | Đã xóa tài khoản/bài/media chỉ của lần chạy và kiểm tra không còn user/post tạm |
| Chrome mốc feed | Form rỗng, đăng bài chữ, thích/bỏ thích, reload giữ bài/trạng thái; mobile 390px không tràn ngang |
| Chrome mốc comments | Chặn rỗng, gửi comment + hai replies, đọc lại từ trang mới còn tổng 3; draft giữ khi thu gọn/mở lại, mobile 390px không tràn ngang; viewport đã reset |
| Sửa bố cục hàng thao tác | Lint/build pass; in-app browser xác nhận hai nút cùng tâm theo trục dọc, rộng bằng nhau trên desktop/mobile 390px; mở/thu gọn đúng và không tràn ngang. Không chạy lại integration/71 unit tests vì thay đổi chỉ ở bố cục JSX/CSS |
| Chọn file qua browser | Chrome extension ở mốc cũ chưa cho truy cập file URL; mốc post-actions đã kiểm tra chọn/preview/upload PNG qua in-app browser và HTTP integration |

Một bài chữ demo cùng một comment và hai replies từ mốc comments được giữ trong DB local dưới tài
khoản `frontend.auth@example.test` để xem giao diện. Script integration dùng tài khoản
tạm riêng, không dùng tài khoản demo này và không reset DB. Fixture ảnh nhỏ ở
`client/tests/fixtures/feed-sample.png`.
Comment + hai replies tạo cho browser test comment-actions đã được xóa mềm qua UI;
ba comment/reply có sẵn được giữ nguyên. Một bài ảnh có sẵn không bị thay đổi.
Hai bài mới tạo để kiểm thử post-actions đã được xóa mềm qua UI; không thay đổi
nội dung/quyền/media/LIKE/comments của hai bài có sẵn.

### Git và phạm vi

- Nhánh hiện tại: **`codex/message-recall`** từ `51e921c` (message UI acceptance); kế thừa `codex/messages-ui-acceptance` từ `d8d5941` (icon navigation); kế thừa `codex/unified-icon-navigation` từ `4e7a098` (Direct inbox); kế thừa `codex/instagram-direct-ui` từ `c88165d` (môi trường local); kế thừa `codex/group-management`, từ `332cbf5` (frontend typing), `d6abd6c` (backend typing), `c44de47` (frontend read-status), `918e3bc` (backend read-status), `7fbdd2a` (frontend group), `1c1e428` (backend group), `a9de388` (frontend attachments), `26b5bb4` (backend attachments), `2afc7f9` (frontend DIRECT), `ad58873` (backend DIRECT), `4d47bf1` (frontend realtime), `d01e6cc` (backend realtime), `3f71a81` (frontend send), `556a293` (backend send), `05eb217` (inbox), `fc43e48` (backend inbox), kế thừa `9be14db`, `a767dba`, `0a52542`, `27bc32c`, `f15392a`, `6c6dda4`, `d8bd388`, `440ce88`, `8131c4d`, `d926689`, `e63f20d`, `2390d49` và comments/bố cục
  `bab30d8`, feed `1908776`, auth
  `913c3a0` và setup `f1a0667`.
- Backend nền của Đức: `DucPM88` tại `fd49bb7`. `main` local vẫn tại `7dfa885`.
- Mốc comments `927f529`, bố cục `bab30d8`; backend comment-actions ở `b694ba4`,
  frontend ở `2390d49`; post-actions backend `4004f37`, frontend `e63f20d`;
  profile validation backend `abaf087`, frontend `d926689`; refresh-token-fix `8131c4d`.
  Profile-media backend `722efeb`, frontend `440ce88`; profile-details backend `b7c3fd8`, frontend `d8bd388`.
  Friends backend `3738335`, frontend `6c6dda4`; user-profile backend `5dd8274`,
  frontend là commit `feat(frontend): view member profiles and manage relationships`.
  **Chưa push và chưa merge vào main.** Chưa kiểm tra remote mới trong lượt này.
- Task hiện tại triển khai thu hồi tin nhắn backend/frontend và tests/docs, sửa cleanup notification script DIRECT; không migration/dependency. Mốc trước nghiệm thu UI Tin nhắn và sửa cleanup notification ở bảy script integration. Mốc trước thống nhất icon navigation trên mọi trang AppLayout. Mốc trước thiết kế inbox/chat theo hướng Instagram Direct. Mốc trước thêm đổi tên/rời nhóm, chuyển ADMIN cuối và thu hồi room legacy.
  Task Đang nhập trước đã có lease/TTL.
  Task Đã xem trước có unique receipts và migration 14 đã áp dụng local.
  Tạo nhóm trước đó có mã tạo chống trùng và migration 13.
  Task ảnh/PDF trước đã có tải tệp có quyền truy cập và migration 12.
  Task DIRECT trước dùng API get-or-create có khóa chung với dating match. Không dependency mới.
  Mốc gửi TEXT trước: backend `556a293`, frontend `3f71a81`. Mốc realtime lưu
  backend `d01e6cc` và frontend `4d47bf1`. Mốc direct-open: backend `ad58873`,
  frontend commit riêng với message `feat(frontend): start direct chats from friends and profiles`;
  chưa push/merge.
  `ml/` và `docs/Speed Dating Data.csv` vẫn là
  công việc AI chưa commit, không đưa vào commit frontend.
- AI đã có code/artifacts/report Phase 1 và Phase 2 trong workspace. Chưa chạy lại
  training/evaluation ở mốc frontend này; chưa tích hợp inference vào backend.

### Phần còn thiếu và giới hạn

- Chưa có UI moderation comment của người khác cho chủ bài/ADMIN, lịch sử sửa hoặc
  khôi phục comment/bài đã xóa. Chia sẻ bài chỉ hiển thị số đếm; chưa lưu bài,
  upload video, sắp xếp lại media, reaction khác LIKE hoặc realtime feed/comments.
- Sửa bài chưa có version/ETag hoặc lịch sử; các edit được serialize nhưng field
  được gửi dùng giá trị commit cuối nếu nhiều thiết bị cùng sửa. Xóa mềm giữ file/
  comments/reactions theo backend. File cleanup sau commit vẫn là best-effort.
- Comment API dùng offset: có thể lệch trang khi người khác thêm/xóa đồng thời;
  đã dedup, reset trang khi chính mình gửi và có nút làm mới. Reply vừa gửi ngoài
  trang đã tải được hiển thị riêng đến khi phân trang tải tới. Số đếm có thể gồm
  bình luận backend lọc khỏi danh sách do quan hệ chặn.
- Backend fix ngăn orphan reply ở thao tác mới, không backfill dữ liệu orphan cũ.
  Mọi comment write trên cùng bài được serialize bằng row lock trong transaction.
- Register hiện là trang chờ; chưa nối xác thực email, quên mật khẩu, OAuth.
- Refresh fix đã kiểm thử local; cần nhóm review/rollout chính sách re-login cookie
  cũ và strict replay trước production. Access JWT vẫn stateless, không bị thu hồi
  ngay cùng refresh token. Logout thiếu/sai cookie không xác định được phiên hiện
  tại để revoke; logout-all cần access token hợp lệ vẫn có sẵn. Các client độc lập
  cần phối hợp refresh, không có replay grace window. Không đổi password/email flows.
- Hồ sơ chưa có version/ETag, autosave, lịch sử sửa hay realtime giữa tab/thiết bị.
  Profile thiếu row UserProfile bị khóa edit và API trả 404, chưa tự tạo/backfill.
  Validation chỉ áp dụng field được gửi, không tự sửa dữ liệu legacy. Chưa có UI
  đổi privacy settings; sở thích chưa nối AI matching. Bài/comment của mình dùng
  tên/avatar session; tab khác hoặc người khác có thể giữ DTO cũ đến khi đọc lại.
  Website yêu cầu URL đầy đủ HTTP(S), bare domain/FTP trả 400. Avatar/cover crop
  giữa tự động, chưa có kéo chỉnh vùng crop; nhiều thiết bị ghi dùng commit cuối.
  Ảnh legacy base64 không tự migrate, có thể thay/gỡ và có fallback URL lỗi.
  Dọn ảnh sau commit là best-effort; cần policy dọn orphan khi storage/process lỗi.
- Bạn bè chưa có realtime/cross-tab sync, màn hình block/unblock hoặc lời nhắn tùy
  chỉnh khi gửi. Search dùng thứ tự API, chưa AI ranking.
  Offset có thể dịch khi người khác ghi; đã dedup/reset sau mutation và có Làm mới.
  Khóa User serialize cả các cặp khác chung user; chưa có unique DB constraint mới
  hoặc cleanup duplicate legacy, writer trực tiếp ngoài service không được bảo vệ.
- Hồ sơ thành viên đã có danh sách bài viết phân trang. Quyền lấy tại thời điểm API đọc;
  thay đổi từ tab/thiết bị khác cần làm mới. URL ảnh `/uploads` đã biết vẫn công khai.
- Hẹn hò có hồ sơ, Khám phá và lọc bán kính theo khu vực, Đã thích bạn,
  Thích nổi bật, Tương hợp, mở chat và hủy tương hợp.
- Tin nhắn đã có hộp thư, lịch sử và gửi TEXT được
  nghiệm thu browser, có nhận realtime/tải bù và mở DIRECT mới từ Friends/Profile.
  Ảnh/PDF, tạo GROUP, Đã xem, typing và quản lý nhóm đã nghiệm thu các ca browser trong FRONTEND_MESSAGES_ACCEPTANCE.md; giới hạn upload Edge/thiết bị thật/race sâu được ghi riêng. Thu hồi và sửa nội dung TEXT đã triển khai/nghiệm thu. Key gửi giữ RAM, reload mất key chưa xác nhận;
  notification/socket side effects best-effort sau commit, chưa có durable outbox.
  Writer DB ngoài service cần focus/reconnect/Làm mới; JWT stateless và revoke ở
  nơi khác không ngắt socket tức thì trước TTL. Chưa cấu hình multi-node adapter.
  Mở DIRECT không bắt buộc friendship theo policy backend cũ; chưa có UI message
  requests. Mọi API writer DIRECT hiện tại dùng pair lock/helper, chưa có unique DB
  theo cặp cho writer/script ngoài service, không gộp lịch sử legacy trùng.
  Tìm kiếm và Thông báo đã nối API nhưng browser vẫn chờ; chưa realtime/push/cài đặt/xóa.
- Draft mất khi reload/đóng tab; không lưu vào localStorage hoặc server.
- Backend chưa có idempotency key cho tạo bài/bình luận: khi mất response, kiểm
  tra feed/bình luận trước khi tự gửi lại để tránh trùng. TEXT messages mới có key
  chống trùng; socket legacy thiếu key không có bảo đảm này. Frontend không tự replay
  thao tác ghi.
- Quyền bài PRIVATE/FRIENDS được backend kiểm soát trên feed/chi tiết/reaction;
  ảnh bài viết/hồ sơ trong `/uploads` vẫn được serve tĩnh công khai. Riêng tệp chat local đã chuyển sang API có quyền truy cập. Không coi URL ảnh là tài nguyên
  đã được bảo vệ riêng tư; cần nhóm backend xử lý trước khi dùng ảnh nhạy cảm.
- Chưa cấu hình production hosting/proxy/cookie/SMTP và chưa làm acceptance test
  toàn hệ thống. `server` có `test:auth:unit`, `test:profile-media:unit` và
  `test:profile-details:unit`, `test:messages:unit`; `npm test` mặc định vẫn là placeholder.
  Lần npm audit trước còn 14 advisories server ở
  dependency có sẵn, không thuộc sharp; chưa thực hiện nâng cấp ngoài phạm vi task.

## 4. Cấu trúc thư mục hiện tại

```text
matching-social-network/
├── PROJECT_STATUS.md                 Trạng thái và điểm tiếp tục chung
├── AGENTS.md                         Quy tắc duy trì trạng thái cho các lượt sau
├── docker-compose.yml                PostgreSQL local
├── client/
│   ├── src/
│   │   ├── app/                      Routes, navigation, title/focus
│   │   ├── layouts/                  AppLayout, AuthLayout
│   │   ├── components/ui/            Brand, Button, Icon, Avatar, UserProfileLink
│   │   ├── features/
│   │   │   ├── auth/                 Login, provider/session, guard, logout
│   │   │   ├── feed/                 FeedPage, PostComposer, PostCard
│   │   │   │                         feedStore, draftStore, feedRuntime
│   │   │   │                         postService, postValidation, feed.css
│   │   │   │                         PostCollection, profilePostsService, PostDetailPage, postDetailService
│   │   │   │                         PostActions, PostEditDialog, ImagePreview
│   │   │   │                         postEditDrafts, postEditValidation, post-actions.css
│   │   │   ├── comments/             CommentsSection, CommentItem, service/store/drafts/validation
│   │   │   │                         comments.css
│   │   │   ├── profile/              MyProfilePage, ProfileEditor, profile.css
│   │   │   │                         profileService/Store/Drafts/Runtime/Validation
│   │   │   │                         ProfileMediaPanel, profile-media.css
│   │   │   │                         profileMediaValidation/Drafts/Store
│   │   │   │                         ProfileDetailsPanel, profile-details.css
│   │   │   │                         profileDetailsValidation/Drafts/Service (dùng chung profileStore)
│   │   │   │                         ProfilePosts, UserProfilePage, member-profile.css, ProfileCover
│   │   │   │                         userProfileService/Store
│   │   │   ├── friends/              FriendsPage, friends.css, friendsService/Store/Memory/Runtime
│   │   │   │                         RelationshipControls, relationshipStore
│   │   │   ├── dating/               DatingPage, DatingProfileEditor, DatingMedia, datingService, dating.css
│   │   │   ├── messages/             MessagesPage, messageService, inboxReader, messages.css
│   │   │   │                         MessageComposer, messageSender, messageDrafts, messageRuntime
│   │   │   │                         MessageActions, MessageEdit, messageRecall/editRuntime (thu hồi/sửa)
│   │   │   │                         MessageRealtimeProvider, messageRealtime/Context, threadReader, threadViewport, visibleReads
│   │   │   │                         StartDirectMessageButton, directConversationService/Opener, direct-message.css
│   │   │   │                         MessageAttachment, messageAttachments, multipart sender và Blob download
│   │   │   │                         CreateGroupPage, groupCreation/controller/service/draft, groupRuntime
│   │   │   │                         readStatusReader, batch service và nhãn Đã xem
│   │   │   │                         typingState/sender, TypingIndicator, realtime typing leases
│   │   │   │                         GroupManagement, groupManagement controller/draft/runtime
│   │   │   ├── search/               SearchPage, search.css, searchService, searchPeopleStore
│   │   │   ├── notifications/        Provider/Bell/Page, context, service/store, notifications.css
│   │   │   ├── home/                 Tổng quan, trang khung, 404
│   │   │   └── development/          Health check API
│   │   ├── services/                 apiClient, api, mediaUrl, currentAuthor, userProfilePath, postPath, searchPath
│   │   └── App.jsx, App.css, index.css, main.jsx
│   ├── scripts/                      authDemo và scripts integration, gồm userProfileIntegration.cjs
│   ├── tests/                        Tests theo feature, gồm userProfile.test.js, fixtures/
│   ├── docs/                         Hướng dẫn theo feature, gồm FRONTEND_USER_PROFILE.md
│   └── README.md, .env.example, vite.config.js
├── server/
│   ├── index.js                      Express, static uploads, routes, Socket.IO
│   ├── modules/                      Các module nghiệp vụ backend
│   │   ├── account/
│   │   │   ├── services/             auth, refreshSession, settings, profileMedia và service khác
│   │   │   └── helpers/              profileImage.helper.js: validation, decode/crop, owned path
│   │   ├── friend/                   friend.service.js, friend.helper.js: khóa cặp, đọc quan hệ, lists
│   │   ├── conversation/             textMessage.service/helper, conversationAccess/Events, directConversation.helper, mediaMessage.service/privateAttachments
│   │   ├── dating/                   hồ sơ/ảnh riêng, gợi ý, lượt thích đến, tương hợp, DIRECT
│   │   └── search/services/          search.service.js: user search + stable ID tie-break
│   ├── database/migrations/          17 migrations, gồm khu vực và bộ lọc khoảng cách Hẹn hò
│   ├── database/mock_data/           Script mock riêng của backend
│   ├── middlewares/                 profileImageUpload.middleware.js và middleware khác
│   ├── utils/                       fileStorage.js và utility khác
│   ├── config/, sockets/             socketAuth: access identity/lifetime, message/notification/call handlers
│   ├── tests/                        token.helper.test.cjs, profileImage.test.cjs, profileDetails.test.cjs, textMessage.test.cjs, socketAuth.test.cjs, backend/stress
│   ├── private_uploads/messages/     Tệp chat riêng tư, gitignored
│   └── uploads/                      File runtime, messages legacy chỉ đọc qua API
├── docs/
│   ├── backend_docs/, backend_todo/, DucPM88/
│   ├── TEST_REPORT_2026_10_29.md
│   └── Speed Dating Data.csv         Dữ liệu AI local chưa commit
└── ml/                               Công việc AI local chưa commit
    ├── phase1.py, phase2.py, inference.py, evaluation.py
    ├── artifacts/phase1/, artifacts/phase2/
    ├── reports/, tests/, requirements*.txt, README.md
    └── .venv/                        Môi trường Python local
```

## 5. Các bước tiếp theo (Next Steps)

1. Nghiệm thu Hẹn hò trên thiết bị thật khi có điều kiện. AI và giới hạn lượt
   Thích nổi bật là các phạm vi riêng. Giữ công việc ml/CSV riêng.
2. **Review bản sửa auth với nhóm backend:** đọc `AUTH_REFRESH_TOKEN_FIX.md`, xác
   nhận rollout cookie cũ cần re-login, strict replay và access JWT TTL. Bản sửa đã
   pass local; chưa push/merge/deploy. Không có migration/reset token cần chạy.
3. Tiếp tục nghiệm thu desktop/mobile các task trước theo checklist
   `FRONTEND_PROFILE_POSTS_AND_DETAIL.md`, `FRONTEND_NOTIFICATIONS.md` và
   `FRONTEND_SEARCH.md`: timeline, chi tiết bài, thông báo và tìm kiếm. Browser đã
   dùng được trong mốc message-send; hộp thư/gửi tin/cuộn/unread đã nghiệm thu.
   Tin nhắn đã hoàn tất lượt nghiệm thu hai phiên trên bố cục mới theo báo cáo;
   kiểm tra thiết bị/IME thật và upload từ Edge là giới hạn tùy môi trường còn lại.
4. Có thể kiểm tra lại `/feed` bằng hai bài demo có sẵn; tạo bài mới cho sửa/xóa.
   Fixture PNG ở `client/tests/fixtures/feed-sample.png`; không sửa dữ liệu có sẵn
   để làm fixture. Lỗi mạng/race đã kiểm tra ở unit/integration, chưa cắt mạng thật ở browser.
5. Trước production, review dependency advisories và cách phục vụ ảnh công khai/
   lưu trữ/dọn orphan với nhóm backend; chưa có thay đổi hosting hoặc nâng cấp tự động.
6. Khi muốn đưa code lên nhóm: review user-profile so với `6c6dda4` (hợp đồng ở
   `USER_PROFILE_VIEW_API.md`), friends so với `d8bd388` (backend lock/read
   contract ở `FRIEND_ACTIONS_FIX.md`), profile-details so với `440ce88`,
   profile-media so với `8131c4d` và
   refresh-token-fix so với `d926689`,
   xác định base PR với nhóm vì chuỗi nhánh đang kế thừa backend Đức; chỉ push/merge
   khi được yêu cầu. Không stage `ml/` hoặc CSV cùng frontend.

Môi trường local: Docker từng bị kẹt vì socket cũ; đã giữ nguyên socket trong
`%LOCALAPPDATA%/Docker/run.codex-backup-20261103`, khởi động lại engine/DB/backend/
Vite và kiểm thử thành công, không reset hoặc xóa volume PostgreSQL.
Lượt message-send 2026-11-04 gặp lại cùng lỗi; đã chuyển riêng Docker/run sang
`%LOCALAPPDATA%/Docker/run.codex-backup-20261104-message-send`, khởi động engine
và dùng nguyên volume hiện tại. Migration mới chạy trước backend mới; API local
trước đó chạy nodemon với NODE_ENV=test; sau dựng lại dùng node index.js với cùng chế độ.

## Quy tắc duy trì file

Theo yêu cầu người dùng, sau mỗi tính năng hoặc sửa đổi quan trọng, **tự cập nhật
file này trước khi báo hoàn tất**: Done, trạng thái mới nhất, file/folder, kiểm thử,
giới hạn và Next Steps. Chỉ ghi Done khi có bằng chứng; phân biệt code đã tồn tại
với code đã chạy/kiểm thử, local với GitHub. Không ghi secrets/token/mật khẩu vào đây.
