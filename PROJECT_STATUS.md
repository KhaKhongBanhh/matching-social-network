# PROJECT STATUS — Matching Social Network

Cập nhật: **2026-11-03**. Đang làm: **sửa/xóa bài của chính chủ**; backend transaction đã kiểm thử, frontend đang kiểm tra giao diện.
Đây là trạng thái workspace local, không phải xác nhận code đã được đẩy lên GitHub.

## 1. Mục tiêu & Tech Stack

Ứng dụng mạng xã hội kết hợp hẹn hò: người dùng xây dựng hồ sơ, chia sẻ bài viết,
kết bạn, nhắn tin và tìm người phù hợp. Tên giao diện tạm là **Gần**.

| Phần | Công nghệ đang dùng |
| --- | --- |
| Frontend | React 19, JavaScript/JSX, Vite 8, React Router 7, CSS thuần, SVG icons |
| State/API frontend | React Context, useSyncExternalStore, fetch, AbortController, FormData; chưa dùng Redux hoặc thư viện UI |
| Backend | Node.js, Express 5, Sequelize 6, PostgreSQL, Socket.IO; JWT, cookie-parser, bcryptjs, Multer, Nodemailer |
| Development | Docker Compose PostgreSQL 16; DB localhost:5433, API :3000, Vite :5173 |
| AI thử nghiệm riêng | Python, pandas/NumPy, scikit-learn, XGBoost; artifacts/report trong ml/, chưa nối backend |
| Kiểm tra frontend | ESLint, Node test runner, Vite production build, script HTTP integration và kiểm tra Chrome |

## 2. Chức năng đã hoàn thành (Done)

Các mục dưới đây đã được kiểm tra trong quá trình phát triển frontend local:

- **Nền frontend:** layout desktop/mobile, sidebar/header/footer, routing theo URL,
  trang 404, title/focus khi chuyển trang, các component Brand/Icon/Button/Avatar.
- **Kết nối API:** proxy `/api` và `/uploads`; trang development kiểm tra health;
  transport xử lý JSON/FormData, query, lỗi HTTP/network, timeout và hủy request.
- **Đăng nhập:** form validation, lỗi mật khẩu, loading, chặn submit trùng,
  thông tin tài khoản thật từ `/account/me`, menu đăng xuất và route guard.
- **Vòng đời phiên:** access token trong bộ nhớ, restore bằng HttpOnly cookie,
  refresh dùng chung cho request hết hạn, kiểm tra lại danh tính, hủy request cũ
  khi logout. Không tự gửi lại POST khi refresh hoặc khi mất mạng.
- **Trang cá nhân:** hiển thị thông tin tài khoản hiện tại từ API; đang ở chế độ chỉ đọc.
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

Backend của nhóm đã có các module account/auth, friend, content, conversation,
search, notification, dating, advertisement và ai_data. Báo cáo của nhóm ở
`docs/backend_todo/PROGRESS.md` và `docs/TEST_REPORT_2026_10_29.md`.
Mốc frontend này kiểm tra lại auth/feed liên quan; chưa xác nhận lại toàn bộ API
của các module khác hoặc triển khai đầy đủ giao diện cho chúng.

## 3. Trạng thái hiện tại

**Task đang thực hiện — post actions:** đã sửa backend update/delete để khóa row bài
trong transaction, đọc lại quyền/trạng thái/media và chặn vượt 10 media, sửa bài đã
xóa hoặc decrement hashtag hai lần. Feed integration thật đã pass cả rollback file,
quyền sở hữu, visibility và thao tác đồng thời; chi tiết ở
`docs/backend_docs/POST_ACTIONS_FIX.md`. Menu/form frontend đã viết, 94 unit tests và
lint/build đã pass; chưa xác nhận xong browser. Chưa báo hoàn thành frontend.
Nhánh hiện tại `codex/frontend-post-actions`, bắt đầu từ `2390d49`; chưa push/merge.

**Vừa hoàn thành:** sửa/xóa bình luận của mình và LIKE/unlike root/reply, xử lý
draft/mutation/lỗi mạng, dialog xác nhận xóa và backend xóa mềm cả thread. Đã pass
82 unit tests, lint/build, integration DB/API thật và browser desktop/mobile.
Luồng/file/giới hạn ở `client/docs/FRONTEND_COMMENT_ACTIONS.md`; backend ở
`docs/backend_docs/COMMENT_THREAD_FIX.md`.

**Mốc tính năng gần nhất:** panel bình luận/trả lời trong `/feed`, phân trang riêng theo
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
```

### Kết quả kiểm tra

| Kiểm tra | Kết quả |
| --- | --- |
| `npm.cmd test` trong client | **82/82 pass:** 7 transport, 23 auth, 22 feed/media/draft, 19 comments/feed races, 11 comment actions |
| `npm.cmd run lint` | Pass |
| `npm.cmd run build` | Pass |
| `npm.cmd run test:feed:integration` | Pass qua Vite proxy và backend/DB thật: text/ảnh/ảnh-only, ba quyền xem, cursor không trùng, LIKE/unlike, đọc lại, 404 |
| `npm.cmd run test:comments:integration` | Pass: hai user, root/reply phân trang, reply-to-reply, Unicode 2.000, tổng gồm replies, quyền xem/gửi và deleted 404 |
| Integration mở rộng 2026-11-03 | Pass: GET detail, edit/delete/LIKE, 403/404, FRIENDS/block/moderation, cascade soft delete, rollback cưỡng bức, 24 toggle đồng thời và 3 create/delete races; đã dọn fixture |
| Browser comment-actions 2026-11-03 | Pass: sửa/LIKE còn qua reload, unlike, chặn edit rỗng, hủy sửa, giữ lại/hủy xóa, xóa reply 6→5 và xóa cả thread 5→3. Mobile 390px không tràn ngang, dialog focus Giữ lại, đã reset viewport |
| Dọn dữ liệu integration | Đã xóa tài khoản/bài/media chỉ của lần chạy và kiểm tra không còn user/post tạm |
| Chrome mốc feed | Form rỗng, đăng bài chữ, thích/bỏ thích, reload giữ bài/trạng thái; mobile 390px không tràn ngang |
| Chrome mốc comments | Chặn rỗng, gửi comment + hai replies, đọc lại từ trang mới còn tổng 3; draft giữ khi thu gọn/mở lại, mobile 390px không tràn ngang; viewport đã reset |
| Sửa bố cục hàng thao tác | Lint/build pass; in-app browser xác nhận hai nút cùng tâm theo trục dọc, rộng bằng nhau trên desktop/mobile 390px; mở/thu gọn đúng và không tràn ngang. Không chạy lại integration/71 unit tests vì thay đổi chỉ ở bố cục JSX/CSS |
| Chọn file qua Chrome automation | Chưa kiểm tra trọn luồng UI vì extension chưa cho truy cập file URL; multipart upload và file ảnh đã kiểm tra thành công bằng HTTP integration |

Một bài chữ demo cùng một comment và hai replies từ mốc comments được giữ trong DB local dưới tài
khoản `frontend.auth@example.test` để xem giao diện. Script integration dùng tài khoản
tạm riêng, không dùng tài khoản demo này và không reset DB. Fixture ảnh nhỏ ở
`client/tests/fixtures/feed-sample.png`.
Comment + hai replies tạo cho browser test comment-actions đã được xóa mềm qua UI;
ba comment/reply có sẵn được giữ nguyên. Một bài ảnh có sẵn không bị thay đổi.

### Git và phạm vi

- Nhánh hiện tại: **`codex/frontend-post-actions`**, kế thừa `2390d49` và comments/bố cục
  `bab30d8`, feed `1908776`, auth
  `913c3a0` và setup `f1a0667`.
- Backend nền của Đức: `DucPM88` tại `fd49bb7`. `main` local vẫn tại `7dfa885`.
- Mốc comments `927f529`, bố cục `bab30d8`; backend comment-actions ở `b694ba4`,
  frontend lưu trong commit riêng. Xem hash mới nhất bằng `git log -1`.
  **Chưa push và chưa merge vào main.** Chưa kiểm tra remote mới trong lượt này.
- Task hiện tại có sửa backend comment/permission helpers theo phạm vi được duyệt,
  tách commit riêng; không sửa migrations. `ml/` và `docs/Speed Dating Data.csv` vẫn là
  công việc AI chưa commit, không đưa vào commit frontend.
- AI đã có code/artifacts/report Phase 1 và Phase 2 trong workspace. Chưa chạy lại
  training/evaluation ở mốc frontend này; chưa tích hợp inference vào backend.

### Phần còn thiếu và giới hạn

- Chưa có UI moderation comment của người khác cho chủ bài/ADMIN, lịch sử sửa hoặc
  khôi phục comment đã xóa. Chia sẻ bài chỉ hiển thị số đếm; chưa sửa/xóa bài,
  lưu bài, upload video, reaction khác LIKE hoặc realtime feed/comments.
- Comment API dùng offset: có thể lệch trang khi người khác thêm/xóa đồng thời;
  đã dedup, reset trang khi chính mình gửi và có nút làm mới. Reply vừa gửi ngoài
  trang đã tải được hiển thị riêng đến khi phân trang tải tới. Số đếm có thể gồm
  bình luận backend lọc khỏi danh sách do quan hệ chặn.
- Backend fix ngăn orphan reply ở thao tác mới, không backfill dữ liệu orphan cũ.
  Mọi comment write trên cùng bài được serialize bằng row lock trong transaction.
- Register hiện là trang chờ; chưa nối xác thực email, quên mật khẩu, OAuth.
- Bạn bè, tin nhắn, hẹn hò, tìm kiếm và thông báo hiện là trang khung.
- Draft mất khi reload/đóng tab; không lưu vào localStorage hoặc server.
- Backend chưa có idempotency key cho tạo bài/bình luận: khi mất response, kiểm
  tra feed/hội thoại trước khi tự gửi lại để tránh trùng. Frontend không tự replay
  thao tác ghi.
- Quyền bài PRIVATE/FRIENDS được backend kiểm soát trên feed/chi tiết/reaction;
  file `/uploads` hiện được serve tĩnh công khai. Không coi URL ảnh là tài nguyên
  đã được bảo vệ riêng tư; cần nhóm backend xử lý trước khi dùng ảnh nhạy cảm.
- Chưa cấu hình production hosting/proxy/cookie/SMTP và chưa làm acceptance test
  toàn hệ thống. `server` chưa có lệnh unit-test mặc định hoàn chỉnh.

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
│   │   ├── components/ui/            Brand, Button, Icon, Avatar
│   │   ├── features/
│   │   │   ├── auth/                 Login, provider/session, guard, logout
│   │   │   ├── feed/                 FeedPage, PostComposer, PostCard
│   │   │   │                         feedStore, draftStore, feedRuntime
│   │   │   │                         postService, postValidation, feed.css
│   │   │   ├── comments/             CommentsSection, CommentItem, service/store/drafts/validation
│   │   │   │                         comments.css
│   │   │   ├── profile/              MyProfilePage chỉ đọc
│   │   │   ├── home/                 Tổng quan, trang khung, 404
│   │   │   └── development/          Health check API
│   │   ├── services/                 apiClient, api, mediaUrl
│   │   └── App.jsx, App.css, index.css, main.jsx
│   ├── scripts/                      authDemo, auth/feed/commentsIntegration
│   ├── tests/                        apiClient/session/feed/comments/commentActions tests, fixtures/
│   ├── docs/                         FRONTEND_AUTH/FEED/COMMENTS/COMMENT_ACTIONS.md
│   └── README.md, .env.example, vite.config.js
├── server/
│   ├── index.js                      Express, static uploads, routes, Socket.IO
│   ├── modules/                      Các module nghiệp vụ backend
│   ├── database/migrations/          10 migration files
│   ├── database/mock_data/           Script mock riêng của backend
│   ├── config/, middlewares/, utils/, sockets/
│   ├── tests/                        Kịch bản backend/stress
│   └── uploads/                      File runtime, không phải source frontend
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

1. **Hoàn thiện task đã duyệt: sửa/xóa bài của chính mình.** Kiểm tra dialog desktop/
   mobile, chọn/gỡ ảnh, xác nhận xóa và dữ liệu thật; cập nhật tài liệu rồi commit frontend
   riêng với backend. Chưa push/merge.
2. Tiếp đó sửa hồ sơ, UI bạn bè, chat và dating theo ưu tiên được duyệt. Thống nhất
   contract/quyền ảnh với backend. Backend comment-actions đã được tách commit để review.
3. Người dùng có thể kiểm tra thủ công chọn/preview/gỡ ảnh tại `/feed` với fixture
   PNG. Muốn tự động upload qua Chrome extension cần quyền file URL của extension.
4. Khi muốn đưa code lên nhóm: review diff nhánh comment-actions so với frontend-comments,
   xác định base PR với nhóm vì chuỗi nhánh đang kế thừa backend Đức; chỉ push/merge
   khi được yêu cầu. Không stage `ml/` hoặc CSV cùng frontend.

Môi trường local: Docker từng bị kẹt vì socket cũ; đã giữ nguyên socket trong
`%LOCALAPPDATA%/Docker/run.codex-backup-20261103`, khởi động lại engine/DB/backend/
Vite và kiểm thử thành công, không reset hoặc xóa volume PostgreSQL.

## Quy tắc duy trì file

Theo yêu cầu người dùng, sau mỗi tính năng hoặc sửa đổi quan trọng, **tự cập nhật
file này trước khi báo hoàn tất**: Done, trạng thái mới nhất, file/folder, kiểm thử,
giới hạn và Next Steps. Chỉ ghi Done khi có bằng chứng; phân biệt code đã tồn tại
với code đã chạy/kiểm thử, local với GitHub. Không ghi secrets/token/mật khẩu vào đây.
