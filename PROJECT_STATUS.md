# PROJECT STATUS — Matching Social Network

## 2026-12-11 — Bản thử E5 + Gemini cho Khám phá

- Thêm E5 cục bộ, Gemini nhận diện sở thích trong phần giới thiệu, xếp hạng tối đa 7 ứng viên, retry và E5 dự phòng. Thêm lựa chọn quyền lúc tạo hồ sơ và thu hồi trong cài đặt. Hai nhánh hiện giới hạn ở dữ liệu và tài khoản thử nghiệm.
- Web Preview cục bộ đã xác nhận E5 khi bỏ chọn và Gemini thật xử lý 7/7 ứng viên khi đồng ý từ lúc tạo hồ sơ. Trên bản tích hợp với main đã build frontend và chạy 28 kiểm thử matching thành công. Bước tiếp theo là chuẩn bị môi trường staging Ubuntu tách riêng trên VPS.


Cập nhật **2026-12-11** — AI Chấm điểm cảm xúc & độ tin cậy (PhoBERT) đã được
copy vào `server/modules/ai_service/emotion_trust/` (nguồn:
`../AI_cham_diem_cam_xuc`, giữ nguyên bản gốc). Đã kiểm chứng: 372/372 file,
10,152,432,999 byte, SHA-256 khớp 100% trước khi chỉnh sửa. API FastAPI đã bọc
sẵn (`server.py`: `GET /health`, `POST /api/v1/predict`, `POST /api/v1/predict/batch`,
Swagger `/docs`, cổng 8000); chạy thử bằng TestClient từ vị trí mới (Python 3.14,
CPU, nạp `final_model`): 15/15 kiểm tra đạt. Thay đổi so với bản gốc: chỉ bản copy
đọc ngrok token từ biến môi trường `NGROK_AUTHTOKEN` (bỏ token ghi cứng), README
thêm hướng dẫn; thêm `emotion_trust/.gitignore` (bỏ qua model `*.safetensors`,
`*.pt`, `*.bin`, `*.zip`, `checkpoint-*`, `__pycache__`) → phần sẽ vào Git còn
330 file/8.91 MB; `server/.dockerignore` loại `modules/ai_service/emotion_trust`
khỏi image Node. Chưa tích hợp vào Express/docker-compose, chưa commit/push.
Giới hạn: cổng 8000 trùng api-gateway khi chạy cùng máy; clone từ Git sẽ không có
trọng số model (cần chia sẻ riêng); thư mục `outputs/phobert_emotion_trust_v2/`
(cấp cha + checkpoint-*) là lượt train khác, nhãn viết thường — server dùng `final_model`.

Cập nhật **2026-12-01**. Đã hoàn thành thêm 3 file nội dung viết báo cáo bám sát
3 ảnh template viết và bộ 12 Use Case / 28 lớp thực thể đã chốt trong
`docs/BÁO CÁO ĐỒ ÁN/ẢNH TEMPLATE BIỂU ĐỒ/`:
- `06_Viet_kich_ban_chuan_va_ngoai_le.md` (12 bảng đặc tả Flow & Exception khớp
  đúng 12 Use Case và thông báo lỗi thực tế của ứng dụng),
- `07_Viet_ve_bieu_do_lop_thuc_the.md` (trích danh từ, mô tả 28 lớp thực thể,
  quan hệ số lượng & đối tượng theo mẫu `Viết về biểu đồ lớp thực thể.png`),
- `08_Viet_ve_thiet_ke_lop_thuc_the.md` (chuyển đổi pha phân tích → pha thiết kế
  cho đủ 28 lớp + 17 `<<enumeration>>` theo mẫu `Viết về thiết kế lớp thực thể.png`).
Trước đó cùng ngày đã rút gọn 5 file PlantUML (`01_`–`05_`) về 12 UC / 28 lớp /
28 bảng; lưu ý phát hiện 4 file `02_`–`05_` có dấu hiệu bị gộp cả bản cũ và bản
mới lúc 16:16 (chưa tự ý sửa lại, đã báo người dùng). Không sửa mã nguồn app,
DB, `.env`, `ml/` hay `docs/Speed Dating Data.csv`. Thay đổi local, chưa commit/push.

Mốc trước (**2026-11-09**): Đã nghiệm thu Lưu bài viết bằng hai QA/23 bài:
feed/hồ sơ/chi tiết/menu/Saved/reload,10→20→23,bỏ lưu,quyền xem và đổi user
đạt; API ngắt kiểm tra cả lưu/bỏ lưu/GET xác nhận/retry, desktop/390/320 đạt.
Sửa hai lỗi bỏ sót trang sau thu quyền và cursor cũ sau refresh lỗi; thêm3
tests, tổng375 đạt, lint/build và saved/feed/reactions-realtime đạt. QA dọn,
26 số đếm/hash nghiệp vụ khớp sau mọi suite. API/Vite đã khôi phục, dữ liệu
cũ/Nam/ml/CSV giữ nguyên. Main chunk508.41 kB còn cảnh báo; chưa cảm ứng thật/
screen reader/mất response sau commit qua UI. Cờ lưu giữa tab cần làm mới.
Task tiếp đề xuất nghiệm thu Cài đặt; chưa được duyệt. Chưa commit/push/merge/deploy.

Mốc trước cùng ngày: đã nghiệm thu Thông báo realtime bằng hai QA/nhiều
tab: badge, 12→24→31, đọc một/tất cả, đích bài/lời mời/hồ sơ/chat, PRIVATE,
reload trực tiếp và API gián đoạn/reconnect đều đạt; desktop/390/320 không tràn.
Đã sửa MESSAGE thiếu link, read_all giữ dòng chưa đọc ở tab khác, lệch vị trí
đọc và initial loading/StrictMode. 372 tests, lint/build, notifications HTTP/
realtime và reactions realtime hồi quy đạt. QA An32/Bình1 unread0 đã dọn,
26 số đếm/hash nghiệp vụ khớp sau mọi suite. API/Vite đã khôi phục, dữ liệu
cũ/Nam/ml/CSV giữ nguyên. Main chunk cảnh báo 508.30 kB; còn thiết bị thật/
screen reader/badge 99+/mất phản hồi lúc ghi qua UI. Chưa commit/push/merge/deploy.

Mốc trước cùng ngày: đã nghiệm thu UI khung ảnh và Chia sẻ: đủ bốn điểm
mở card + gallery ảnh, đúng media/quay vòng/thumbnail/một ảnh/retry lỗi, copy
link, 15→17 hội thoại, note/DIRECT/GROUP/nhận tin/mở bài/quay lại, PRIVATE.
Đã sửa avatar bị kéo ngang, vòng Tab/Shift+Tab, focus sau đóng/scroll và portal
Share. UI desktop/390/320 đạt; DB bốn TEXT/không PostShare. 368 client tests,
lint/build, photos/share integrations đạt. Hai lượt QA dọn, 24 counts/hashes
khớp baseline, dữ liệu cũ và ml/CSV giữ nguyên. API/Vite đang chạy. Main chunk
cảnh báo 507.44 kB; còn điện thoại thật/mạng lỗi UI/clipboard từ chối/screen reader.
Thay đổi local, chưa commit/push/merge/deploy.

Mốc trước cùng ngày: đã hoàn tất đồng bộ cảm xúc realtime: PostCard dùng
chung và danh sách đang mở nhận thêm/đổi/gỡ; my_reaction đúng từng user/nhiều
tab. Socket auth hiện có, watch theo quyền/viewport, hint sau commit; reconnect,
mutation race và thu quyền xóa dữ liệu cũ. Đã sửa dialog tự đóng khi tổng về 0.
368/368 client tests, 15 backend tests, lint/build, realtime integration thật
và feed/saved/reactionPeople/notification-realtime hồi quy đạt. UI hai QA và
hai tab cùng user, desktop/390/320 đạt. QA dọn, 24 số đếm/hash khớp sau cả
hồi quy; API/Vite đang chạy. Main chunk cảnh báo 507.38 kB; chưa điện thoại
thật/ngắt mạng UI/multi-node. Chỉ local, chưa commit/push/merge/deploy; giữ ml/CSV.

Mốc trước cùng lượt: đã hoàn tất nghiệm thu Hẹn hò qua UI hai tài khoản QA:
tạo hồ sơ/4 ảnh, ảnh chính/xem trước, lọc tuổi/giới tính/khoảng cách, ẩn/hiện,
LEFT/RIGHT/SUPER/hạn mức, thích lại/match, chat hai chiều/reload, hủy tương hợp
giữ lịch sử và khóa gửi hai bên. DB đúng 4 swipe/1 match inactive/2 TEXT;
24 số đếm/hash dữ liệu cũ khớp sau dọn QA. Không sửa source Hẹn hò lượt này.
Đã phục hồi Docker/DB/API/Vite bằng volume cũ. Task realtime đã được triển
khai và xác minh ở mốc mới nhất phía trên.
Thay đổi local, chưa commit/push/merge/deploy; giữ nguyên ml/CSV.

Mốc trước cùng ngày: đã triển khai danh sách người bày tỏ cảm xúc: bấm
icon/tổng mở dialog desktop hoặc sheet mobile, Tất cả/6 tab có số đếm,
avatar/tên/link hồ sơ, tải thêm/làm mới và trạng thái rỗng/lỗi/mất quyền.
352 tests, ESLint/build và reactionPeople integration đạt. Chrome đã mở từ
feed/profile/detail/saved, tải 20→26, đủ bộ lọc, keyboard/focus/đóng/mở hồ sơ,
desktop/390×844/320×740, mất quyền rồi khôi phục khi dialog đang mở đều đạt.
Đã dọn QA, 16 số đếm và 16 hash nghiệp vụ khớp baseline; dữ liệu cũ giữ nguyên.
Thay đổi local, chưa commit/push/merge/deploy; giữ nguyên ml/CSV.

Mốc trước cùng ngày: đã triển khai bộ chọn 6 cảm xúc cho PostCard dùng chung
trên feed/profile/detail/saved: thêm, đổi, gỡ, icon/nhãn/tổng; hover, nút mở,
chạm giữ và bàn phím. 340 tests, lint/build, feed/saved integration đạt.
Chrome: chọn đủ 6 loại trên bài QA, gỡ/chọn LIKE/reload, focus/Escape/click
ngoài; desktop và 390×844/320×740 đạt. Đã sửa bảng chọn lấn scrollbar ở 320.
Fixture gồm thông báo/delivery logs đã dọn; 15 số đếm và 15 hash nghiệp vụ
khớp baseline. Chưa nghiệm thu chạm giữ trên điện thoại thật hoặc mạng lỗi UI.
Thay đổi local, chưa commit/push/merge/deploy; giữ nguyên ml/CSV và dữ liệu cũ.

Mốc trước cùng ngày: đã kiểm tra service frontend → Vite proxy → API →
PostgreSQL cho đăng bài chữ/ảnh, bình luận/trả lời, thích/bỏ thích, sửa/xóa,
lưu/bỏ lưu và chia sẻ link qua chat. Các integration HTTP/DB thật đều đạt.
Phát hiện và sửa race khi cùng user thích bài đồng thời: 24 request trước sửa
để lại 18 reaction, sau sửa còn đúng 0. Fixture đã dọn; 15 số đếm model và
13 hash bảng nghiệp vụ khớp baseline, không có cặp reaction trùng trong DB.
Tại mốc API trước, giao diện chỉ gửi LIKE; UI chọn đủ 6 loại đã được bổ sung ở trên.
Đã bật lại Docker/DB/API/Vite hiện có. Tại lượt API trước chưa thao tác browser UI.
Thay đổi local, chưa commit/push/merge/deploy; giữ nguyên ml/CSV và dữ liệu cũ.

Mốc trước **2026-11-07**. Đã thiết kế lại Hẹn hò theo hướng Facebook Dating:
menu bên trái, thẻ ảnh/tên/tuổi lớn, nút tròn, lưới lượt thích, xem hồ sơ qua
dialog, tách Hồ sơ/Bộ lọc và xem trước hồ sơ. 328 tests, lint/build và dating
integration đạt. Chrome desktop, mobile giả lập 390×844/320×740 đã kiểm tra.
Người dùng đã xem và chấp nhận giao diện mới, xác nhận không cần rollback.
Đã duyệt task nghiệm thu trọn luồng bằng hai tài khoản. Lượt tiếp tục đã xác
nhận qua UI: tạo hai hồ sơ/4 ảnh, đổi ảnh chính và lưu bộ lọc. Computer Use
lại tự dừng do không xác minh chắc URL khi chuyển cửa sổ; phần thích/match/
chat/hủy còn chờ. Đã dọn đủ fixture, số đếm/hash Nam khớp trước lượt thử.
Đã lưu bản trước chỉnh sửa và bộ khôi phục có kiểm tra hash, chạy thử đạt.
Giữ nguyên 12 tài khoản mẫu/24 ảnh/3 lượt thích đến Nam và lịch sử/bộ lọc cũ.
Các mốc khung ảnh bài viết/Chia sẻ/redesign trước vẫn giữ; nghiệm thu trực quan
riêng của khung ảnh bài viết và Chia sẻ vẫn còn chờ.
Đã khôi phục lỗi đăng nhập mất kết nối: Vite :5173 và API :3000 đều đã tắt,
DB :5433 vẫn healthy. Khởi động lại hai tiến trình nền; HTTP health và đăng
nhập/đọc hồ sơ/đăng xuất bằng QA qua localhost và 127.0.0.1 đều đạt.
Đây là trạng thái workspace local, không phải xác nhận code đã được đẩy lên GitHub.

## Mốc hiện tại — Bộ tài liệu PlantUML thiết kế hệ thống cho Visual Paradigm (2026-12-01)

Đã rút gọn và vẽ lại đồng bộ toàn bộ 5 file Markdown chứa mã PlantUML tại
`docs/BÁO CÁO ĐỒ ÁN/ẢNH TEMPLATE BIỂU ĐỒ/` từ đúng sơ đồ Use Case tổng quan do
người dùng cung cấp (**2 tác nhân**, **12 Use Case**):

- `01_Bieu_do_Usecase_tong_quan_he_thong.md`: Khớp chính xác 100% ảnh Use Case
  của người dùng (`Người dùng (User)`, `Quản trị viên (Admin)`, 12 UC từ
  `Đăng kí tài khoản` đến `Quản lý cho quản trị viên`, `Tương tác với bài viết`
  `<<Include>>` `Quản lý bình luận`).
- `02_Bieu_do_lop_thuc_the.md`: 1 biểu đồ lớp thực thể pha phân tích rút gọn còn
  **28 lớp cốt lõi** (loại bỏ các bảng phụ như quảng cáo, huấn luyện AI, OAuth,
  hashtag, tìm kiếm…; không khung package, giống ảnh `Biểu đồ lớp thực thể.png`).
- `03_Thiet_ke_lop_thuc_the.md`: 1 biểu đồ thiết kế lớp thực thể ánh xạ 1-1 gồm
  **28 lớp có kiểu dữ liệu + tham chiếu đối tượng** và **17 `<<enumeration>>`**
  nối `o--` giống ảnh `Thiết kế lớp thực thể.png`.
- `04_Thiet_ke_co_so_du_lieu.md`: 1 biểu đồ ERD vật lý tông vàng cam gồm **28
  bảng / 8 schemas** khớp migrations thực tế (phân biệt FK vật lý nội schema nét
  liền và FK logic liên schema nét đứt).
- `05_Thiet_ke_bieu_do_tuan_tu.md`: **12 biểu đồ tuần tự** theo chuẩn BCE
  (`actor` / `boundary` / `control` / `entity`, `autonumber`) khớp 1-1 cho đúng
  12 Use Case đã chốt, chỉ sử dụng thực thể thuộc 28 lớp cốt lõi.

- `06_Viet_kich_ban_chuan_va_ngoai_le.md`: 12 bảng đặc tả kịch bản chuẩn (Flow)
  và ngoại lệ (Exception) theo đúng cấu trúc `Kịch bản chuẩn và ngoại lệ (cho từng chức năng).png`,
  khớp 1-1 với 12 Use Case đã chốt và lỗi thực tế trong hệ thống.
- `07_Viet_ve_bieu_do_lop_thuc_the.md`: Nội dung viết cho mục 2.4.2 theo mẫu
  `Viết về biểu đồ lớp thực thể.png` (trích danh từ, liệt kê 28 lớp thực thể &
  thuộc tính, quan hệ số lượng và quan hệ đối tượng).
- `08_Viet_ve_thiet_ke_lop_thuc_the.md`: Nội dung viết cho mục 2.4.3 theo mẫu
  `Viết về thiết kế lớp thực thể.png` (bổ sung ID, kiểu dữ liệu Node.js/PostgreSQL,
  17 `<<enumeration>>` và thuộc tính tham chiếu đối tượng cho đủ 28 lớp).

Xác minh: chạy script kiểm tra tĩnh Node.js cho bộ tài liệu: 12/12 tên Use Case
trong `06_` khớp nguyên văn với `01_`, đủ 28/28 lớp thực thể trong `07_` và `08_`,
đủ 17/17 `<<enumeration>>` trong `08_`. Phát hiện riêng 4 file `02_`–`05_` bị dính
hai bản (55 lớp cũ + 28 lớp mới) sau mốc 16:16 nên giữ nguyên và báo người dùng
quyết định. Chưa render ảnh trực tiếp bằng PlantUML hay Visual Paradigm; chưa
chép trực tiếp vào `.docx`. Không sửa mã nguồn app, DB, `.env`, `ml/` hay CSV;
thay đổi local, chưa commit/push/merge/deploy.

## Mốc trước — Nghiệm thu và sửa Lưu bài viết (2026-11-09)

Hai QA An/Bình tách origin127.0.0.1/qa-saved.localhost, giữ Nam ở localhost.
23 bài của Bình, bài21 FRIENDS, An lưu22 bài ban đầu; bài23 có sẵnLOVE1/
comment1. Lưu23 qua UI rồi đi feed→hồ sơ→chi tiết→menu avatar→Saved/reload:
cờ lưu đúng, reaction/comment giữ nguyên.10→20→23 theo23..01 không thiếu/
trùng. Bỏ lưu12/22 bằng Enter/chuột gỡ card, khóa tải thêm đến khi làm mới.

Đổi22 PRIVATE khi đang xem: card gỡ realtime nhưng offset cũ làm mất13 ở
trang2 (chỉ19 card). Đã sửa feedStore đánh dấu Saved cần làm mới sau gỡ bài
mất quyền/xóa; version riêng ngăn GET refresh đang chờ xóa nhắc mới. Thử lại
UI:9 card/khóa tải tiếp; refresh rồi10→20→22 đủ bài trừ22. Xóa mềm20/hủy bạn
loại20/21 sau refresh; block gỡ card, Saved rỗng; unblock/refresh trả PUBLIC.
Card ngoài vùng watch cần đọc/tương tác lại, không khẳng định gỡ tức thì.

Bình Saved rỗng→tự lưu23 chỉ một bài; An logout/login Bình trên cùng origin
chỉ thấy một bài Bình, đổi lại An thấy bộ An. Không lẫn cache hoặc đụng Nam.
API ngắt: Bình bỏ lưu23/lưu19 đều yêu cầu Kiểm tra trạng thái lưu; GET sau
phục hồi xác nhận23 vẫn lưu/19 chưa lưu, không tự replay. Thao tác chủ động
sau kiểm tra thành công. An refresh lỗi có retry; phát hiện Xem thêm giữ
cursor cũ dù card đã xóa. Sửa clearOnRefresh xóa cả cursor/hasNext. Thử lại
API ngắt:0 card/retry1/Xem thêm0; bật API/retry trả trang đầu10 bài.

Desktop/390×844/320×740 không tràn ngang, Enter/Space hoạt động. Mobile bỏ
lưu19, mở chi tiết/quay lại `/saved`, tải đủ19 bài còn khả dụng23,18..01.
375/375 client tests (thêm3 ca Saved, tổng Saved12), lint/build đạt. Ba suite
saved/feed/reactions realtime qua HTTP/Socket.IO/PostgreSQL thật đạt. Main
508.41 kB cảnh báo, không đổi ngưỡng. Không migration/dependency mới.

DB cuối UI An22 hàng lưu/Bình1, LOVE1/comment1 giữ nguyên, không duplicate/
notification. Dọn đúng hai QA và23 bài/quan hệ/token/credentials. Sau UI và
mọi suite,26 số đếm/hash bằng baseline: Account36/User34/Post27/Reaction28/
Notification37/Message31. ml/CSV giữ nguyên, bốn tab QA đóng/viewport reset.
API node index.js/NODE_ENV=test PID30268, Vite PID23804; healthOK/login200.
Không đổi .env/reset DB/volume. Chưa commit/push/merge/deploy.

Chi tiết `client/docs/SAVED_POSTS_UI_ACCEPTANCE_2026_11_09.md` và
`client/docs/FRONTEND_SAVED_POSTS.md`; screenshot/snapshot audit ngoài repo
ở visualization session01a1b555-b208-7961-b0b5-d2005ff482eb (`saved-*`).
Còn cảm ứng thật/screen reader/mất response sau commit qua UI; cờ lưu tab
khác cần refresh. Task tiếp đề xuất Cài đặt, chờ duyệt; không lặp Saved.

## Mốc trước — Nghiệm thu và sửa Thông báo realtime (2026-11-09)

Hai QA An/Bình, hai tab An và một tab mobile bổ sung. IAB dùng 127.0.0.1 cho
An và qa-notify.localhost cho Bình để tách cookie, giữ phiên Nam localhost.
Edge phản hồi lỗi công cụ, phần chính hoàn tất ở IAB. Dữ liệu ban đầu 26
SYSTEM chưa đọc, một bài An PUBLIC/bài Bình PRIVATE và một DIRECT QA.

Bình thích/bình luận/gửi request/TEXT qua UI: badge An 26→27→28→29→30 ở hai
tab, Bình vẫn 0. Giữ 24 dòng cũ và nút tải mới; ba trang 31 mục không trùng.
Sau sửa, live comment giữ top dòng đang đọc 475.921875 px trước/sau (trước
sửa lệch 46 px). Đọc một/tất cả đồng bộ badge và trạng thái từng dòng; lọc
Chưa đọc tải lại hiện rỗng. MESSAGE mở chat/đúng TEXT, request mở lời mời,
accept tạo FRIEND_ACCEPT bên Bình/mở đúng hồ sơ An. Comment mở bài/bình luận;
notification tới PRIVATE không cấp quyền, trang đích từ chối rõ ràng.

Sửa `notificationService.js` nhận conversation_id hợp lệ và messagePath;
URL/ID sai không tạo đích tùy ý. `notificationStore.js` áp read_all lên mọi
dòng đã tải, bỏ response cũ; start khởi động lại GET bị StrictMode cleanup
hủy, hint trong GET đầu đọc bù thay vì kẹt loading/trang trống. Page chụp
vị trí dòng trước store publish rồi bù layout; giữ chỗ nút tải thêm/disabled
khi có cập nhật, không chèn dòng tự động hoặc tiếp offset đã dịch.

Đã tạm ngắt riêng API local, giữ Vite/DB: Làm mới báo lỗi, count không giả 0.
Tạo một SYSTEM QA trong DB rồi bật API: hai tab tự reconnect/badge 1; tab cũ
giữ 31 mục, chưa chèn thông báo offline. Thử tải lại thấy đúng một mục mới;
đọc xong cả hai về 0. API đang chạy Hidden PID 31252, health OK/Vite login 200,
không sửa .env, migration, backend feature hoặc dependency trong task này.
Đây là gián đoạn API thật, không phải ngắt Internet toàn máy.

Desktop/390×844/320×740, card dài/toolbar/header/badge/cuộn đạt; pageWidth
375/305 không vượt viewport 390/320. Không Uncaught error; lỗi request khi
ngắt API là dự kiến. IAB QA tabs đóng/viewport reset; tab Edge cũ không còn
thuộc session điều khiển, không đóng các tab khác của người dùng.

372/372 client tests (4 ca mới), ESLint/build đạt, main 508.30 kB cảnh báo.
Notifications HTTP/realtime và reactions realtime integration thật đạt;
bổ sung assertion MESSAGE route/read_all rows trong runtime hai phiên.
DB UI: An 32 (SYSTEM 27/LIKE 1/COMMENT 2/REQUEST 1/MESSAGE 1), Bình 1 ACCEPT,
unread 0 hai bên; đúng 1 request accepted/friendship/reaction/comment/TEXT.
Dọn toàn bộ QA/profile/token/post/chat/thông báo/delivery log và credential.
26 counts/hashes khớp trước/sau UI và sau mọi suite, gồm FriendRequest và
UserNotificationSetting; Nam/dữ liệu cũ giữ nguyên. Account 36/User 34/Post 27/
Reaction 28/Notification 37/Message 31. ml/CSV nguyên trạng, không commit/push.

Chi tiết `client/docs/NOTIFICATIONS_UI_ACCEPTANCE_2026_11_09.md`, docs
FRONTEND_NOTIFICATIONS đã cập nhật. Screenshot notifications-ui-* và JSON
notification-ui-live-anchor/pages/evidence/before/after/final-after trong
visualization session hiện tại. Còn điện thoại thật/screen reader, badge 99+
và mất response đúng lúc ghi qua UI; race/uncertain có unit/integration.
Push hệ điều hành, UI xóa và multi-node/outbox là phạm vi khác.

## Mốc trước — Nghiệm thu UI khung ảnh và Chia sẻ (2026-11-09)

Ảnh: feed mở 4/5→5/5 ngoài preview, ArrowRight quay vòng 5→1, thumbnail 3,
hồ sơ 2, saved 3, detail 5 và gallery 8→media 5 đúng. Xem bài gốc rồi quay lại
`/profile?tab=photos`; một ảnh 1/1 không prev/next. URL QA 404 hiện retry,
nguồn chưa sửa vẫn lỗi; sửa riêng URL rồi retry tải đủ 1000 px, không alert.
Desktop 1280×720, 390×844/320×740 viewer không tràn, thumbnail cuộn riêng.
Keyboard/focus/đóng/scroll đã thử; PRIVATE của chủ bài mở được.

Chia sẻ mở từ feed/profile/saved/detail. Copy toast và clipboard đúng URL.
15→17 hội thoại, tìm Bình/nhóm, giữ note/đích khi đóng mở, DIRECT/GROUP gửi
nhận đúng; link public mở bài rồi quay lại chat nguồn. Bình gửi nhóm ở viewport
mobile. PRIVATE chỉ gửi URL, người nhận thấy Nội dung không còn khả dụng,
không có ảnh/preview/nội dung riêng tư. DB đúng 4 TEXT/key riêng, 0 PostShare,
1 save QA. Hai phiên dùng 3 QA và 17 chat (GROUP 3 thành viên).

Sửa `sharing.css` span nội dung không áp flex lên Avatar, đo lại 38×38.
Thêm `components/ui/dialogFocus.js` dùng photo/share, vòng Tab/Shift+Tab
giữ focus vào control enabled/hiện và cuộn control vào vùng nhìn. Share portal
ra body, khóa/khôi phục overflow; close native modal trước khi trả focus về
trigger vì trước đó trigger còn inert. Trả focus preventScroll, giữ vị trí
trang. Đã kiểm tra lại riêng vòng focus trong dialog dài; nút cuối nằm trong
dialog, Tab về nút đầu/scrollTop 0. Không sửa business service/backend/dependency.
`postShareIntegration.cjs` dọn delivery logs theo notification IDs fixture.

368/368 client tests, ESLint/build đạt. Photos/share integration HTTP/API/DB
thật đạt, gồm quyền/block/unfriend/delete, mixed video, gỡ ảnh, lost-response/
lookup/dedup và người gửi mất quyền/thành viên bị loại. Main chunk 507.44 kB
cảnh báo, viewer/share lazy-load. Lỗi UI được thử lại bằng bàn phím/layout thật.

Hai lượt QA (lượt sau chỉ kiểm tra focus) đã dọn account/profile/token, 4 bài/
8 file/lượt, 17 chats/members/messages/receipts, saves, notification/log.
24 số đếm/hash khớp baseline ở cả hai lượt, Nam/dữ liệu cũ giữ nguyên.
Account 36/User 34/Post 27/Reaction 28/Conversation 16/Message 31/Notification 37.
Credentials thử đã xóa, tab QA đóng, viewport IAB/Edge reset; health OK/login 200.
Edge có CDP/capture lỗi sau resize, quan sát lại không replay send; screenshot
mobile cuối từ IAB đúng kích thước. Không coi lỗi công cụ đó là bug sản phẩm.

Chi tiết `client/docs/POST_PHOTOS_SHARE_UI_ACCEPTANCE_2026_11_09.md`, đã cập
nhật hai docs feature. Screenshot photos-ui-* / share-ui-*, before/after hash
và evidence 4 tin ở visualization session hiện tại. Còn điện thoại thật/pinch/
swipe/screen reader, clipboard từ chối, offline/uncertain/logout qua UI; các
ca quyền/lifecycle sâu vẫn là unit/integration. Chưa phát video UI/zoom tùy
chỉnh. Không commit/push/merge/deploy; ml/CSV nguyên trạng.

## Mốc trước — Cảm xúc bài viết đồng bộ realtime (2026-11-09)

Dùng chung socket đã xác thực của messageRealtime. Card gần viewport và
dialog dùng cùng watch có refcount, ACK/nonce/retry; giới hạn server 128
watch/8 kiểm quyền đồng thời, không phát lại thao tác khi offline. Sau commit
thêm/đổi/gỡ/visibility/delete phát hint chỉ post_id/kind, kiểm quyền từng user
và rời room bị thu quyền. Client GET lại bằng phiên của mình, không nhận
my_reaction/counts/tên từ actor. Unfriend bổ sung access hint, block đã có.

Feed gộp hint, chặn response cũ/abort, chờ local write/refresh, giữ khóa ghi
chưa rõ kết quả đến GET đối chiếu rõ ràng. Danh sách đọc lại các trang đã tải
nguyên tử, giữ tab/scroll, hint khi đang đọc tạo một lượt bù; mất quyền xóa
tên/counts. Tổng về 0 vẫn giữ dialog và trigger để trả focus, thêm lại tự hiện.
GET bài và danh sách private/no-store. Không dependency/migration/.env mới.

368 client tests (16 ca mới), 6 backend watch + 9 message/auth/media tests,
ESLint/build đạt. Realtime integration dùng HTTP/Socket.IO/PostgreSQL thật:
6 loại/toggle/DELETE, hai tab cùng user và user khác, hai trang list/filter
rỗng, offline/reconnect, private/invalid watch, unfriend/block/visibility/
delete/room revoked, rollback không event và logout đạt. Hồi quy feed/saved/
reactionPeople/notification-realtime đạt. Main bundle 507.38 kB cảnh báo;
dialog lazy-load, chưa tối ưu bundle.

UI IAB và Edge: Bình LOVE→HAHA→gỡ tự cập nhật card và dialog An; An vẫn
chưa chọn. Tổng 0 giữ filter/dialog, thêm lại hiện đúng. Hai tab An đồng bộ
HAHA→WOW trong khi Bình giữ LOVE; sheet Bình đang mở nhận WOW của An.
Desktop/390×844/320×740, không tràn trang; tab list cuộn riêng; không console
error. Viewport reset, QA tabs đóng. QA/post/reactions/notification/log và
credential thử đã dọn. 24 counts/24 hashes khớp baseline sau UI và hồi quy;
Nam và dữ liệu cũ giữ nguyên. Account36/User34/Post27/Reaction28/Notification37.

Chi tiết `client/docs/FRONTEND_POST_REACTIONS_REALTIME.md`; screenshot
reaction-realtime-list/mobile-390/mobile-320 và reaction-ui-before/after,
reaction-final-after trong visualization session hiện tại. Chưa thiết bị
cảm ứng thật/screen reader/ngắt mạng UI; offline/reconnect đã thử socket thật.
Offset list có thể dịch trong lúc ghi; dedup và lượt hint/focus/Làm mới đọc bù.
Socket adapter hiện một process/in-memory; chưa xác minh multi-node/outbox.
Không realtime bài mới/nội dung sửa/bình luận trong task này.

API đã restart để nhận handlers mới, API health/Vite login 200; Docker DB
healthy dùng volume cũ. Không commit/push/merge/deploy; ml/CSV nguyên trạng.

## Mốc trước — Nghiệm thu Hẹn hò đạt

Hai QA chính và ba hồ sơ phụ, dùng bộ lọc tuổi 58–61 tách khỏi mẫu. UI đã tạo
hai hồ sơ/2 ảnh mỗi người, đổi ảnh chính An/xem trước 2/2, lưu bộ lọc hai
chiều. Bán kính 1 km loại Bình; 500 km hiện Bình cách khoảng 56 km; tạm ẩn/
hiện An phản ánh đúng bên Bình sau làm mới. Bỏ qua, Thích thường và SUPER
đúng đối tượng; dùng xong SUPER khóa nút cho hồ sơ khác. Đã thích bạn hiện
nhãn Thích nổi bật; Bình thích lại An tạo tương hợp cả hai phía.

Mở chat từ match, mỗi bên gửi/nhận 1 TEXT trực tiếp; reload còn tin. Hủy
tương hợp xóa thẻ hai phía; chat đang mở bên Bình tự chuyển chỉ đọc, mở lại
bên An cũng chỉ đọc, giữ lịch sử/không còn composer. DB xác nhận 4 swipe,
đúng 1 match inactive/1 conversation/2 TEXT+1 SYSTEM, hai hồ sơ chính 2 ảnh.
Desktop Edge và UI hẹp tích hợp, 390×844/320×740 cho chat/chỉ đọc/điều hướng/
tương hợp rỗng không tràn; không Uncaught error. Viewport reset, QA tabs đóng.

Dọn đúng 5 account/profiles/preferences, 7 media/files, swipe/match/chat/
members/messages/receipts và notification/delivery log; credential file đã
xóa. 24 số đếm/24 hash bảng nghiệp vụ khớp baseline, Nam/dữ liệu cũ giữ nguyên.
Baseline hiện 33 SwipeInteraction (đã có trước thử), 36 Account/34 User,
32 DatingProfile/44 DatingMedia/10 DatingMatch/16 Conversation/31 Message.
Không sửa source app/chạy suite mới trong phần nghiệm thu. Chi tiết:
`client/docs/DATING_UI_ACCEPTANCE_2026_11_09.md`; bằng chứng dating-ui-evidence,
before/after, chat/read-only screenshots trong visualization session hiện tại.

Lúc bắt đầu Docker/DB/API/Vite đều tắt; Docker stale userAnalyticsOtlpHttp.sock.
Đã chuyển riêng AppData/Local/Docker/run sang
run.codex-backup-20261109-dating-realtime và bật lại Docker, dùng nguyên
container msn_postgres/volume cũ, healthy. API/Vite chạy Hidden, không sửa .env.
Edge upload bị thiếu quyền file URLs: dùng trình duyệt tích hợp cho ảnh Bình;
không đổi quyền extension. CDP timeout đã quan sát lại và dùng bàn phím.
Chưa điện thoại cảm ứng thật hoặc fault injection mạng trong UI Hẹn hò.

Người dùng đã duyệt bước tiếp realtime cảm xúc. Phần này đã được hoàn tất
ở mốc mới nhất phía trên. Tiếp tục giữ workspace local, không commit/push/deploy.

## Mốc trước — Danh sách người bày tỏ cảm xúc 2026-11-09

ReactionSummary là nút mở ReactionPeopleDialog lazy-load trên PostCard dùng
chung. Dialog desktop/sheet mobile có Tất cả và 6 tab kèm số đếm, avatar/tên/
icon/link hồ sơ, nhãn Bạn, tải thêm 20 dòng/lần, làm mới và trạng thái tải/rỗng/
lỗi/thử lại. Arrow/Home/End chọn tab; native modal giữ nền inert/khóa cuộn,
vòng Tab/Shift+Tab, Escape/nút đóng/backdrop và trả focus đã kiểm tra.

Service/store đọc mới theo post/account, chuẩn hóa sparse counts, kiểm tra
payload/meta, gộp load-more và dedup user. Đổi tab/refresh/đóng hủy request,
không nhận phản hồi muộn; 401/403/404 xóa tên/count/pagination. Đọc bằng API
GET reactions đã có; thêm tie-break reaction_id DESC và private, no-store
cho GET. Không dependency/migration/endpoint mới hoặc reset dữ liệu.

352/352 unit tests (12 test mới), lint/build và
`node client/scripts/reactionPeopleIntegration.cjs` đạt. 7 QA account qua Vite
→ API → DB thật: 6 loại/user/row, 3 trang cùng timestamp ổn định không trùng,
auth/header/validation, shared collection data, store round-trip/đổi/gỡ/tab
rỗng; PUBLIC/FRIENDS/PRIVATE, unfriend, block với tác giả hai chiều, đổi quyền
và soft-delete khi đã tải đều xóa danh sách đúng.

Chrome UI: 26 reactor + 1 tác giả QA, mở từ feed/profile/detail/saved, tải
20→26, lọc 6/5/5/5/5/0, mở đúng hồ sơ, Home/End/ArrowLeft/Escape/Tab/Shift+Tab,
click đóng và backdrop. Phát hiện/sửa Shift+Tab ra ngoài hộp thoại. Desktop,
390×844/320×740: tên dài và sheet/tabs/footer/scroll đúng, panel không tràn
ngang. Đổi riêng bài QA sang PRIVATE khi modal mở, làm mới xóa sạch tên/
counts; khôi phục PUBLIC rồi Thử tải lại được 20/26. Không Uncaught error.

Viewport reset, tab QA đóng; Nam giữ phiên, thao tác lưu/bỏ lưu chỉ trên bài
QA. Dọn 27 account/profile UI và toàn bộ fixture integration, gồm thông báo/
delivery log. 16 số đếm và 16 hash bảng nghiệp vụ khớp baseline: Account 36,
User 34, Post 27, PostMedia 21, PostReaction 28, Comment 21, CommentLike 16,
SavedPost 15, PostShare 10, Notification 37, Friendship 20, UserBlock 5,
Conversation 16, ConversationMember 40, Message 31, NotificationDeliveryLog 32.
API đã nạp thay đổi và chạy nền Hidden; Vite/DB giữ môi trường cũ.

Chưa nghiệm thu thiết bị cảm ứng thật/screen reader, ngắt mạng thật qua UI
hoặc realtime. Offset có thể dịch khi phiên khác thay đổi, dùng Làm mới để
đọc từ đầu; dialog không tự ghi đè counts card. Build đạt, có cảnh báo main
chunk 503.29 kB; dialog ở chunk riêng. Các nghiệm thu Hẹn hò/ảnh/chia sẻ cũ
vẫn còn chờ, lượt này không thay thế chúng. Tài liệu
`client/docs/FRONTEND_REACTION_PEOPLE.md`; source mới ở `client/src/features/reactions/`,
tests/script riêng. Ảnh reaction-people-desktop/mobile-390/mobile-320/unavailable.png,
reaction-people-data-before/after.json và runtime logs ở visualization session
hiện tại; không token/password. Chưa commit/push/merge/deploy, ml/CSV giữ nguyên.

## Mốc trước — Bộ chọn 6 cảm xúc bài viết 2026-11-09

PostReactionButton và ReactionSummary nối vào PostCard trên mọi collection.
Nút chính thích/gỡ; mũi tên mở 6 lựa chọn, hover desktop và giữ touch/pen.
Menu có aria-checked/expanded, Arrow/Home/End/Escape/Tab, focus và đóng ngoài.
Icon/nhãn/màu theo cảm xúc hiện tại, tổng và 3 icon phổ biến theo server.
Portal giữ trong viewport; dùng max-width theo phần trăm để tránh scrollbar.
Không thêm dependency, sửa backend hoặc migration cho task UI này.

postService nhận type, kiểm tra receipt; toggleLike giữ tương thích. Store
gộp bấm lặp theo bài, giữ content/comments/saved, không xếp hàng lựa chọn.
Mất phản hồi/timeout/5xx/payload sai khóa thao tác, chỉ GET đối chiếu theo nút
Kiểm tra trạng thái; GET thất bại giữ khóa, 404 gỡ card, không tự gửi lại POST.

340/340 unit tests (12 test mới), ESLint, build và feed/saved HTTP integration
đạt. Frontend service/store thật kiểm tra đủ 6 loại, hai user độc lập,
đọc lại feed/profile/detail/saved, dedup và mất phản hồi sau commit/GET/đổi tiếp.
Chrome feed mở menu và summary dữ liệu cũ; bài QA riêng đổi đủ 6 loại,
checked/pressed, gỡ loại hiện tại, thích/gỡ LIKE và reload. End/Escape trả focus,
click ngoài đóng. Responsive 390×844/320×740; menu ở x=12..293 trong clientWidth
305 sau sửa, content không tràn. Viewport reset và tab QA đóng.

Đã dọn đúng bài/tài khoản QA, reaction, thông báo và delivery log. Bổ sung
cleanup Notification/NotificationDeliveryLog theo user fixture vào integration:
DB local không cascade chéo schema cho các dòng này. Chạy lại feed đạt và
15 số đếm/15 hash bảng nghiệp vụ khớp trước thử; Account 36, User 34, Post 27,
PostMedia 21, PostReaction 28, Comment 21, CommentLike 16, SavedPost 15,
PostShare 10, Notification 37, Friendship 20, UserBlock 5, Conversation 16,
ConversationMember 40, Message 31. Giữ API/Vite đang chạy, health HTTP 200.

Chưa nghiệm thu touch trên điện thoại thật hoặc ngắt mạng qua browser;
gesture và mạng lỗi có unit/HTTP-store tests. Emoji phụ thuộc hệ điều hành;
chưa có realtime/danh sách người thả cảm xúc, bình luận vẫn LIKE. Các task
nghiệm thu Hẹn hò/ảnh/chia sẻ trước vẫn còn chờ, không coi lượt UI này thay thế.
File chính trong `client/src/features/feed/`, tests `client/tests/reactions.test.js`,
`client/scripts/feedIntegration.cjs`; tài liệu `client/docs/FRONTEND_POST_REACTIONS.md`.
Ảnh post-reactions-desktop/mobile-390/mobile-320.png và reaction-data-before/after.json
ở visualization session hiện tại; chỉ số đếm/hash, không thông tin đăng nhập.
Chưa commit/push/merge/deploy; không sửa .env/ml/CSV hoặc dữ liệu cũ.

## Mốc trước — Kiểm tra thao tác bài viết và lưu DB 2026-11-09

Đã xác nhận endpoint frontend khớp backend: POST `/api/v1/posts` multipart,
POST `/api/v1/posts/:id/comments`, POST `/api/v1/posts/:id/reactions` với LIKE,
POST `/api/v1/comments/:id/likes`; GET đọc lại trả dữ liệu đã lưu. Đối chiếu
trực tiếp Post/PostMedia, Comment/parent_comment_id, PostReaction/CommentLike.
Ảnh lưu file và metadata trong DB. Sửa/xóa mềm, quyền PUBLIC/FRIENDS/PRIVATE,
phân trang và rollback cũng đã kiểm thử, không chỉ kiểm tra response thành công.

Lỗi tái hiện: toggleReaction đọc/tạo/xóa ngoài transaction, 24 request cùng user
để lại 18 dòng reaction. Đã thêm khóa row Post và kiểm tra quyền trong transaction
cho toggle/remove reaction, tính summary trong cùng transaction; notification
chạy sau commit. Không thêm migration hoặc sửa dữ liệu nghiệp vụ hiện có.
File chính: `server/modules/content/services/post.service.js`,
`server/modules/content/helpers/content.helper.js`. Bổ sung đối chiếu DB và
regression trong `client/scripts/feedIntegration.cjs`, `commentsIntegration.cjs`.

Kiểm tra thật qua `localhost:5173/api`: feed, comments, savedPosts và postShare
integration đều pass, fixture tự dọn. Sau sửa, 24 toggle đồng thời còn đúng 0;
LIKE/LOVE/HAHA/WOW/SAD/ANGRY đều lưu/đọc lại đúng, đổi type giữ một dòng,
DELETE gỡ reaction đúng và không ghi lên bài đã xóa; ép lỗi tạo reaction rollback.
Comments gồm hai user, replies, edit/delete, LIKE/unlike, 24 LIKE đồng thời,
quyền và rollback. Saved gồm ghi đồng thời, đọc lại, quyền và rollback.
Chia sẻ hiện gửi note + URL dưới dạng TEXT message, có row trong conversation.messages;
không tạo repost trên feed và không tăng shares_count. 328/328 unit tests,
ESLint, Vite production build, Node syntax checks và diff whitespace đều đạt.

Đã dọn đúng fixture; Account 36, User 34, Post 27, PostMedia 21, PostReaction 28,
Comment 21, CommentLike 16, SavedPost 15, PostShare 10, Notification 37,
Friendship 20, UserBlock 5, Conversation 16, ConversationMember 40, Message 31.
Cả 15 số đếm và 13 hash toàn bảng nghiệp vụ khớp baseline; không có duplicate
post_id/user_id trong post_reactions. Baseline/after và runtime logs tại
visualization session `content-api-check/`, không chứa thông tin đăng nhập.

Ban đầu Docker/API/Vite đều tắt. Docker lỗi stale userAnalyticsOtlpHttp.sock:
đã chuyển riêng Docker/run sang `run.codex-backup-20261109-content-api-check`
trong AppData/Local/Docker rồi khởi động lại. Dùng nguyên container msn_postgres
và volume hiện có, healthy; API :3000/Vite :5173 chạy nền Hidden, proxy health OK.
Không reset/seed DB, không sửa .env/dependency/ml/CSV. Chưa nghiệm thu browser
UI trong lượt này; các phần nghiệm thu Hẹn hò/ảnh/chia sẻ trước vẫn còn chờ.
Chưa commit/push/merge/deploy.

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
| Frontend | React 19, JavaScript/JSX, Vite 8, React Router 7, CSS thuần, Lucide React 1.70 |
| State/API frontend | React Context, useSyncExternalStore, fetch, AbortController, FormData, socket.io-client 4.8.3; chưa dùng Redux hoặc thư viện UI |
| Backend | Node.js, Express 5, Sequelize 6, PostgreSQL, Socket.IO; JWT, cookie-parser, bcryptjs, Multer, sharp 0.35.5, Nodemailer |
| Development | Docker Compose PostgreSQL 16; DB localhost:5433, API :3000, Vite :5173 |
| AI thử nghiệm riêng | Python, pandas/NumPy, scikit-learn, XGBoost; artifacts/report trong ml/, chưa nối backend |
| Kiểm tra frontend | ESLint, Node test runner, Vite production build, HTTP integration, Chrome/in-app browser desktop và mobile |

## Môi trường local — Khôi phục đăng nhập mất kết nối 2026-11-07

Người dùng báo đăng nhập hiện Không kết nối được máy chủ. Kiểm tra ngoài
sandbox xác nhận TCP/HTTP cả :5173 và :3000 ECONNREFUSED; PostgreSQL :5433
vẫn listen và container `msn_postgres` healthy. Hai tiến trình frontend/API
đang tắt là nguyên nhân trực tiếp đã xác nhận; chưa xác định tác nhân làm
chúng dừng trước đó. Không có bằng chứng lỗi mật khẩu hoặc mất dữ liệu DB.

Đã chạy lại Node `server/index.js` với NODE_ENV=test và Vite `--host 127.0.0.1`
bằng Start-Process nền/Hidden, giữ .env và dữ liệu hiện tại. PID tại lúc kiểm
tra: API 27684, Vite 13828. Logs stdout/stderr ở visualization session hiện
tại, thư mục `login-recovery-runtime/`. Không sửa source/migration/dependency,
không restart/reset PostgreSQL, không thay ml/CSV, không commit/push/deploy.

Đã xác nhận trang `/login` HTTP 200 và `/api/health` OK qua cả
`http://localhost:5173` và `http://127.0.0.1:5173`, API trực tiếp :3000 trả 200.
Một account/user/UserProfile QA riêng được tạo tạm: POST login → GET account/me
đúng identity → POST logout đều 200 trên cả hai origin, có refresh cookie.
Không in token/password, không dùng phiên Nam để thử. Đã dọn fixture và số
đếm vẫn 36 account/34 user. Kiểm tra Get-Process sau các request xác nhận hai
tiến trình còn chạy. Người dùng cần tải lại trang cũ rồi đăng nhập; lượt này
xác minh HTTP/API, chưa xác nhận thao tác browser của chính người dùng.

## Mốc trước — Nghiệm thu Hẹn hò bị gián đoạn (đã bổ sung 2026-11-09)

Các phần còn chờ trong lịch sử dưới đây đã được nghiệm thu bằng fixture mới
ngày 2026-11-09 theo mốc hiện tại và DATING_UI_ACCEPTANCE_2026_11_09.md.

Người dùng đã duyệt kiểm tra hai tài khoản riêng: tạo/sửa hồ sơ, ảnh chính/
xem trước/tạm ẩn, lưu bộ lọc, Bỏ qua/Thích/SUPER/hạn mức, thích lại/match,
mở chat/gửi nhận và hủy tương hợp giữ lịch sử. Giữ nguyên Nam và dữ liệu mẫu.

Lượt tiếp tục 2026-11-07 đã mở được tab local riêng trên Chrome và Edge bằng
điều hướng trực tiếp vào tab mới, giữ tab Nam tại localhost. Dùng hai account
QA chính và hai hồ sơ phụ, đều là fixture mới. Native UI xác nhận đăng nhập,
tạo hồ sơ An (Hà Nội) và Bình (Bắc Ninh), giới thiệu tiếng Việt và upload 2 ảnh
mỗi người qua hộp chọn tệp Windows. Đổi ảnh thứ hai của An thành ảnh chính:
UI báo thành công, thứ tự ảnh thay đổi; DB xác nhận cờ primary đã đổi đúng.
Bình lưu bộ lọc tuổi 29–29, giới tính Nam, bật khoảng cách 100 km: UI báo đã
lưu, DB đọc lại đúng giá trị. Không tạo swipe/match/chat/message QA nào.

Khi tiếp tục điều hướng/đổi cửa sổ, Computer Use tự dừng toàn bộ lượt do không
xác định chắc URL browser trên Windows để thực thi policy. Không tương tác
UI sau lệnh dừng. Browser API inventory vẫn báo `Local browser use is disabled
in Work settings`; native fallback không đủ ổn định để hoàn tất nghiệm thu.
Chưa xác nhận xem trước/tạm ẩn/hiện trong lượt này, so sánh gợi ý sau thay bộ
lọc, thích/SUPER/hạn mức, match, chat và hủy qua UI của bản mới. Không sửa code
khi chưa có bằng chứng lỗi ứng dụng; không chạy lại suite để thay nghiệm thu.

Đã lưu kết quả DB (không thông tin đăng nhập) ở `dating-acceptance-partial.txt`
trong visualization session hiện tại. Dọn đúng cả 4 account, profile/media,
4 file ảnh vừa upload và manifest credentials. Cả 12 số đếm khớp baseline ở
dưới; hash hồ sơ/bộ lọc/lịch sử vuốt Nam không đổi. Tabs QA có thể vẫn còn mở
do không được điều khiển UI sau lệnh dừng; tài khoản/phiên DB đã dọn, cần dùng
fixture mới khi nghiệm thu tiếp. Tab/dữ liệu Nam giữ nguyên. Chưa hoàn tất task.

Lượt bắt đầu trước đó đã tạo hai user nghiệm thu cùng hai hồ sơ phụ,
lưu baseline/hash hồ sơ/bộ lọc/lịch sử vuốt của Nam. Browser inventory vẫn
báo local browser use disabled; chuyển sang kỹ năng computer-use native.
Lệnh mở tab đăng nhập QA bị công cụ tự dừng toàn bộ Computer Use của lượt
vì không xác định được URL browser trên Windows đủ chắc để thực thi policy.
Không tiếp tục tương tác UI sau thông báo dừng. Chưa xác nhận đăng nhập,
upload, thích, match, gửi tin hoặc mutation UI nào trong task nghiệm thu này.

Đã dọn đúng cả bốn tài khoản/hồ sơ phụ và xóa manifest thông tin đăng nhập.
Kiểm tra số đếm trước/sau khớp: 36 account, 34 user/UserProfile, 32 hồ sơ/
preference Hẹn hò, 44 media, 32 swipe, 10 match, 16 conversation/40 member,
31 message và 37 notification. Hash hồ sơ/preferences và lịch sử vuốt Nam
không đổi. Script fixture và bằng chứng `dating-acceptance-cleanup.json` ở
visualization session hiện tại, không có credential trong status/report.
Không sửa source ứng dụng, không chạy lại suite để thay thế nghiệm thu UI.
Các kết quả 328 tests/integration của mốc trước vẫn là bằng chứng mốc trước.
Không commit/push/merge/deploy. Cần tiếp tục task ở lượt mới sau khi browser
có tab local được công cụ nhận diện; tạo lại fixture sạch khi bắt đầu lại.

## Mốc trước — Giao diện Hẹn hò theo hướng Facebook Dating

Người dùng đã duyệt kế hoạch giao diện, sau khi xem bản hoàn thiện đã chấp nhận
và xác nhận không cần rollback (2026-11-07). Giữ giao diện mới. Thay đổi
chỉ trong feature frontend Hẹn hò: `DatingPage.jsx`, `DatingProfileEditor.jsx`,
`dating.css` và file mới `DatingProfileCard.jsx`. Dùng React/CSS/Lucide đã có;
giữ service, API, cách xác nhận lựa chọn/retry/quota, quyền media và dữ liệu.
Không thay backend, migration, dependencies, ml/CSV hoặc reset dữ liệu mẫu.

Desktop có cột điều hướng trắng, nền xám nhạt và điểm nhấn hồng/tím. Bỏ banner
lớn; thẻ ảnh có tên/tuổi phủ nền tối, thanh vị trí ảnh, bấm hai bên/chọn thanh
để chuyển ảnh, nút tròn Bỏ qua/Thích/Thích nổi bật. Video giữ controls, vùng
chuyển media thu nhỏ để tránh che controls. Giới thiệu/bạn chung nằm dưới thẻ;
khoảng cách chỉ hiện khi API có. Không bổ sung trường hoặc số liệu giả vào UI.

Đã thích bạn là lưới ảnh; mở native dialog có thẻ hồ sơ, nhãn SUPER, Thích lại
và Bỏ qua, thông báo/khôi phục lựa chọn đặt trong dialog. Escape/đóng bị khóa
khi ghi hoặc chưa xác định kết quả; dialog khóa/khôi phục body scroll và trả
focus khi trigger còn tồn tại. Tương hợp có danh sách tên/ảnh, trích tin gần
nhất từ API, mở chat/hủy theo luồng cũ. Hộp tương hợp mới được đổi kiểu hiển thị.

Hồ sơ và bộ lọc tách thành `/dating?tab=profile` và `?tab=filters`. Hồ sơ có
chế độ xem trước thông tin đã lưu, ảnh và nút sửa; giữ upload/ảnh chính/xóa/
tạm ẩn. Bộ lọc có tuổi, giới tính và thanh bán kính khi đã lưu khu vực và bật
lọc khoảng cách. Mobile dùng tabs ngang và nút hồ sơ/bộ lọc gọn; chiều cao ảnh
được điều chỉnh để nút thao tác nằm trên thanh điều hướng ở các viewport đã thử.

Đã chạy 328/328 client tests, ESLint, production build và
`test:dating:integration` qua Vite/API/PostgreSQL thật. Integration đạt adult/
media/giới hạn ảnh, criteria/region/reciprocal, incoming/super quota, retry,
match/open/unmatch, block và lịch sử chat chỉ đọc. Fixture riêng đã dọn;
đọc lại xác nhận 36 account/32 dating profile, Nam vẫn 9 lượt vuốt, bộ lọc
20–44/nữ/50 km/tắt distance và timestamp lưu không đổi. Không thích/bỏ qua,
lưu bộ lọc/hồ sơ, hủy match hoặc gửi tin thay Nam trong nghiệm thu UI.

Browser API inventory báo local use disabled; dùng kỹ năng computer-use qua
cửa sổ Chrome native để nghiệm thu. Desktop ~1440px: chuyển ảnh 1/2→2/2,
lưới 3 lượt thích, mở/đóng hồ sơ bằng Escape, bộ lọc riêng và xem trước hồ sơ.
Chrome DevTools giả lập 390×844/320×740: thẻ/nút không bị nav dưới che, lưới,
dialog, bộ lọc và danh sách tương hợp hiển thị trong màn; chưa đo overflow DOM
bằng browser API. Console đang mở không thấy app error trong mức log hiển thị.
Đã tắt giả lập/đóng DevTools, khôi phục cửa sổ maximize và để `/dating` cho
người dùng thử. Chưa nghiệm thu trên điện thoại thật hoặc gửi mutation qua UI
của bản mới; integration xác nhận nghiệp vụ, không thay nghiệm thu cảm ứng.

Ảnh `dating-redesign-desktop.png` và `dating-redesign-mobile-390.png` nằm trong
visualization session `01a1b555-b208-7961-b0b5-d2005ff482eb`. Backup rollback:
`C:/Users/asus/.codex/visualizations/2026/11/07/01a1b555-b208-7961-b0b5-d2005ff482eb/dating-ui-before-redesign/`.
Lưu nguyên 3 file UI trước task (gồm thay đổi chưa commit có sẵn), backup status
để đối chiếu, manifest hash trước/sau và `restore-ui.ps1`. Mặc định script chỉ
kiểm tra, đã dry-run đạt; `-Apply` phục hồi đúng 3 file/gỡ file card mới và từ
chối nếu có chỉnh sửa sau task. Không tự khôi phục toàn bộ status/DB. Khi người
dùng yêu cầu rollback, chạy khôi phục rồi cập nhật status theo trạng thái mới.
Chưa rollback thực tế, commit, push, merge hoặc deploy.

## Mốc trước — Tài khoản mẫu để thử Hẹn hò

Nam (`usr-001`) không có gợi ý, đã có 9 lượt vuốt; bộ lọc nữ, tuổi 20–44,
lọc khoảng cách tắt. Đã thêm 12 tài khoản nữ trưởng thành với tên/thông tin
hư cấu, giới thiệu có nhãn hồ sơ mẫu, công việc/sở thích và khu vực TP.HCM.
Mỗi hồ sơ có 2 ảnh JPEG 720×960 lưu local, đọc qua API media có xác thực.
Ba hồ sơ gửi lượt thích đến Nam, gồm 2 RIGHT và 1 SUPER; không tạo lượt vuốt
chiều Nam hoặc tương hợp thay người dùng. Giữ nguyên dữ liệu cũ và ml/CSV.

Script `server/database/mock_data/seed_dating_demo.js` chỉ cho DB development
loopback:5433 đúng tên, kiểm tra danh tính Nam và xung đột tài khoản mẫu,
ghi dữ liệu trong transaction, dọn đúng file mới nếu seed thất bại. Chạy lại
không ghi đè tài khoản/hồ sơ/bộ lọc/lượt vuốt; không đặt lại mật khẩu. Ảnh tải
từ Unsplash lần đầu, sau đó đọc local. Hướng dẫn trong `MOCK_DATA_GUIDE.md`
cùng thư mục; không ghi thông tin đăng nhập vào status.

Đã kiểm tra cú pháp Node và HTTP qua Vite/API/PostgreSQL: đúng 12 gợi ý mẫu
theo bộ lọc của Nam, 3 incoming likes, cả 24 ảnh JPEG trả 200. Chạy lại script
báo thêm 0 tài khoản. DB sau seed có 36 account/34 user/32 dating profile,
32 swipe/10 match/16 conversation/31 message; Nam vẫn 9 lượt vuốt.
Chrome phiên Nam xác nhận ảnh thật, chuyển 1/2 → 2/2 → 1/2, ba thẻ ở Đã thích
bạn và nhãn Thích nổi bật; để tab ở `/dating` có hồ sơ mới. Ảnh bằng chứng:
`dating-demo-ready.png` trong visualization session hiện tại. Chưa thích lại,
tạo match hoặc gửi tin trong lượt này; người dùng tự thử với bộ mẫu đã giữ.
Chỉ bổ sung seed/hướng dẫn/status, không thay frontend/backend nghiệp vụ,
không migration/dependency mới. Không chạy lại toàn bộ tests/build vì không
đổi ứng dụng; chưa commit/push/merge/deploy.

## Mốc trước — Trình xem ảnh bài viết trong ứng dụng

PostCard dùng PostPhotoTrigger thay mở ảnh ở tab mới trên feed/profile/detail/
saved; tab Ảnh hồ sơ cũng dùng viewer này, giữ đường Xem bài gốc/quay lại.
Avatar/cover giữ viewer riêng hiện có. Viewer lazy/portal body tránh CSS grid
ảnh hưởng, native dialog nền tối/object-fit contain, bộ đếm, nút trước/sau,
thumbnail và phím ←/→/Esc. Pointer swipe kiểm tra cùng ID/ngang trội, hủy khi
pinch/cancel; giữ pan-y/pinch-zoom. CSS mobile có full viewport/safe-area.

Mỗi lần mở GET lại bài qua auth, không seed URL từ card cũ. Chỉ sau xác nhận
mới render danh sách IMAGE mới, chọn theo media_id kể cả ngoài bốn ô preview.
VIDEO tiếp tục dùng controls hiện tại. Retry/focus/visibility resume đọc lại
bài, xóa URL/author cũ trước request, giữ identity qua reorder. Ảnh đã gỡ yêu
cầu chọn lại; không còn ảnh có trạng thái rỗng; lỗi file có retry. 403/404 không
giữ danh sách cũ. Dispose/StrictMode/đổi user hủy request, bỏ phản hồi cũ và
xóa URL khỏi store. Chưa có thu hồi quyền realtime hoặc bảo vệ file static mới.

Khóa cuộn body/khôi phục style cũ khi đóng, focus về trigger preventScroll;
thumbnail chỉ cuộn ngang trong rail. Đây là implementation, chưa xác nhận
scroll/focus/swipe/layout bằng browser trong lượt này. Không backend/migration/
dependency mới, không thay seed hoặc ml/CSV; chưa commit/push/merge/deploy.

328 client tests, lint/build và `test:photos:integration` đạt. Hai user/PNG
fixture riêng qua Vite/API/PostgreSQL: upload năm ảnh/serve file, mixed VIDEO,
chọn ảnh ngoài preview, feed/profile/saved entry data, ảnh bị gỡ/URL sai,
own PRIVATE/người ngoài PRIVATE, unfriend FRIENDS, block hai chiều,
PUBLIC→PRIVATE, soft-delete và guest 401. Đã dọn account/token/post/media/file/
saved/quan hệ/cài đặt fixture. Browser inventory tiếp tục trả
`Local browser use is disabled in Work settings`; chưa nghiệm thu trực quan
desktop/mobile. Chi tiết: `client/docs/FRONTEND_POST_PHOTOS.md`.

## Mốc trước — Chia sẻ bài viết qua liên kết và tin nhắn

PostCard có Chia sẻ trên feed/profile/detail/saved. Dialog lazy gồm copy URL
canonical và fallback chọn/copy thủ công, chọn DIRECT/GROUP từ inbox phân trang,
tìm tên trong danh sách đã tải, note tùy chọn. Bốn tác vụ desktop, hai cột dưới
760px. Native dialog có nhãn/modal focus/Escape, close khóa khi đang gửi/check;
chưa xác nhận bố cục bằng browser.

ShareProvider giữ registry theo user/post trong RAM, riêng với nháp Tin nhắn.
Dùng lại createMessageSender/service: UUID, tra cứu kết quả mất phản hồi và
retry chủ động cùng key/payload. Pending khóa note/đích, đóng/mở/điều hướng
giữ trạng thái và bỏ phản hồi cũ. Logout/đổi user hủy request/bỏ workspace.
Gửi thành công có receipt, mở chat hoặc chủ động gửi vào hội thoại khác.

TEXT gồm note + URL, tối đa 5.000 ký tự Unicode. Kiểm tra quyền bài trước
send/retry, lookup lần gửi cũ vẫn hoạt động nếu source không còn xem được.
MessageText linkify URL canonical cùng origin và mở bài bằng quyền người nhận;
đường quay lại trở về chat. Không đưa nội dung/tác giả/ảnh bài vào preview.
Không gọi POST share legacy hay tăng PostShare/repost/POST_SHARE notification;
MESSAGE notification dùng policy hiện có. Không backend/migration/dependency
mới; không thay seed hoặc ml/CSV. Chưa commit/push/merge/deploy trong task này.

317 client tests, lint/build và `test:share:integration` đạt. HTTP qua Vite/API/
PostgreSQL thật với ba user/17 hội thoại fixture: paging/search, DIRECT/GROUP
send/receive/unread, bấm lặp một tin, private/friends ở người nhận, source mất
quyền, committed lost response rồi lookup không replay, removed member/
outsider/block. Đã dọn fixture, tokens, posts/chat, notifications/settings/quan hệ.

Browser inventory lượt này trả `Local browser use is disabled in Work settings`,
dù mốc redesign trước có truy cập browser. Chưa nghiệm thu clipboard/dialog
desktop/mobile. Tìm tên trong hội thoại đã tải, gửi một đích mỗi lần, không
repost feed; key/nháp mất khi reload, link localhost chỉ dùng trên máy local.
Chi tiết/checklist: `client/docs/FRONTEND_POST_SHARING.md`.

## Mốc trước — Thiết kế giao diện Gần thống nhất

Giữ React/Vite, Context/store và các API đang có. Hệ màu chung gồm nền giấy
`#f8f7f4`, chữ/xanh rừng `#253b32`/`#294b3d`, điểm nhấn đất nung `#b45136`.
Segoe UI dùng cho nội dung và Georgia cho điểm nhấn biên tập. Khung/border,
button/focus/hover/active và khoảng cách được thống nhất, giảm bo tròn và gradient.
Icon.jsx chuyển từ path thủ công sang Lucide React, giữ semantic name/ref của
consumer; bổ sung đúng icon Check, Settings và các icon đang dùng chung.

Tổng quan có canvas xanh rừng, lời chào theo user thật, ba lối vào dạng cột có
đường phân cách. CTA người đăng nhập mở Bảng tin/Bạn bè; khách mở đăng ký/đăng nhập.
Style Tổng quan được tách khỏi App.css vào `features/home/home.css`.
Bảng tin có phân cấp tiêu đề mới, composer gọn/mở tại chỗ giữ logic nháp,
PostCard dùng chung và cột Góc của bạn + liên kết Hẹn hò trên desktop.
Feed/saved/search hiển thị dữ liệu từ service hiện có; không thêm bản ghi giả.

Shell giữ rail 80 px mở 220 px bằng hover/focus, nội dung không dịch chuyển.
Thêm lối Đã lưu/Cài đặt và vị trí trang trên topbar. `TopbarSearch` gửi query
đến `/search?q=...&type=users`; mobile có logo và link tìm kiếm, nav dưới 65 px.
`PageLoading` cung cấp trạng thái tải có skeleton/role status cho các route lazy.
Auth dùng màu chung; profile/settings active dùng xanh rừng; inbox giữ layout
Direct, đổi điểm nhấn và outgoing bubble sang xanh rừng, bỏ gradient bubble.
Chiều cao inbox mobile trừ đúng nav 65 px; thread riêng vẫn chiếm toàn màn hình.
Các transition tôn trọng reduced motion. Quyền, store và mutation hiện có được giữ.

Đã kiểm tra `npm test` **306/306**, `npm run lint`, `npm run build`, diff check;
build chính 484.94 kB (143.23 kB gzip), không có cảnh báo chunk >500 kB ở lượt này.
Frontend HTTP 200 và `/api/health` OK. Chrome kiểm tra 1440×900, 1024×768,
390×844, 320×740 theo màn đại diện: Tổng quan/Bảng tin, composer, Saved, Inbox,
search và hồ sơ/cài đặt. Không tràn ngang ở các view đã đo. IAB kiểm tra đăng nhập
desktop và 320 px: submit rỗng hiện lỗi, focus đúng email, form không tràn ngang.

Browser xác nhận CTA Tổng quan → Bảng tin; global search Enter trả thành viên thật
và trạng thái không có kết quả; Saved đọc hai bài có sẵn; nháp composer giữ khi
qua Saved rồi về, đã xóa đúng nháp kiểm thử; inbox DIRECT rỗng có composer hoạt động.
Tab/Shift+Tab mở rail bằng focus, x nội dung giữ 182.5 px khi rail đổi 80→220 px.
Smoke navigation Friends/Notifications/Privacy/Dating đạt; Dating hiện empty
state thật. Không gửi bài/tin mới hoặc đổi cài đặt trong lượt UI này.
Console Chrome không ghi error ở lần đọc cuối. Viewport đã trả về mặc định.

Ảnh trong visualization session hiện tại: `gan-home-desktop.png` và
`gan-feed-mobile.png`. Chưa nghiệm thu cảm ứng/IME trên điện thoại thật, cắt mạng,
upload hoặc mutation nhiều tài khoản sau redesign; không chạy lại integration
API/DB vì không thay backend/service/store. Saved/notification acceptance ghi
ở các mốc trước vẫn còn các ca mutation/realtime cần kiểm tra riêng.
Npm install báo 8 advisories (4 moderate/4 high), chưa nâng cấp ngoài phạm vi UI.
Thêm dependency `lucide-react` và lockfile. Giữ mọi thay đổi cũ, ml/CSV và seed.
Chưa commit/push/merge/deploy trong task này.

## Mốc trước — Lưu bài viết để đọc lại

PostCard có nút Lưu/Đã lưu trên bảng tin, hồ sơ và chi tiết. Menu avatar và
lối tắt bảng tin mở `/saved`: mới lưu trước, tải thêm/làm mới, trạng thái rỗng
và lỗi; mở chi tiết có liên kết quay lại đúng danh sách. SavedProvider giữ
cờ lưu theo user trong RAM, chuyển trang dùng chung trạng thái; logout/đổi
user hủy request và bỏ workspace. Không cache toàn bộ bài viết dùng chung.

Frontend gộp bấm lặp, chờ server xác nhận, không replay ghi khi mất phản hồi;
GET kiểm tra trước thao tác tiếp. Revision chặn dữ liệu đọc cũ ghi đè mutation.
Bỏ lưu gỡ card khỏi `/saved`, cảnh báo làm mới và tạm ngưng tải offset tiếp
nếu danh sách đã thay đổi. LIKE/comments/content không bị cờ lưu ghi đè.

Backend thêm PUT/DELETE `/posts/:postId/save` có tính idempotent, giữ POST
toggle cũ. Transaction khóa User serialize cả khi chưa có SavedPost; PUT
kiểm tra quyền dưới khóa Post, DELETE dọn được bản ghi của chính mình ngay
cả khi bài không còn xem được. GET saved chỉ trả bài có quyền, private/no-store,
nhóm duplicate legacy trước count/phân trang và tie-break ID ổn định.
PUT giữ timestamp khi đã lưu và dọn bản ghi trùng của đúng user/bài.
Không migration/dependency mới, không thay dữ liệu ml/CSV hay seed.

306 client tests, lint/build và saved/feed integration đạt. Kiểm thử HTTP
qua Vite/API/PostgreSQL thật với ba tài khoản fixture riêng: bấm lặp đồng
thời, cách ly tài khoản, duplicate legacy, phân trang, private/unfriend/block
hai chiều/soft-delete, rollback và frontend store round trip. Đã dọn đúng
fixture. Chưa commit/push/merge/deploy trong task này.

Tại mốc triển khai browser chưa bật; nghiệm thu UI đã bổ sung2026-11-09 ở
mốc mới nhất và `client/docs/SAVED_POSTS_UI_ACCEPTANCE_2026_11_09.md`.
Chưa đồng bộ cờ lưu giữa tab/thiết bị hoặc thư mục lưu/tìm trong Saved; cờ
lưu phiên khác cần làm mới. Card được watch nhận thu quyền qua realtime
cảm xúc; card ngoài vùng watch cần đọc lại. Writer DB ngoài service không
có unique constraint mới. Chi tiết: `client/docs/FRONTEND_SAVED_POSTS.md`.

## Mốc trước — Thông báo cập nhật tức thời

NotificationProvider đăng ký listenNotifications trên runtime Socket.IO
hiện có của Tin nhắn. Mỗi user/tab dùng chung kết nối, refresh token và
vòng đời auth. Nghe notification:new và notification_changed, kiểm tra
kind/ID, bỏ alias new_notification và gộp ID mới trùng trong cửa sổ 256 ID.
Các sự kiện thông báo không đi vào consumer hội thoại.

Chuông đọc số chưa đọc từ API sau sự kiện, connect/reconnect hoặc trở lại
tab qua focus/visibility. NotificationStore gộp lượt đọc đang chạy và
đọc thêm một lượt nếu có invalidation trong request. Revision ngăn số
chưa đọc và trang danh sách cũ ghi đè trạng thái mới. Đăng xuất/đổi user
gỡ listener, hủy request và bỏ phản hồi cũ.

Danh sách đang mở giữ nội dung/vị trí khi có sự kiện, hiện nút Có thông báo
mới hoặc nút tải lại sau thay đổi/resume. Tải trang tiếp bị tạm ngưng cho
tới khi người dùng nhận bản danh sách mới từ đầu để tránh offset bị xô.
Read riêng lẻ từ phiên khác cập nhật trạng thái mục đang hiển thị, read-all
và delete yêu cầu đọc lại danh sách. Số chưa đọc vẫn tự đồng bộ.
REST mark-one/mark-all/delete và socket mark-one/mark-all cùng phát hint
sau DB update. API danh sách/count có Cache-Control private, no-store.

297 client tests, lint/build và ba integration notification-realtime,
notifications, message-realtime đạt. Kiểm thử Socket.IO/HTTP/DB thật với
hai runtime nhận cùng user và một user ngoài: tạo lời mời, lượt thích,
bình luận, tin nhắn, đồng bộ read qua REST và socket, nhóm tắt không tạo
thông báo, disconnect/reconnect đọc bù badge, danh sách giữ nguyên tới khi
tải lại, logout đóng kết nối. Delivery logs của integration mới giữ nội
bộ trong process. Ba tài khoản riêng và các nội dung/quan hệ/chat/cài đặt/
notification/refresh tokens của integration mới đã dọn.

Unit tests có sự kiện trùng/alias sai, invalidation giữa đọc count/list
hoặc mutation, hủy request/đổi generation và giữ consumer Tin nhắn độc lập.
Hồi quy Tin nhắn gồm WebSocket proxy, bắt kịp 75 tin cùng timestamp, read,
block, membership, token expiry/refresh/reconnect, logout và inactive.
Không cần migration. API local đã nạp lại bản sửa.

Chưa nghiệm thu desktop/mobile trực quan. Đã thử mở browser ở lượt này,
CUA vẫn báo Local browser use is disabled in Work settings. Không có ảnh
nghiệm thu mốc này. Build còn cảnh báo chunk chính >500 kB. Thay đổi local,
chưa commit/push/merge/deploy.

## Mốc trước — Cài đặt quyền riêng tư và thông báo

Trang Cài đặt có thêm `?tab=privacy` và `?tab=notifications`.
Quyền riêng tư có Công khai/Bạn bè/Chỉ mình tôi, mô tả ảnh hưởng tới thông
tin hồ sơ và danh sách bạn bè, nêu rõ tên/ảnh đại diện vẫn hiển thị và bio
còn hiển thị ở mức Bạn bè. Quyền bài viết chọn riêng khi đăng.
Thông báo có năm nhóm theo backend, gồm kết bạn, lượt thích/chia sẻ,
bình luận, tin nhắn/cuộc gọi và tương hợp hẹn hò. Form chỉ chỉnh các nhóm
thông báo trong ứng dụng. Các cờ email_enabled/push_enabled hiện có ở
backend được giữ nguyên.

PreferencesPanel dùng preferenceService/preferenceStore, đọc cấu hình
hiện tại trước khi chỉnh, chỉ gửi mục thay đổi, khóa gửi trùng và hủy/bỏ
response cũ khi rời mục/đổi tài khoản. Có trạng thái tải/lưu/lỗi/đã lưu.
Mất phản hồi ghi sẽ đọc lại cấu hình máy chủ. Nếu đọc lại lỗi, khóa chỉnh
cho tới khi người dùng Đọc lại cấu hình thành công. Nút đọc lại thay lựa
chọn trong form bằng cấu hình máy chủ. Auth session có updatePrivacy,
đồng bộ privacy_level vào profile, dùng revision để GET cũ không ghi đè
quyền mới và kiểm tra generation để response muộn không sang phiên khác.
API /account/me và /notifications/settings GET trả private, no-store.

291 client tests, lint/build, preferences/user-profile/notifications
integration đạt. Đã xác minh quyền ba mức cho chủ hồ sơ/bạn bè/người lạ,
đọc lại/lưu qua frontend service/store/session thật, bật/tắt tất cả nhóm
và từng notification type được map, partial updates đồng thời không mất
cấu hình khác, trạng thái tài khoản riêng. Unit tests gồm mất phản hồi,
reconcile lỗi rồi đọc lại, bấm lưu lặp và response sau unmount/logout.
Thông báo thử được tạo qua NotificationService, delivery logs giữ trong
process. Ba tài khoản của preferences integration, các thông báo/quan hệ/
cài đặt/refresh tokens thử đã được dọn và kiểm tra.

Chưa nghiệm thu trực quan desktop/mobile hoặc mạng lỗi trên browser.
Đã thử mở browser ở lượt này, CUA vẫn trả Local browser use is disabled
in Work settings. Không có ảnh nghiệm thu cho mốc này. Không cần migration.
Build còn cảnh báo chunk chính >500 kB. API local đã khởi động lại.
Thay đổi local, chưa commit/push/merge/deploy.

## Mốc trước — Cài đặt tài khoản và bảo mật

Menu avatar có Cài đặt tài khoản tại `/settings`. Hiện username, email và
trạng thái xác thực từ phiên hiện tại. Hai mục trên URL là password/sessions.
Route được bảo vệ, tải riêng module cài đặt và cho phép quay lại sau login.
Form đổi mật khẩu gồm mật khẩu hiện tại/mới/xác nhận, hiện/ẩn, lỗi từng ô,
khóa gửi trùng và yêu cầu đăng nhập lại sau thành công. Nếu phản hồi chưa rõ,
xóa mật khẩu trong form, khóa gửi lại và có lối đăng xuất để kiểm tra.

Thiết bị đăng nhập dùng API sessions, hiện browser/OS/device/thời điểm đăng
nhập và nhãn Phiên hiện tại. Có làm mới, xác nhận thu hồi từng phiên khác
hoặc tất cả phiên khác. Khi lỗi thao tác, xóa danh sách cũ và yêu cầu đọc lại.
Request cũ bị hủy và kết quả muộn bị bỏ khi rời mục hoặc đổi tài khoản.
Chưa nhận diện được current session thì UI khóa thu hồi.

Backend đổi mật khẩu dùng khóa Account chung với login/refresh, kiểm tra
hash hiện tại lần nữa dưới khóa, cập nhật hash, vô hiệu token khôi phục và
thu hồi toàn bộ refresh token trong một transaction. API có giới hạn 10
yêu cầu/15 phút/IP. Thu hồi một phiên yêu cầu cookie hiện tại hợp lệ/đúng
tài khoản và từ chối phiên hiện tại. Sessions có thứ tự ổn định, no-store.
Thu hồi refresh token ngăn làm mới, access JWT đã cấp còn theo TTL hiện có.
Không cần migration mới trong mốc này.

284 client tests, lint/build, settings integration và refresh-token
integration đạt. Kiểm tra nhiều phiên, nhãn current, thu hồi từng phiên/
tất cả phiên khác, quyền sở hữu, cookie thiếu, mật khẩu sai/trùng, rollback
và hai lần đổi mật khẩu đồng thời, refresh cũ trả 401, login mới thành công.
Service tests kiểm tra input, phản hồi không hợp lệ, AbortSignal và không
tự lặp ghi khi mất phản hồi. Integration dùng tài khoản riêng và dọn dữ liệu
thử. Tài khoản dự định dùng browser và hai phiên phụ đã dọn, kiểm tra 0 row.

Chưa nghiệm thu desktop/mobile hoặc lỗi mạng trực tiếp trên browser. CUA
trả Local browser use is disabled in Work settings khi mở trang thử.
Cần bật lại quyền điều khiển browser để nghiệm thu trực quan. Không có ảnh
nghiệm thu cho mốc này. Build đạt nhưng còn cảnh báo chunk chính >500 kB.
API local đã nạp bản sửa. Thay đổi local, chưa commit/push/merge/deploy.

## Mốc trước — Quên mật khẩu qua OTP

Trang đăng nhập có link Quên mật khẩu tới `/forgot-password`. Giao diện gồm
nhập email, nhập/dán OTP 6 số, đặt và xác nhận mật khẩu mới, hiện/ẩn mật khẩu,
gửi lại sau 60 giây, đổi email, thông báo thành công và quay về đăng nhập.
Token đặt lại chỉ nằm trong state của trang, không đưa vào URL/storage.
Khóa gửi trùng và hủy request khi rời trang. Mất phản hồi xác thực yêu cầu
mã mới, mất phản hồi đặt mật khẩu chuyển sang hướng dẫn thử đăng nhập hoặc
yêu cầu mã mới, không tự gửi lại thao tác.

Backend PasswordRecoveryService dùng khóa Account chung với login/refresh.
OTP hiệu lực 15 phút, token đặt lại 10 phút. Hai loại dùng hash có tiền tố
riêng để tránh dùng OTP trực tiếp ở API reset. Mã/token chỉ dùng một lần,
gửi lại vô hiệu mã/token cũ. Năm lần nhập OTP sai sẽ khóa mã đó. Bộ đếm nằm
trong DB qua migration 20260018_recovery_attempts, đã chạy local. Tài khoản
được gửi tối đa 5 mã/giờ, cách nhau 60 giây. API gửi mã trả thông báo chung
cho email có/không tồn tại hoặc đang bị giới hạn. Thêm giới hạn IP theo
cửa sổ 15 phút và Retry-After, bộ nhớ IP giới hạn 10.000 mục mỗi route.
Giới hạn IP thuộc từng tiến trình, giới hạn tài khoản và số lần sai ở DB.
Đặt mật khẩu, dùng token và thu hồi refresh token chạy trong một transaction.

282 client tests, lint/build, recovery và registration integration đạt.
Đã kiểm tra mã sai, hết hạn, gửi lại, giới hạn gửi/thử, phân biệt OTP/token,
hai lần xác thực/reset đồng thời, rollback giữa chừng, thu hồi refresh token,
mật khẩu cũ bị từ chối và đăng nhập bằng mật khẩu mới. Thư thử giữ nội bộ.
Chrome desktop/390 px xác nhận lối vào, email lỗi, bước OTP/thời gian chờ,
mã sai rồi mã hợp lệ, form mật khẩu mới và lỗi ô bắt buộc. Browser chưa
submit mật khẩu mới, thao tác này đã kiểm thử qua HTTP integration. Đã dọn
đúng tài khoản/mã/token browser thử. Ảnh password-recovery-desktop.png và
password-recovery-mobile.png ở thư mục visualization của phiên.

OTP/token khôi phục theo định dạng cũ không còn dùng được, cần yêu cầu mã
mới sau cập nhật. Refresh token cũ bị thu hồi khi reset, access JWT đã cấp
vẫn theo TTL hiện có. SMTP MAIL_USER/MAIL_PASS còn giá trị mẫu nên chưa
nghiệm thu hộp thư thật. Mobile dùng giả lập viewport. Build còn cảnh báo
chunk chính vượt 500 kB. API local đã nạp bản sửa và migration mới. Thay đổi
ở local, chưa commit/push/merge/deploy.

## Mốc trước — Tạo tài khoản và xác thực email

`/register` dùng RegisterPage thay màn giới thiệu, gồm họ tên, username,
email, mật khẩu và nhập lại mật khẩu. Kiểm tra theo hợp đồng backend,
hiện lỗi từng ô/trùng thông tin, khóa gửi trùng, hỗ trợ hiện mật khẩu.
Thành công hiện email đã đăng ký, hướng dẫn xác thực, gửi lại email và
link đăng nhập. Mất phản hồi chuyển sang hướng dẫn kiểm tra kết quả,
không tự gửi lại đăng ký. Mật khẩu chỉ giữ trong state và được xóa sau
thành công hoặc khi kết quả chưa rõ. Request bị hủy khi rời trang.

`/verify-email?token=...` có nút xác nhận và trạng thái thành công/lỗi,
gỡ token khỏi URL hiển thị sau khi nhận. Dùng API verify-email và resend
hiện có. Backend xử lý unique constraint khi hai đăng ký trùng chạy đồng
thời thành 409, giữ transaction tạo Account/User/UserProfile/verification.
Luồng vẫn yêu cầu xác thực email trước đăng nhập.

279 client tests, lint và build đạt. Registration integration chạy route
Express thật và DB local, giữ thư xác thực trong process. Đã kiểm tra tạo
hồ sơ mặc định, trùng email/username, validator, gửi lại/vô hiệu token cũ,
xác thực và đăng nhập, token đã dùng, hai đăng ký đồng thời và dọn đúng
hai tài khoản thử. Chrome xác nhận form trống, focus lỗi, lỗi username
đã tồn tại từ API và bố cục desktop/390 px. Ảnh register-desktop.png và
register-mobile.png ở thư mục visualization của phiên.

SMTP local có giá trị mẫu trong cấu hình email, chưa xác minh gửi/nhận
thư thật. CLIENT_URL trỏ frontend localhost:5173. Cần cấu hình SMTP thật
để tài khoản người dùng xác thực qua hộp thư. Không có secret trong file
này. Browser chưa thử đăng ký thành công với email thật. Build còn cảnh
báo chunk chính vượt 500 kB. API local đã nạp lại bản sửa. Thay đổi local,
chưa commit/push/merge/deploy.

## Mốc trước — Menu hồ sơ và quản lý chặn

`ProfileMenu` trên hồ sơ thành viên có Sao chép liên kết và Chặn người dùng.
Menu hỗ trợ bàn phím, Escape và bấm bên ngoài. Sao chép dùng URL hồ sơ đầy đủ,
có ô chọn liên kết thủ công nếu clipboard bị từ chối. `BlockDialog` dùng chung
cho chặn/bỏ chặn, nêu ảnh hưởng tới quan hệ và lời mời, khóa nút khi xử lý.
Sau chặn thành công, quay về Bạn bè với thông báo. Mục `/friends?tab=blocked`
hiện avatar/tên, nút Bỏ chặn, tải thêm và trạng thái rỗng.

friendsService và relationshipStore dùng chung việc kiểm tra trước khi ghi,
đọc kết quả, chặn gửi trùng và giữ cờ thao tác chưa rõ kết quả theo tài khoản.
Kiểm tra lại sau lỗi chỉ đọc trạng thái, rồi người dùng có thể thao tác tiếp.
Bỏ chặn đọc lại quan hệ để xử lý trường hợp đối phương còn chặn mình.
Backend hỗ trợ lọc danh sách chặn của mình theo `user_id` để xác minh đúng
lệnh chặn, kể cả khi tài khoản đối phương ngừng hoạt động. DELETE bỏ chặn
nhận `block_id` tùy chọn, kiểm tra trong khóa cặp để từ chối xác nhận cũ khi
lệnh chặn đã được tạo lại. Các caller cũ vẫn gọi được các API hiện có.
Danh sách chặn dùng thứ tự ổn định và Cache-Control private, no-store.

Đã xác minh lint, 277 client tests và bốn bộ integration friends/user-profile/search/
direct-conversation. Bao gồm chặn từ NONE/FRIENDS/REQUEST_SENT/REQUEST_RECEIVED,
gỡ quan hệ và lời mời, chặn hai chiều, đối phương inactive, block ID cũ và
quyền xem hồ sơ/bài/tìm kiếm/chat trực tiếp. Unit test mô phỏng mất phản hồi
chặn, mất kết nối sau DELETE và xác minh lại qua danh sách chặn của mình.
Chrome desktop và viewport 390/320 px đã thử menu, bàn phím/Escape/bấm ngoài,
sao chép rồi dán đúng URL, chặn, thông báo, tải đủ 13 mục, bỏ chặn hai chiều,
bỏ chặn đối phương inactive và trạng thái rỗng. Đã đăng xuất và dọn đúng
14 tài khoản kiểm thử browser, quan hệ và các lệnh chặn tạm.

Ảnh `profile-actions-menu.png`, `profile-block-confirm-mobile.png` và
`blocked-users-desktop.png`/`blocked-users-mobile.png` nằm trong thư mục
visualization của phiên. Mobile là giả lập viewport, chưa thử thiết bị thật
hoặc cắt mạng thật trên browser. Production build đạt và có cảnh báo chunk
chính vượt 500 kB. API local đã khởi động lại để nạp bản sửa. Thay đổi local,
chưa commit/push/merge/deploy.

## Mốc trước — Tab Bạn bè trên hồ sơ

`ProfileFriends` trong `client/src/features/profile/` được tải khi chọn
`?tab=friends` trên `/profile` hoặc `/users/:userId`. Thẻ có avatar/tên và
link mở hồ sơ, xếp theo tên, tìm bằng nút Tìm hoặc Enter, tải 12 người mỗi
trang rồi Xem thêm. Hồ sơ của mình có link Quản lý bạn bè về `/friends`.
Người xem xuất hiện trong danh sách thành viên khác sẽ dẫn về `/profile`.
Giữ điều hướng tab bằng phím mũi tên/Home/End và bố cục bốn tab trên mobile.

Dùng lại friendsService và kiểm tra pagination chung. Request bị hủy khi
đổi tìm kiếm hoặc rời tab, tải thêm loại trùng theo user ID. Lỗi tải có thể
thử lại đúng trang. 403/404 khi tải thêm xóa cả danh sách và tổng cũ.
Backend tiếp tục áp dụng PUBLIC/FRIENDS/PRIVATE cho danh sách, dùng
`getBlockedUserIds` để lọc quan hệ chặn hai chiều với người xem trước
search, tính tổng và phân trang ở cả sort name/recent. Hai API danh sách
trả Cache-Control private, no-store.

Đã xác minh 272 kiểm thử client, lint, production build, user-profile và
friends integration với API/DB local. Integration bao gồm chủ hồ sơ, bạn bè,
người lạ, ba mức riêng tư, tìm kiếm, phân trang và chặn hai chiều. Chrome
desktop và viewport 390/320 px đã thử tìm tên/kết quả rỗng, danh sách chưa
có bạn, mở hồ sơ, link Quản lý bạn bè, chuyển tab bằng bàn phím và tải thêm
người thứ 13. Đổi quyền hồ sơ thử sang PRIVATE giữa hai trang đã xác nhận
UI xóa danh sách cũ. Đã dọn đúng 15 tài khoản và 13 quan hệ kiểm thử browser.
Ảnh `profile-friends-desktop.png` và `profile-friends-mobile.png` ở thư mục
visualization của phiên. Mobile là giả lập viewport, chưa thử thiết bị thật.
Lỗi mạng tải thêm chưa mô phỏng trên browser. API đã được khởi động lại
local để nạp bản sửa. Thay đổi local, chưa commit/push/merge/deploy.

## Mốc trước — Tab Ảnh trên hồ sơ

`ProfileGallery` ở `client/src/features/profile/` tải bài qua API hồ sơ khi
mở tab Ảnh trên `/profile` hoặc `/users/:userId`. Hiện ảnh theo thứ tự bài và
thứ tự trong bài, bỏ video, loại ảnh lặp theo ID trong cùng bài. Ảnh hỏng vẫn
có lối mở bài gốc. Nút Xem thêm tiếp tục qua các trang chỉ có chữ. Quyền ảnh
trong tab theo bài trả về cho người xem. Mở lại tab hoặc bấm Làm mới ảnh sẽ
đọc quyền hiện tại. Dùng lại hộp xem ảnh và quay về `?tab=photos` từ bài gốc.

Chrome xác nhận bốn ảnh của hai bài trên desktop, mở ảnh, vào đúng bài gốc
và quay lại đúng tab. Ở 390 px, lưới hai cột, hộp xem vừa khung và hồ sơ
không có ảnh hiện trạng thái rỗng. Kiểm thử API với DB local xác nhận chủ bài,
bạn bè, người lạ, lọc video và tải qua trang chỉ có chữ. URL ảnh không hợp lệ
được kiểm tra ở unit test, chưa tạo ảnh hỏng để thử trực tiếp trên Chrome.
270 kiểm thử client, lint và build đạt. Ảnh `profile-gallery.jpg` nằm trong
thư mục visualization của phiên. Thay đổi ở local, chưa commit/push/merge/deploy.

## Mốc trước — Xem ảnh đại diện và ảnh bìa

`ProfilePhoto` ở `client/src/features/profile/` mở ảnh đã hiển thị trên `/profile`
và `/users/:userId` trong hộp xem, giữ tỷ lệ ảnh. Nút Đóng, Escape và bấm nền
đóng hộp. Khi đóng, focus trở về ảnh vừa chọn. Giữ ảnh/chữ thay thế khi ảnh lỗi
hoặc thiếu, và giữ kiểm tra quyền xem ảnh bìa trên hồ sơ thành viên.

Chrome xác nhận ảnh bìa của mình mở được và Escape trả focus, ảnh đại diện của
thành viên mở và đóng ở 390 px, hồ sơ giới hạn không có nút xem ảnh bìa. Lint
và build đạt local. Thay đổi ở workspace local, chưa commit/push/merge/deploy.

## Mốc trước — Đăng bài từ Trang cá nhân

Tab Bài viết của `/profile` dùng lại `PostComposer` cho chữ, ảnh và ba quyền
xem. `draftStore` giữ nội dung, File và trạng thái gửi theo tài khoản trong RAM.
Chuyển route không hủy thao tác đăng. Màn đang mở nhận bài đã xác nhận ở đầu
danh sách, loại trùng theo ID và xóa nháp. Đăng xuất hủy yêu cầu phía trình duyệt
và bỏ nháp. Nếu máy chủ có thể đã lưu nhưng chưa xác nhận, khóa gửi lại cho
đến khi tải danh sách thành công và người dùng chọn xóa nháp hoặc cho gửi lại.
Dùng API hiện có, không cần migration.

Chrome desktop và viewport 390 px đã đăng bài chữ riêng tư từ hồ sơ. Đã xác
nhận nháp/quyền xem giữ qua hai trang, bài hiện một lần ở đầu dòng bài, mở chi
tiết và quay lại đúng hồ sơ. Hồ sơ người khác không có ô đăng. Hai bài thử đã
được dọn theo ID, chủ bài và marker. Kiểm thử feed/user-profile với DB local xác
nhận ảnh và ba quyền theo chủ bài, bạn bè và người lạ. Chrome automation thiếu
quyền chọn tệp local nên chưa xác nhận trực tiếp thao tác đính kèm trong browser.
269 kiểm thử client, lint và build đạt. Đã bật lại API/Vite với PostgreSQL local
hiện có. Thay đổi ở workspace local, chưa commit/push/merge/deploy.

## Mốc trước — Làm mới Trang cá nhân

`/profile` và `/users/:userId` dùng chung bố cục ảnh bìa, ảnh đại diện, tên
và nút thao tác. Tab Bài viết đặt Giới thiệu cạnh dòng bài trên desktop và
xếp một cột trên mobile. Tab Giới thiệu hiện thông tin chi tiết theo quyền xem.
`ProfileSections` hỗ trợ đổi tab bằng phím mũi tên, Home và End. Các luồng
chỉnh sửa, đổi ảnh, kết bạn, nhắn tin và quyền xem dùng service hiện có.
Hồ sơ giới hạn dùng nền bìa chung, không dựng ảnh bìa hay chi tiết bị ẩn.

Chrome tại 1440, 390 và 320 px xác nhận bố cục, đổi tab bằng bàn phím,
mở/hủy chỉnh sửa hồ sơ, mở/hủy đổi ảnh bìa và mở/hủy sửa thông tin thêm.
Đã kiểm tra hồ sơ mẫu giới hạn không có ảnh bìa hoặc chi tiết riêng trong DOM
và vẫn có khu vực Bài viết. Chưa gửi thay đổi ảnh/hồ sơ hay yêu cầu kết bạn
trong lượt kiểm tra giao diện này. 266 kiểm thử client, lint và build đạt.
Ảnh `profile-desktop.jpg` và `profile-mobile.jpg` nằm trong thư mục visualization
của phiên. Thay đổi local trên `codex/dating-distance`, chưa commit/push/merge/deploy.

## Mốc trước — Làm mới giao diện Bảng tin

Nền và màu chữ của mục điều hướng chuyển trong 150 ms khi hover hoặc dùng Tab.
Icon Thích nảy trong 240 ms sau khi máy chủ xác nhận một lượt Thích từ nút bấm.
Trạng thái và số đếm dùng phản hồi máy chủ. Hiệu ứng tôn trọng tùy chọn giảm
chuyển động. Thay đổi nằm trong `client/src/App.css` và `client/src/features/feed/`.
Chrome xác nhận nền chuyển màu khi dùng Tab và icon nảy khi lượt thích tăng từ
1 lên 2. Đã bỏ lượt thử trên bài của tài khoản mẫu và xác nhận số đếm về 1.
266 kiểm thử client, lint và build đạt. Với tab Vite mở từ trước, tải lại trang
để khởi tạo lại feed store. Bản sửa ở local, chưa commit/push/merge/deploy.

Thanh điều hướng chung ở desktop mở từ 80 lên 220 px khi rê chuột vào
hoặc dùng Tab tới một mục. Nhãn trượt ra cạnh icon. Cột nội dung giữ vị trí
và thanh tự thu lại khi rời chuột/focus. Mobile giữ thanh icon dưới. Thay đổi
nằm trong `client/src/App.css` và dùng quy tắc giảm chuyển động chung.
Chrome tại `/feed` xác nhận mở/thu bằng chuột, mở bằng Tab, vị trí cột bài
giữ nguyên ở 1440 px và thanh dưới không tràn ngang ở 390 px. Build đạt.
Ảnh `feed-sidebar-hover.jpg` trong thư mục visualization của phiên.

`/feed` có khung viết gọn, mở tại chỗ khi focus hoặc có nội dung/ảnh nháp.
Quyền xem, số ký tự, ảnh xem trước và nút Đăng bài hiện trong khung mở.
Desktop có cột bài rộng tối đa 700 px và thẻ lối tắt Trang cá nhân/Bạn bè.
Mobile dùng một cột. Màn tải lần đầu có khung giữ chỗ, màn rỗng có nút Viết
bài đầu tiên và lỗi có nút thử lại cạnh thông báo.

`PostCard` dùng chung ở Bảng tin, Hồ sơ và Chi tiết bài viết, tăng cỡ chữ
tác giả/thời gian, hiện quyền xem cạnh thời gian và gom số đếm vào hàng
Thích/Bình luận. Một ảnh hiển thị trọn trong giới hạn chiều cao. Bài có hơn
bốn ảnh/video có lối mở chi tiết để xem hết. Phạm vi tại `client/src/features/feed/`,
dùng API, thứ tự và quyền xem hiện có, không cần migration.

Chrome viewport 1440, 390 và 320 px xác nhận bố cục không cuộn ngang, khung
đăng mở khi nhập, giữ nháp khi sang chi tiết rồi quay lại, mở bình luận, vào
chi tiết và hiển thị bài ở Hồ sơ. Đã kiểm tra một bài hai ảnh và trả viewport
về mặc định trên tab `/feed`. Ảnh kiểm tra `feed-desktop.jpg` và `feed-mobile.jpg`
nằm trong thư mục visualization của phiên. Chưa kiểm tra trên điện thoại thật,
hoặc trực tiếp trong browser các ca rỗng/lỗi và lối xem hơn bốn ảnh. Chrome
automation thiếu quyền mở file local nên chưa kiểm tra chọn/gỡ ảnh bằng browser.

266 kiểm thử client, lint, build và `test:feed:integration` qua Vite/DB local
đạt. Integration kiểm tra bài chữ/ảnh, quyền xem, phân trang, Thích, sửa/xóa
và dọn dữ liệu kiểm thử. Workspace local trên `codex/dating-distance`, chưa
commit/push/merge/deploy.

## Mốc trước — Nghiệm thu Hẹn hò từ Khám phá đến Tin nhắn

Chrome desktop xác nhận hồ sơ ở khoảng 56 km bị loại với bán kính 50 km
và đứng đầu khi tăng lên 60 km vì phù hợp hai chiều. Gửi Thích nổi bật đổi
bộ đếm từ 1/1 sang 0/1, hiện giờ cấp lượt mới và vẫn cho Bỏ qua. Thích thường
còn khả dụng. Bên nhận Thích lại, mở đúng chat mới và gửi được tin thử.
Ở viewport 390×844, xác nhận nhãn Thích nổi bật, hộp xác nhận hủy và trạng
thái chỉ đọc sau hủy. Hai bên đều mất tương hợp, giữ lịch sử và ẩn ô gửi.

Nghiệm thu phát hiện API đồng bộ tin mới trả 403 khi người tham gia mở
hội thoại đã hủy. Đã cho phép đồng bộ lịch sử theo quyền đọc hiện có và
sửa nội dung bảng thông tin hội thoại để phản ánh trạng thái chỉ đọc.
Kiểm tra lại trên cả hai phiên xác nhận cảnh báo biến mất. Kiểm thử API
xác nhận đồng bộ theo con trỏ thành công, gửi tin/tệp, gọi và gửi qua
socket vẫn bị chặn. Hồi quy Dating/Realtime, 266 kiểm thử client, lint
và build đạt. Không cần migration.

Đã dọn cả bốn tài khoản và dữ liệu nghiệm thu. Các số đếm trước/sau trùng
khớp, gồm 22 account, 20 hồ sơ Hẹn hò, 27 lượt vuốt, 10 tương hợp, 16
hội thoại và 30 tin nhắn. Ảnh `dating-quota-desktop.jpg` và
`dating-read-only-mobile.jpg` nằm trong thư mục visualization của phiên.
Mobile được kiểm tra qua viewport Chrome. Thay đổi ở workspace local,
chưa commit/push/merge/deploy.

## Mốc trước — Hạn mức Thích nổi bật

Khám phá hiển thị số lượt còn lại. Khi hết lượt, nút Thích nổi bật bị vô hiệu
hóa và giao diện hiển thị giờ cấp lượt mới. Thích thường và Bỏ qua vẫn dùng
được. Giao diện làm mới hạn mức sau giờ cấp lượt, khi quay lại cửa sổ hoặc khi
máy chủ báo lượt vừa được dùng ở một phiên khác.

Backend tính các lượt SUPER đã lưu trong ngày theo UTC+7, dùng khóa theo người
gửi hiện có và kiểm tra hạn mức trong cùng transaction với lần gửi mới.
Gửi lại cùng thao tác đọc kết quả cũ. Hai yêu cầu cho hai hồ sơ khác nhau chỉ
tạo một lượt. Hết lượt trả HTTP 429 và thời điểm cấp lượt tiếp theo. API gợi ý
trả hạn mức của người xem trong metadata. Không cần migration.

Integration dating/direct, 266 kiểm thử client, lint và build đạt local.
Kiểm thử dùng hai phiên đăng nhập, chuyển thời gian bản ghi thử qua đúng mốc
00:00 và xác nhận Thích thường/Bỏ qua khi hết lượt. Chrome xác nhận trạng thái
còn 1/1 lượt và các nút hoạt động qua Vite :5173 trỏ đến backend kiểm thử
:3001. Trạng thái hết lượt đã kiểm thử qua API, chưa thao tác gửi trong Chrome.
Thay đổi hiện có trong working tree trên `codex/dating-distance`, chưa
commit/push/merge/deploy.

## Mốc trước — Gợi ý Hẹn hò theo tiêu chí hai chiều

Khám phá áp dụng bộ lọc và điều kiện loại trừ của người xem trước. Trong các
hồ sơ còn lại, những người có tiêu chí tuổi, giới tính và bán kính đã bật phù
hợp với người xem được ưu tiên. Hồ sơ chỉ phù hợp một chiều hoặc thiếu dữ
liệu để đối chiếu vẫn có thể xuất hiện. Bán kính dùng khoảng cách ước tính
chưa làm tròn. API chỉ dùng tiêu chí của người kia để sắp thứ tự nội bộ.

`server/modules/dating/services/match.service.js` ưu tiên nhóm hai chiều
trong PostgreSQL trước khi lấy mẫu tối đa 5 lần số gợi ý yêu cầu. Trong mẫu,
mỗi nhóm vẫn xếp theo số bạn chung, với thứ tự ngẫu nhiên khi bằng nhau.
Tính năng dùng các trường hiện có, không cần migration.

`client/scripts/datingIntegration.cjs` xác nhận tuổi, giới tính, bán kính,
thứ tự theo bạn chung, trường hợp thiếu cấu hình hoặc khu vực và tính riêng
tư của tiêu chí. Integration dating/direct, 266 kiểm thử client, lint và
build đều đạt local. Phạm vi nghiệm thu của mốc này là API và hồi quy.
Thay đổi hiện có trong working tree trên `codex/dating-distance`, chưa
commit/push/merge/deploy.

## Mốc trước — Lọc khoảng cách Hẹn hò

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

- **Nghiệm thu Lưu bài viết (2026-11-09).** Hai QA/23 bài, điều hướng và
  reload,10→20→23,bỏ lưu,PRIVATE/xóa/unfriend/block,đổi user và API ngắt/
  GET xác nhận/retry, desktop/390/320 đạt. Sửa offset sau thu quyền/cursor
  sau refresh lỗi.375 tests/lint/build và ba integrations đạt; QA dọn,
  26 counts/hashes khớp sau mọi suite; chỉ local.

- **Nghiệm thu Thông báo realtime (2026-11-09).** Hai QA/nhiều tab, badge/
  list/đọc một-tất cả/đích bài-bạn bè-hồ sơ-chat, reload và API ngắt/reconnect,
  desktop/390/320 đạt. Sửa MESSAGE/read_all/vị trí đọc/initial loading.
  372 tests/lint/build và integrations đạt; QA dọn, 26 số đếm/hash khớp.

- **Nghiệm thu UI ảnh và Chia sẻ (2026-11-09).** Đủ điểm mở/ảnh ngoài preview,
  gallery/quay lại/retry, copy/paging/search/note/DIRECT/GROUP/PRIVATE/mở bài
  từ chat, desktop/390/320. Sửa avatar/focus/scroll/portal, 368 tests/lint/build
  và hai integrations đạt. DB bốn TEXT, QA dọn/24 hashes khớp; chỉ local.

- **Realtime cảm xúc bài viết (2026-11-09).** Card/danh sách đang mở tự đồng
  bộ thêm/đổi/gỡ, giữ lựa chọn đúng từng user/nhiều tab. Reconnect, race,
  unfriend/block/visibility/delete và rollback được kiểm tra. 368 client/
  15 backend tests, lint/build, integrations và UI desktop/390/320 đạt;
  QA dọn, 24 số đếm/hash khớp. Chi tiết/giới hạn ở mốc hiện tại; chỉ local.

- **Nghiệm thu Hẹn hò qua UI (2026-11-09).** Hai tài khoản đi trọn hồ sơ/ảnh/
  bộ lọc/ẩn hiện/LEFT/RIGHT/SUPER/quota/likes/match/chat/reload/unmatch giữ lịch
  sử và khóa gửi hai phía. DB đúng, QA dọn và 24 số đếm/hash khớp. Không sửa
  source Hẹn hò; còn điện thoại thật/mạng lỗi UI.

- **Danh sách người bày tỏ cảm xúc (2026-11-09).** Dialog/sheet dùng chung,
  Tất cả/6 tab/counts, avatar/tên/link hồ sơ, tải thêm/làm mới, lỗi/mất quyền
  và keyboard/focus. 352 tests, lint/build và integration thật đạt; Chrome
  4 entry point, 20→26, đủ bộ lọc, desktop/390/320, mất/khôi phục quyền đạt.
  QA dọn, 16 số đếm/hash khớp. Chưa thiết bị thật; realtime bổ sung ở mốc mới.

- **Bộ chọn cảm xúc bài viết (2026-11-09).** UI đủ 6 loại trên PostCard dùng
  chung, thêm/đổi/gỡ, tổng/icon, menu và bàn phím; khóa/GET khi chưa rõ kết quả.
  340 tests, lint/build, feed/saved integration đạt. Chrome đổi đủ 6 loại/gỡ/
  LIKE/reload trên QA và kiểm tra desktop/390/320; fixture dọn, 15 hash khớp.
  Chưa chạm giữ điện thoại thật hoặc ngắt mạng browser; thay đổi chỉ local.

- **Giao diện Hẹn hò theo hướng Facebook Dating (2026-11-07).** Sidebar,
  thẻ ảnh/nút tròn, lưới lượt thích/dialog, danh sách tương hợp, tách Hồ sơ/
  Bộ lọc và xem trước. 328 tests, lint/build, dating integration đạt; Chrome
  desktop/390/320 đã kiểm tra. Có backup và bộ rollback được dry-run.

- **Dữ liệu thử Hẹn hò (2026-11-07).** Đã seed 12 tài khoản, 24 ảnh local,
  3 lượt thích đến Nam. HTTP xác nhận đúng bộ lọc/ảnh, Chrome xác nhận Khám
  phá/chuyển ảnh/Đã thích bạn. Chạy lại seed thêm 0; dữ liệu mẫu được giữ.

- **Khung xem ảnh bài viết (2026-11-07, code/API/file đã kiểm thử).** Dùng
  chung trên các entry point, chọn đúng ảnh, bộ đếm/thumbnail/navigation,
  keyboard/swipe handlers, retry và kiểm tra lại quyền. 328 tests, lint/build
  và photos integration đạt. Browser tắt; chưa nghiệm thu trực quan/điện thoại.

- **Chia sẻ bài viết (2026-11-07, code/API/DB đã kiểm thử).** Copy link,
  gửi note+URL qua DIRECT/GROUP và mở bài theo quyền người nhận. Pending/key
  giữ trong phiên, lookup trước retry. 317 tests, lint/build và share integration
  đạt. Browser lượt này bị tắt, chưa nghiệm thu UI chia sẻ.

- **Giao diện Gần thống nhất (2026-11-07):** theme giấy ấm/xanh rừng/đất nung,
  Lucide, Tổng quan theo phiên thật, Bảng tin và shell/search responsive;
  PageLoading dùng chung, auth/profile/settings/inbox đồng bộ điểm nhấn.
  306 tests, lint/build và browser smoke desktop/tablet/mobile đạt. Chi tiết phạm
  vi kiểm tra/giới hạn ở mốc hiện tại; local, chưa commit/push/merge/deploy.

Các mục dưới đây đã được kiểm tra trong quá trình phát triển frontend local:

- **Lưu bài viết (2026-11-07, code/API/DB đã kiểm thử).** Nút lưu dùng chung,
  trang `/saved`, đồng bộ cờ lưu và kiểm tra sau lỗi. PUT/DELETE idempotent,
  xử lý duplicate legacy và quyền xem. 306 client tests, lint/build và
  saved/feed integration đạt. Browser chờ bật quyền local.

- **Thông báo tức thời (2026-11-07, code/API/socket đã kiểm thử).** Dùng
  chung realtime Tin nhắn, badge tự đồng bộ, nút tải cập nhật và read giữa
  phiên. 297 client tests, lint/build, notification-realtime/notifications/
  message-realtime integration đạt. UI đã bổ sung nghiệm thu ở mốc 2026-11-09.

- **Cài đặt riêng tư và thông báo (2026-11-07, code/API đã kiểm thử).**
  Ba mức riêng tư, năm nhóm thông báo, chỉ lưu thay đổi và đọc lại sau
  phản hồi chưa rõ. 291 client tests và ba integration liên quan đạt.
  Browser tiếp tục chờ bật quyền điều khiển local.

- **Cài đặt tài khoản (2026-11-07, code/API đã kiểm thử).** Đổi mật khẩu,
  thu hồi refresh token, quản lý các phiên khác. 284 client tests, lint/build
  và settings/refresh integration đạt. Browser chờ bật quyền local.

- **Quên mật khẩu qua OTP (2026-11-07).** Luồng email/OTP/mật khẩu mới,
  giới hạn gửi/thử, token có mục đích riêng, transaction dùng một lần và
  thu hồi refresh token. 282 client tests, lint/build, recovery/registration
  integration đạt. Chrome desktop/mobile viewport kiểm tra tới form mật khẩu.

- **Tạo tài khoản và xác thực email (2026-11-07).** Form/API đăng ký,
  xử lý trùng/mất phản hồi, gửi lại và xác thực email. 279 client tests,
  lint/build và registration integration đạt. Chrome thử validation,
  duplicate username và mobile. SMTP thật còn chờ cấu hình.

- **Menu hồ sơ và quản lý chặn (2026-11-07).** Sao chép liên kết, xác nhận
  chặn, mục Đã chặn và bỏ chặn có phân trang. Khôi phục trạng thái sau lỗi,
  xử lý chặn ngược/inactive và từ chối block ID cũ. 277 client tests, bốn bộ
  integration và browser desktop/mobile viewport đạt. Giới hạn ở mốc hiện tại.

- **Tab Bạn bè trên hồ sơ (2026-11-07).** Thẻ avatar/tên, tìm theo tên, tải
  thêm, mở hồ sơ và link quản lý riêng cho chủ hồ sơ. API kiểm tra quyền và
  lọc chặn hai chiều trước count/pagination. 272 client tests, lint/build,
  user-profile/friends integration và browser desktop/mobile viewport đạt.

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
  pass; giữ màn hình chat mobile toàn chiều cao. Bản 2026-11-06 thay tooltip
  desktop bằng thanh mở rộng khi rê chuột hoặc dùng Tab, kiểm tra tại `/feed`.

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

**Hiện tại — Lưu bài viết đã nghiệm thu/sửa lỗi (2026-11-09).**
375 tests, lint/build, saved/feed/reactions realtime đạt. UI hai user/23 bài,
đủ điều hướng/phân trang/quyền/đổi tài khoản/API ngắt/desktop/390/320; hai lỗi
phân trang đã sửa/thử lại. QA dọn,26 hashes khớp. API/Vite đang chạy; giới
hạn cảm ứng thật/screen reader/mất response sau commit ở mốc trên. Task tiếp
đề xuất nghiệm thu Cài đặt, chưa duyệt; chưa commit/push/merge/deploy.

**Mốc trước — Thông báo realtime đã nghiệm thu/sửa lỗi (2026-11-09).**
372 tests, lint/build và ba integration đạt. UI hai user/nhiều tab, API
gián đoạn/reconnect, desktop/390/320; QA An32/Bình1 đã dọn, 26 hashes khớp.
API/Vite hoạt động; giới hạn thiết bị thật/mất response lúc ghi ở mốc trên.
Task tiếp chưa duyệt, chưa commit/push/merge/deploy.

**Mốc trước — nghiệm thu ảnh và Chia sẻ đã đạt (2026-11-09).**
Đã sửa các lỗi UI avatar/focus/scroll và kiểm thử lại. 368 tests, lint/build,
photos/share integrations đạt; UI desktop/390/320, DB 4 tin và QA/24 hashes
khớp baseline. Giới hạn ở mốc trên. Task tiếp chưa được duyệt, chưa push/merge.

**Mốc trước — realtime cảm xúc và nghiệm thu Hẹn hò đã đạt (2026-11-09).**
368 client/15 backend tests, lint/build, HTTP/socket/DB integrations và UI
hai user/nhiều tab, desktop/390/320 đạt. QA dọn/24 hashes khớp; API/Vite
đang chạy. Giới hạn thiết bị thật/mạng UI/multi-node ở mốc trên; chưa push/merge.

**Mốc trước — danh sách người bày tỏ cảm xúc đã triển khai/kiểm thử (2026-11-09).**
4 entry point, đủ tab và phân trang, keyboard/focus, desktop/mobile và mất/
khôi phục quyền qua UI đạt. 352 tests, lint/build và integration thật đạt;
16 số đếm/hash dữ liệu cũ khớp sau dọn QA. Giới hạn ở mốc trên; chưa push/merge.

**Mốc trước — bộ chọn 6 cảm xúc bài viết đã triển khai và kiểm thử (2026-11-09).**
UI dùng chung, thêm/đổi/gỡ, khóa/GET đối chiếu; 340 tests, lint/build và feed/saved
integration đạt. Chrome đủ 6 loại trên QA, desktop/390/320 đạt, dữ liệu cũ khớp
15 hash sau cleanup. Chưa điện thoại thật/mạng lỗi browser. Chi tiết ở mốc trên.
Backend race reaction và API/DB feed/comments/saved/share đã xác minh ở mốc trước.
Thay đổi chỉ local, chưa commit/push/merge/deploy.

**Mốc trước — giao diện Hẹn hò mới sẵn sàng để thử.** Đã đổi bố cục theo kế
hoạch người dùng duyệt, kiểm tra desktop/mobile giả lập và các checks ở mốc
hiện tại. Có rollback riêng 4 file UI, dữ liệu mẫu/lịch sử Nam giữ nguyên.
Thay đổi local, chưa commit/push/merge/deploy.

**Mốc trước — dữ liệu mẫu Hẹn hò sẵn sàng để thử.** Đã giữ 12 tài khoản mới,
24 ảnh và 3 lượt thích đến Nam trong DB local. Khám phá có gợi ý và tab Chrome
đang mở đúng tài khoản Nam. Chạy lại seed không tạo trùng. Chưa thao tác thích
lại/tạo match/gửi tin trong lượt này. Chi tiết ở mốc hiện tại phía trên.

**Mốc trước — thiết kế giao diện Gần thống nhất.** Đã hoàn tất thay đổi frontend
và kiểm tra trong phạm vi mốc UI phía trên. Bảng tin, Saved, search và inbox vẫn
dùng backend/service/store hiện có. 306 tests, lint/build, HTTP health và browser
smoke đạt; cần tiếp tục nghiệm thu mutation/realtime/mạng lỗi và thiết bị thật.
Thay đổi local, chưa commit/push/merge/deploy; ml/CSV giữ nguyên.
Các đoạn tiếp theo là lịch sử mốc trước.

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
| UI Lưu bài viết2026-11-09 |375/375 tests,lint/build,saved/feed/reactions realtime đạt. UI hai QA/23 bài,feed-profile-detail-menu-Saved/reload,10→20→23,bỏ lưu/quyền/đổi user/API ngắt/GET xác nhận/retry,desktop/390/320. Sửa offset sau thu quyền/cursor sau refresh lỗi. QA dọn,26 counts/hashes khớp sau mọi suite; main508.41 kB. Chưa cảm ứng thật/screen reader/mất response sau commit UI; cờ lưu tab khác cần refresh |
| UI Thông báo realtime 2026-11-09 | 372/372 tests, lint/build, notifications HTTP/realtime và reactions realtime đạt. UI hai user/nhiều tab, badge26→30/đọc một-tất cả/31 mục/đích đúng/PRIVATE/reload/API ngắt-reconnect, desktop/390/320 đạt. Sửa MESSAGE/read_all/anchor/loading. DB An32/Bình1 unread0, QA dọn/26 counts-hashes khớp sau mọi suite. Main508.30 kB; còn thiết bị thật/screen reader/badge99+/gián đoạn lúc ghi UI |
| UI ảnh và Chia sẻ 2026-11-09 | 368/368 tests, lint/build và photos/share integration đạt. UI IAB/Edge đủ card entry +gallery, chọn ảnh/counter/thumbnail/retry, clipboard,17 chat/DIRECT/GROUP/PRIVATE, desktop/390/320. Sửa avatar38×38, focus wrap/return/scroll/portal. DB4 TEXT/0 PostShare, hai lượt QA dọn/24 số đếm/hash khớp. Main507.44 kB; còn cảm ứng thật/clipboard từ chối/mạng lỗi UI/screen reader |
| Realtime cảm xúc 2026-11-09 | 368/368 client, 6 watch + 9 message/auth/media backend tests, lint/build đạt. Realtime HTTP/socket/DB thật: 6 loại, nhiều user/tab, list nhiều trang/filter, reconnect, quyền và rollback đạt. Feed/saved/reactionPeople/notification hồi quy đạt. UI IAB/Edge desktop/390/320, tổng 0 giữ dialog, own choice đúng; QA dọn và 24 số đếm/hash khớp sau mọi suite. Main chunk 507.38 kB cảnh báo; chưa touch thật/ngắt mạng UI/multi-node |
| Nghiệm thu Hẹn hò 2026-11-09 | UI hai QA tạo hồ sơ/4 ảnh/ảnh chính/preview/filter/ẩn-hiện, LEFT/RIGHT/SUPER/quota/likes/match/chat/reload/unmatch giữ lịch sử/khóa gửi hai phía đạt. DB 4 swipe/1 inactive match/2 TEXT; QA/file/credential dọn, 24 số đếm/hash khớp. Desktop/hẹp/390/320; chưa cảm ứng thật/mạng lỗi UI, không sửa source/chạy lại suite cũ |
| Danh sách người thả cảm xúc 2026-11-09 | 352/352 tests, lint/build, reactionPeople integration HTTP/DB đạt. Chrome 4 entry point, 20→26, 6 tab gồm rỗng, mở hồ sơ, keyboard/focus/đóng, desktop/390/320, PRIVATE→PUBLIC khi modal mở đạt. QA dọn, 16 số đếm/hash khớp; viewport reset. Build cảnh báo main 503.29 kB; chưa điện thoại thật/mạng lỗi UI/realtime |
| Bộ chọn 6 cảm xúc 2026-11-09 | 340/340 unit tests, lint/build, feed/saved integration đạt. Chrome đổi đủ 6/gỡ/LIKE/reload, End/Escape/focus/click ngoài, desktop/390/320. Sửa lấn scrollbar 320; viewport reset, QA dọn cả notification/log, 15 số đếm/hash khớp baseline. Chưa touch thật/ngắt mạng browser |
| Khôi phục đăng nhập local 2026-11-07 | Trước: Vite/API ECONNREFUSED, DB healthy. Sau: 2 origin /login 200, health OK; QA login → account/me → logout pass, fixture dọn và account/user vẫn 36/34. Node API/Vite còn chạy; không sửa source hoặc DB gốc |
| Tiếp tục nghiệm thu Hẹn hò 2026-11-07 | UI Chrome/Edge: đăng nhập, tạo 2 hồ sơ/4 ảnh, đổi ảnh chính An và lưu bộ lọc Bình; DB xác nhận. CUA lại tự dừng vì URL không chắc khi đổi cửa sổ; chưa thích/match/chat/hủy. Đã dọn đủ fixture/files/credentials, 12 số đếm và hash Nam khớp baseline; không sửa source/chạy suite mới |
| Bắt đầu nghiệm thu trọn luồng Hẹn hò 2026-11-07 | Chưa hoàn tất: Computer Use tự dừng vì không xác minh URL Chrome. Đã dọn 4 fixture, toàn bộ 12 số đếm và hash Nam khớp baseline; chưa có xác nhận mutation UI, không chạy suite mới |
| Giao diện Hẹn hò 2026-11-07 | 328/328 client tests, lint/build, dating integration đạt. Chrome native desktop + DevTools 390×844/320×740: ảnh/nút, likes grid/dialog, filter/profile preview/matches hiển thị. Desktop đã khôi phục; Nam vẫn 9 lượt vuốt và bộ lọc cũ. Rollback dry-run đạt; chưa Apply, chưa mutation UI/thiết bị thật |
| Seed Hẹn hò 2026-11-07 | Node syntax pass; HTTP thật qua Vite/API/DB: 12 gợi ý đúng tiêu chí Nam, 3 likes đến, 24 JPEG 200; chạy lại thêm 0. Chrome thấy hồ sơ/ảnh, carousel 1/2–2/2–1/2 và 3 incoming cards. Không thử match/gửi tin, không chạy lại suite ứng dụng |
| Trình xem ảnh bài viết 2026-11-07 | 328/328 tests, lint/build và photos integration đạt; hai user/ảnh/file fixture đã dọn. Browser inventory disabled; layout, focus/scroll, gesture thực chưa nghiệm thu |
| Chia sẻ bài viết 2026-11-07 | 317/317 client tests, lint/build và share integration đạt; ba user/17 conversation fixture đã dọn. Browser inventory báo disabled, clipboard/dialog desktop/mobile chưa nghiệm thu |
| Redesign Gần 2026-11-07 | 306/306 client tests, lint/build/diff check đạt; frontend 200/API health OK. Browser 1440/1024/390/320 theo màn đại diện, CTA/search thật/nháp qua Saved/keyboard rail/login validation đạt. Viewport reset; ảnh gan-home-desktop.png, gan-feed-mobile.png. Chưa chạy mutation/upload/mạng lỗi/đa phiên hoặc điện thoại thật trong task UI |
| Lưu bài viết 2026-11-07 | 306/306 client tests, lint/build, saved integration và feed regression đạt; fixture riêng đã dọn. Browser inventory báo local browser use disabled, chưa nghiệm thu desktop/mobile |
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
- Task hiện tại thêm trình xem ảnh bài viết qua trigger/viewer/store riêng,
  dùng chung với tab Ảnh hồ sơ và tests/docs. Không backend/migration/dependency
  hoặc commit mới. Mốc local trước là Chia sẻ và redesign Gần (Lucide/lockfile),
  Lưu bài viết, Thông báo realtime, Cài đặt, auth, hồ sơ và thu hồi tin
  nhắn; xem lịch sử phía trên. Giữ nguyên mọi thay đổi cũ và phần AI ml/CSV riêng.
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
  khôi phục comment/bài đã xóa. Chia sẻ có copy link/gửi chat; chưa repost feed.
  Đã có lưu bài và 6 cảm xúc bài viết; chưa upload video, sắp xếp media,
  cảm xúc khác LIKE cho bình luận hoặc realtime bài mới/nội dung sửa/comments.
  Cảm xúc bài viết/card/list đã realtime; còn thiết bị thật/screen reader/mạng
  lỗi UI, multi-node adapter/outbox. Main bundle hiện cảnh báo 508.41 kB.
- Saved đã nghiệm thu UI/phân trang/quyền/lỗi API/đổi tài khoản. Chưa đồng bộ
  cờ lưu giữa tab/thiết bị, thư mục hoặc tìm trong Saved. Thu quyền gỡ card
  được watch; card ngoài vùng watch cần đọc/tương tác lại. Còn cảm ứng thật/
  screen reader/mất response sau commit UI; unit/integration có race/unknown-write.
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
  Tìm kiếm đã nối API, acceptance sâu còn chờ. Thông báo realtime đã nghiệm thu
  UI hai user/nhiều tab; còn push hệ điều hành/UI xóa, thiết bị thật/screen reader.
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
│   │   ├── components/ui/            Brand, Button, Icon (Lucide), Avatar, UserProfileLink, dialogFocus
│   │   │                            TopbarSearch, PageLoading
│   │   ├── features/
│   │   │   ├── auth/                 Login, RegisterPage, VerifyEmailPage, registrationService
│   │   │   │                         ForgotPasswordPage, recoveryService
│   │   │   │                         provider/session, guard, logout
│   │   │   ├── settings/             SettingsPage, settingsService, settings.css
│   │   │   │                         PreferencesPanel, preferenceService, preferenceStore
│   │   │   ├── feed/                 FeedPage, PostComposer, PostCard
│   │   │   │                         feedStore, draftStore, feedRuntime
│   │   │   │                         Saved offset invalidation khi thu quyền, clearOnRefresh xóa cursor
│   │   │   │                         postService, postValidation, feed.css
│   │   │   │                         PostCollection, profilePostsService, PostDetailPage, postDetailService
│   │   │   │                         PostActions, PostEditDialog, ImagePreview
│   │   │   │                         postEditDrafts, postEditValidation, post-actions.css
│   │   │   │                         PostReactionButton, ReactionSummary, reactions.css
│   │   │   │                         reactions.js, reactionPress.js
│   │   │   ├── reactions/            ReactionPeopleDialog, reactionPeopleService/Store
│   │   │   │                         reaction-people.css (dialog/sheet và trigger)
│   │   │   │                         postReactionChannel, usePostReactionUpdates, reactionSync
│   │   │   ├── comments/             CommentsSection, CommentItem, service/store/drafts/validation
│   │   │   │                         comments.css
│   │   │   ├── saved/                SavedPostsPage, SavePostButton, SavedProvider, context/service/store
│   │   │   ├── sharing/              PostShareButton/Dialog, ShareProvider, shareContext, postShare, sharing.css
│   │   │   ├── photos/               PostPhotoTrigger/Viewer, postPhotoStore, photos.css
│   │   │   ├── profile/              MyProfilePage, ProfileEditor, profile.css
│   │   │   │                         profileService/Store/Drafts/Runtime/Validation
│   │   │   │                         ProfileMediaPanel, profile-media.css
│   │   │   │                         profileMediaValidation/Drafts/Store
│   │   │   │                         ProfileDetailsPanel, profile-details.css
│   │   │   │                         profileDetailsValidation/Drafts/Service (dùng chung profileStore)
│   │   │   │                         ProfileSections, ProfilePosts, ProfileGallery, profilePhotos, ProfileFriends
│   │   │   │                         UserProfilePage, ProfilePhoto, ProfileCover, ProfileMenu
│   │   │   │                         userProfileService/Store
│   │   │   ├── friends/              FriendsPage, friends.css, friendsService/Store/Memory/Runtime
│   │   │   │                         RelationshipControls (gồm BlockDialog), relationshipStore
│   │   │   ├── dating/               DatingPage, DatingProfileEditor, DatingProfileCard, DatingMedia, datingService, dating.css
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
│   │   │   │                         MessageText, postLinks: link bài canonical, không fetch preview
│   │   │   ├── search/               SearchPage, search.css, searchService, searchPeopleStore
│   │   │   ├── notifications/        Provider/Bell/Page, context, service/store, notifications.css
│   │   │   │                         realtime qua messageRealtime.listenNotifications
│   │   │   │                         MESSAGE target, read_all rows, restart/initial read, giữ scroll đọc
│   │   │   ├── home/                 Tổng quan, home.css, trang khung, 404
│   │   │   └── development/          Health check API
│   │   ├── services/                 apiClient, api, mediaUrl, currentAuthor, userProfilePath, postPath, searchPath
│   │   └── App.jsx, App.css, index.css, main.jsx
│   ├── scripts/                      authDemo và scripts integration, gồm userProfileIntegration.cjs
│   ├── tests/                        Tests theo feature, gồm userProfile.test.js, fixtures/
│   ├── docs/                         Hướng dẫn theo feature, gồm FRONTEND_USER_PROFILE.md
│   │                                 SAVED_POSTS_UI_ACCEPTANCE_2026_11_09.md, FRONTEND_SAVED_POSTS.md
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
│   │   ├── content/                  post.service/controller, helpers/postReactionEvents (hint sau commit/quyền)
│   │   └── search/services/          search.service.js: user search + stable ID tie-break
│   ├── database/migrations/          18 migrations, gồm recovery_attempts và bộ lọc khoảng cách Hẹn hò
│   ├── database/mock_data/           SQL mock của nhóm, seed_dating_demo.js bổ sung 12 tài khoản UI local
│   ├── middlewares/                 profileImageUpload.middleware.js và middleware khác
│   ├── utils/                       fileStorage.js và utility khác
│   ├── config/, sockets/             socketAuth: access identity/lifetime, message/notification/call, postReaction.socket
│   ├── tests/                        token.helper, profileImage/Details, textMessage/socketAuth, postReactionSocket, backend/stress
│   ├── private_uploads/messages/     Tệp chat riêng tư, gitignored
│   └── uploads/                      File runtime, messages legacy chỉ đọc qua API
├── docs/
│   ├── backend_docs/, backend_todo/, DucPM88/
│   ├── BÁO CÁO ĐỒ ÁN/ẢNH TEMPLATE BIỂU ĐỒ/  9 ảnh template + 5 file PlantUML (`01_`–`05_`) + 3 file viết báo cáo (`06_`–`08_`)
│   ├── TEST_REPORT_2026_10_29.md
│   └── Speed Dating Data.csv         Dữ liệu AI local chưa commit
└── ml/                               Công việc AI local chưa commit
    ├── phase1.py, phase2.py, inference.py, evaluation.py
    ├── artifacts/phase1/, artifacts/phase2/
    ├── reports/, tests/, requirements*.txt, README.md
    └── .venv/                        Môi trường Python local
```

## 5. Các bước tiếp theo (Next Steps)

Đã hoàn tất các task đã duyệt: nghiệm thu Hẹn hò, realtime cảm xúc, UI khung
ảnh/Chia sẻ, Thông báo realtime và Lưu bài viết. Không lập lại các task này.
Task tiếp chưa duyệt; đề xuất nghiệm thu UI Cài đặt bằng QA riêng: quyền
riêng tư/thông báo, lưu/đọc lại/lỗi kết nối/cách ly phiên,desktop/390/320;
đối chiếu API/DB và cleanup. Cài đặt tài khoản/bảo mật là mốc kế tiếp nếu
được duyệt; thao tác đổi mật khẩu qua UI cần người dùng nhập theo Computer
Use policy. Không tự mở rộng sang tính năng mới.

Realtime cảm xúc đã kiểm tra hai user/nhiều tab và reconnect bằng socket thật.
Còn điện thoại thật/screen reader, fault injection mạng qua UI; nếu triển khai
nhiều API process cần thiết kế adapter chung/outbox và nghiệm thu riêng.
Tham khảo `client/docs/FRONTEND_POST_REACTIONS_REALTIME.md`.

Danh sách người thả cảm xúc đã hoàn tất UI/service/store, API và Chrome ở 4
entry point ngày 2026-11-09. Tiếp tục nghiệm thu điện thoại thật/screen reader,
offline/retry qua UI theo `client/docs/FRONTEND_REACTION_PEOPLE.md`.
Nếu làm task tối ưu bundle, main hiện 508.41 kB và dialog lazy-load riêng;
chưa chỉnh chunk limit hoặc cấu hình build để che cảnh báo.

Bộ chọn đủ 6 cảm xúc đã hoàn tất UI/service/store và kiểm thử ở mốc trước.
Nếu tiếp tục nghiệm thu, ưu tiên điện thoại cảm ứng thật: chạm giữ/cuộn/pinch,
VoiceOver/TalkBack; kiểm tra mạng lỗi qua UI theo
`client/docs/FRONTEND_POST_REACTIONS.md`. Dùng QA riêng và cleanup cả notification
/delivery logs do DB local thiếu cascade, không reset dữ liệu cũ.
Luồng đăng bài/bình luận/lưu/chia sẻ đã xác minh API/DB ở mốc trước cùng ngày.
Giữ API/Vite chạy; nếu Docker lặp lỗi stale socket, tham khảo runtime backup
và logs của mốc hiện tại trước khi sửa code hoặc thay dữ liệu.

Lỗi mất kết nối khi đăng nhập đã khôi phục môi trường: người dùng tải lại
trang tại localhost:5173 hoặc 127.0.0.1:5173 và thử đăng nhập tài khoản của
mình. Vite/API local cần tiếp tục chạy; nếu mất kết nối trở lại, kiểm tra hai
tiến trình và logs `login-recovery-runtime` trước khi sửa auth hoặc DB.

Nghiệm thu Hẹn hò đã hoàn tất ngày 2026-11-09; phần gián đoạn trước đã được
bổ sung bằng UI và đối chiếu DB/cleanup mới. Tham khảo
`client/docs/DATING_UI_ACCEPTANCE_2026_11_09.md`. Còn điện thoại thật hoặc
mạng lỗi UI nếu cần nghiệm thu sâu hơn; không lập lại task xây chức năng cũ.

Giao diện Hẹn hò mới đã được người dùng chấp nhận, không cần rollback. Tiếp tục
thử hồ sơ/likes/matches và bộ lọc trên thiết bị thật khi có điều kiện. Backup
cũ vẫn được giữ để tham khảo. Chưa push/merge/deploy.

Người dùng có thể thử ngay `/dating` bằng tài khoản Nam: Khám phá có 12 hồ sơ
mẫu mới; Đã thích bạn có 3 hồ sơ, Thích lại để tạo tương hợp và mở chat.
Seed không reset thao tác đã thử; sau khi xem hết bộ mẫu, cần bổ sung dữ liệu
mới nếu muốn tiếp tục khám phá. Không chạy clear/reset toàn bộ mock để làm mới.

Khung ảnh và Chia sẻ đã nghiệm thu UI ngày 2026-11-09, không còn chờ bật browser.
Nếu nghiệm thu sâu thêm: điện thoại thật/swipe/pinch/screen reader, clipboard
bị từ chối, ngắt mạng/uncertain/logout ngay khi dialog mở; phát mixed video
qua UI. Theo `client/docs/POST_PHOTOS_SHARE_UI_ACCEPTANCE_2026_11_09.md` và
hai docs feature. Chưa migration mới, không reset dữ liệu cũ.

UI đã được kiểm tra browser trong phạm vi mốc redesign trước. Tiếp tục
nghiệm thu điện thoại thật/cảm ứng/IME và các ca ghi/upload,
offline/retry, nhiều phiên. Các kiểm tra thiết kế không thay thế acceptance
nghiệp vụ đầy đủ bên dưới. Bản local tại `http://localhost:5173/`.

Lưu bài viết đã nghiệm thu đầy đủ phạm vi plan ngày2026-11-09, gồm điều
hướng/bỏ lưu/phân trang/quyền/lỗi API/đổi tài khoản/desktop/390/320 và hai
bản sửa phân trang. Theo `client/docs/SAVED_POSTS_UI_ACCEPTANCE_2026_11_09.md`.
Nếu kiểm tra sâu thêm: cảm ứng thật/screen reader/mất response sau commit
qua UI. Không cần migration mới; chưa đồng bộ cờ lưu giữa tab/thiết bị.

Thông báo realtime đã nghiệm thu hai tài khoản/nhiều tab ngày 2026-11-09,
gồm danh sách cũ/đọc/các đích/reload/API ngắt và reconnect/desktop/mobile.
Nếu kiểm tra sâu thêm: điện thoại thật/screen reader, badge99+ và mất response
đúng lúc ghi qua UI. Theo `client/docs/NOTIFICATIONS_UI_ACCEPTANCE_2026_11_09.md`.

Nghiệm thu `/settings?tab=privacy` và `/settings?tab=notifications`
bằng tài khoản thử. Đã xem form Privacy trên mobile trong lượt redesign;
còn thao tác lưu, đọc lại sau lỗi và đồng bộ quyền giữa phiên.

Nghiệm thu Cài đặt tại `http://127.0.0.1:5173/settings` và
`/settings?tab=sessions` sau khi bật lại điều khiển browser local trong
Work settings. Dùng tài khoản thử cho đổi mật khẩu/thu hồi phiên. Kiểm tra
menu avatar, form, xác nhận, lỗi mạng và desktop/mobile.

Ưu tiên nghiệm thu SMTP thật cho cả xác thực đăng ký và Quên mật khẩu.
Mở `http://127.0.0.1:5173/forgot-password` để xem giao diện. Sau triển khai
migration 18, người có OTP/token khôi phục cũ cần yêu cầu mã mới.

0. Cấu hình SMTP thật qua môi trường local rồi nghiệm thu email xác thực
   với hộp thư người dùng. Các biến mail đang có giá trị mẫu. Xem form tại
   `http://127.0.0.1:5173/register`. Luồng API đã được kiểm thử với email
   giữ nội bộ, chưa kiểm chứng gửi/nhận mail thật.

1. Khi có thiết bị thật, kiểm tra cảm ứng và bàn phím mobile cho luồng Hẹn hò.
   Tích hợp AI là phạm vi riêng, chờ model mới và kết quả đánh giá. Giữ công
   việc ml/CSV riêng.
2. **Review bản sửa auth với nhóm backend:** đọc `AUTH_REFRESH_TOKEN_FIX.md`, xác
   nhận rollout cookie cũ cần re-login, strict replay và access JWT TTL. Bản sửa đã
   pass local; chưa push/merge/deploy. Không có migration/reset token cần chạy.
3. Tiếp tục nghiệm thu desktop/mobile các task trước theo checklist
   `FRONTEND_PROFILE_POSTS_AND_DETAIL.md`, `FRONTEND_NOTIFICATIONS.md` và
   `FRONTEND_SEARCH.md`: timeline, chi tiết bài, thông báo và tìm kiếm. Browser đã
   dùng được trong mốc message-send; hộp thư/gửi tin/cuộn/unread đã nghiệm thu.
   Tin nhắn đã hoàn tất lượt nghiệm thu hai phiên trên bố cục mới theo báo cáo;
   kiểm tra thiết bị/IME thật và upload từ Edge là giới hạn tùy môi trường còn lại.
4. Thử menu tác vụ trên hồ sơ thành viên và mục Đã chặn tại
   `http://127.0.0.1:5173/friends?tab=blocked`. Dùng tài khoản thử để kiểm tra
   các thao tác chặn/bỏ chặn. Kiểm tra cảm ứng trên thiết bị thật và luồng
   mất kết nối trên browser khi có điều kiện. Build đang cảnh báo chunk
   chính vượt 500 kB, có thể xem xét tách route khi tối ưu tải trang.
   Xem tab Bạn bè tại `http://127.0.0.1:5173/profile?tab=friends`, thử tìm tên,
   mở hồ sơ và vào Quản lý bạn bè. Khi có thiết bị thật, nghiệm thu cảm ứng
   và bàn phím tìm tên. Có thể kiểm tra thêm retry khi lỗi mạng tải danh sách.
   Xem tab Ảnh tại `http://127.0.0.1:5173/profile?tab=photos` và thử mở bài gốc.
   Kiểm tra thêm ảnh hỏng và đính kèm/đăng ảnh bằng trình duyệt với bài thử.
   Dùng hồ sơ thử nếu kiểm tra lưu hoặc đổi ảnh. Có thể xem
   Bảng tin tại `http://127.0.0.1:5173/feed` và thử hiệu ứng Thích trên bài thử.
   Khi nghiệm thu tiếp,
   dùng `client/tests/fixtures/feed-sample.png` để thử chọn/gỡ ảnh, bài dài và
   bài nhiều ảnh trên trình duyệt. Dùng bài thử mới cho sửa/xóa. Lỗi mạng/race
   đã kiểm tra ở unit/integration, chưa cắt mạng thật ở browser.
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
