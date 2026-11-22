# Frontend — Matching Social Network

Mốc nền: `codex/frontend-setup`, tạo từ `DucPM88` tại commit `fd49bb7`, đã commit
tại `f1a0667`. Auth ở `913c3a0`, feed ở `1908776`, comments ở `927f529`;
mốc hiện tại: **`codex/frontend-message-inbox`**, kế thừa search `9be14db`, notifications `a767dba`, post-detail `0a52542`, profile-posts `27bc32c` và user-profile `f15392a`.
Giữ React + Vite + JavaScript, bổ sung React Router và CSS thuần. **Gần** là tên
giao diện tạm, có thể đổi ở Brand, nội dung trang và metadata.

## Phạm vi

- Bài viết phân trang trên hồ sơ mình/thành viên; `/posts/:postId` mở bằng thời gian
  đăng, hỗ trợ login-return, bình luận và các thao tác bài hiện có.

- Trang tổng quan, sidebar/header/footer, responsive desktop/mobile.
- Điều hướng bằng URL, trang 404, title theo trang, skip link và focus nội dung.
- Hẹn hò là trang khung. Tin nhắn có hộp thư và trang đọc hội thoại.
- `/search?q=...&type=users|posts`: submit, tab, phân trang, kết quả người dùng cơ
  bản và card bài viết; query giữ khi quay lại từ bài.
- `/notifications`: Tất cả/Chưa đọc, tải thêm, đánh dấu một/tất cả, badge chuông,
  điều hướng tới bài/hồ sơ/lời mời; dùng chung store theo tài khoản, chưa realtime.
- `/friends`: bạn bè/nhận/gửi/tìm người, lọc/sắp xếp/phân trang, gửi/accept/reject/
  cancel/unfriend confirm; GET preflight, giữ cờ khi ghi chưa rõ, tách theo tài khoản.
- `/users/:userId`: hồ sơ chỉ đọc theo quyền, mở từ Bạn bè/tìm người/bài viết/bình
  luận, dùng chung nút quan hệ. Xem chính mình chuyển về `/profile`.
- `/feed`: bảng tin thật, phân trang cursor, đăng chữ/ảnh với ba quyền xem,
  preview/gỡ ảnh, validation và LIKE/bỏ LIKE từ API; loading/rỗng/lỗi/thử lại.
- Bình luận dưới bài: mở/thu gọn, tải thêm, gửi và trả lời hai cấp, validation
  1–2.000 ký tự, giữ draft theo user/bài và đồng bộ tổng từ server.
- Bình luận của chính mình có sửa tại chỗ và dialog xóa; root/reply có LIKE/unlike,
  số đếm từ server và GET kiểm tra khi kết quả không rõ. Xóa gốc xóa mềm cả thread.
- Bài của chính mình có menu sửa nội dung/quyền/media và xác nhận xóa; giữ draft khi
  lỗi, yêu cầu GET khi kết quả chưa rõ, đồng bộ card sau server xác nhận.
- `/login`: form đăng nhập thật, kiểm tra lỗi, hiện/ẩn mật khẩu, loading và chống
  submit trùng; `/register` vẫn là trang thông báo đang chuẩn bị.
- AuthProvider/session store: giữ token trong bộ nhớ, khôi phục phiên qua cookie,
  một refresh cho các request cùng hết hạn, đăng xuất và bảo vệ trang riêng tư.
- `/profile` xem/sửa sáu thông tin cơ bản, validation/Lưu/Hủy, giữ draft khi lỗi,
  gửi field thay đổi và đồng bộ tên ngay với session; email/username chỉ đọc.
- Đổi/gỡ avatar và ảnh bìa: preview, Lưu/Hủy/confirm, JPEG/PNG/WebP 5 MiB, server
  normalize WebP và trả URL; đồng bộ header/composer/own post-comment. Ảnh public.
- Hồ sơ mở rộng: học vấn/công việc/tình trạng quan hệ/số điện thoại tùy chọn và sở
  thích dạng thẻ tối đa 10×40; Lưu/Hủy, clear field, draft/error/reconcile và session sync.
- API transport dùng fetch: cookie, token getter, query, JSON/FormData, timeout,
  hủy request và lỗi HTTP/network/validation. Session layer xử lý refresh và retry
  tối đa một lần cho GET/HEAD protected; không tự replay thao tác ghi.
- `/dev/connection` gọi health endpoint thật, có idle/loading/success/error;
  chỉ đăng ký route/link trong development mode, không ghi dữ liệu.
- Proxy `/api`, `/uploads`, env mẫu, 155 unit tests và script auth/feed/comments/profile/media/details/friends tích hợp.

Không dùng mock feed hoặc giả lập đăng nhập thành công. Mốc comment-actions có
bản sửa backend transaction/quyền và GET detail ở commit riêng `b694ba4`;
migrations và phần AI giữ nguyên.
Mốc post-actions có backend fix khóa update/delete riêng ở `4004f37`.
Mốc profile có validation clear/date/URL ở `abaf087`. Phát hiện refresh token từ mốc
này đã được sửa bằng token v2, hash toàn token và transaction; auth integration hiện
pass toàn bộ. **Refresh cookie cũ cần đăng nhập lại một lần**; không đổi dữ liệu hồ sơ.
Chi tiết [AUTH_REFRESH_TOKEN_FIX.md](../docs/backend_docs/AUTH_REFRESH_TOKEN_FIX.md).
Media backend ở `722efeb`, thêm sharp và API upload/gỡ có row lock/cleanup;
không có dependency frontend mới hoặc schema migration.
Details validation ở `b7c3fd8`: type/trim/null/Unicode limits và interests normalize/
dedup, response có user_id. Không migration/dependency mới.
Friends backend `3738335` dùng transaction/khóa user ổn định cho chuyển trạng thái,
status reconciliation và block races; không migration/dependency mới.
API xem hồ sơ ở `5dd8274`: đọc quyền và quan hệ cùng transaction, không trả
email/phone; 404 chung cho hồ sơ bị chặn, inactive hoặc không tồn tại.

## Chạy local

Dùng Node.js 22.14+ (đã kiểm tra với 22.14.0), npm và Docker Desktop.
Các nhóm lệnh bên dưới bắt đầu từ thư mục gốc `matching-social-network`.

### PostgreSQL

Mở Docker Desktop, đợi engine sẵn sàng rồi chạy:

```powershell
docker compose up -d postgres
docker compose ps
```

Compose map cổng máy **5433 → cổng container 5432**, lưu dữ liệu trong volume
`matching-social-network_postgres_data`. Không xóa volume để chạy lại setup.

### Backend — terminal riêng

```powershell
cd server
npm.cmd ci
npm.cmd run db:migrate
node index.js
```

Migration đọc `server/config/database.json`; runtime đọc `server/.env`. Bảo đảm
hai bên cùng DB/host/port. Kiểm tra `DB_HOST`, `DB_PORT`, `DB_NAME`,
`ACCOUNT_DB_USER`, `ACCOUNT_DB_PASS` khi lỗi kết nối. Không đưa secrets backend
vào VITE_* vì các biến này công khai trong frontend.

Migration chỉ áp dụng phần chưa chạy. Không cần undo/reset hay seed mock data
để mở frontend và kiểm tra health. Backend mặc định ở `http://localhost:3000`.
`GET /api/health` trả OK xác nhận server đã khởi động sau khi authenticate DB;
không chứng minh mọi API nghiệp vụ/email đã chạy đúng.

### Frontend — terminal riêng

```powershell
cd client
npm.cmd ci
npm.cmd run dev
```

Mở **http://localhost:5173**. Dùng `localhost` thống nhất khi làm auth sau này.
Vite dùng strictPort: cổng bận thì báo lỗi thay vì tự đổi cổng làm lệch CORS.
Mặc định chạy được mà không cần tạo env. Muốn đổi cấu hình, tạo `.env.local`
trong `client/` theo `.env.example`:

```dotenv
VITE_API_BASE_URL=/api
API_PROXY_TARGET=http://localhost:3000
```

Restart Vite sau khi đổi env. API_PROXY_TARGET chỉ dùng ở dev server.
Proxy giữ nguyên `/api` và `/uploads`, không tự thêm `/v1`, chưa proxy socket.

### Kiểm tra kết nối

Mở `http://localhost:5173/dev/connection`, bấm **Kiểm tra kết nối**:

```text
ConnectionPage
  → checkHealth({ signal })
  → api.request('/health')
  → localhost:5173/api/health
  → Vite proxy → localhost:3000/api/health
  → { status: 'OK', timestamp: '...' }
  → React hiển thị kết quả
```

Trang tổng quan vẫn mở khi backend tắt. Các trang riêng tư/login sẽ hiển thị lỗi
kiểm tra phiên và nút thử lại; lỗi mạng không bị coi là bằng chứng đã hết phiên.
Trang dev chỉ gọi health, không ghi DB.

## Cấu trúc và luồng giao diện

```text
src/
├── main.jsx                      Mount React + StrictMode
├── App.jsx                       BrowserRouter và CSS giao diện
├── app/
│   ├── AppRoutes.jsx             URL → layout → page
│   ├── navigation.js             Menu và nội dung trang khung
│   └── RouteFocus.jsx            Title, focus, scroll khi điều hướng
├── layouts/
│   ├── AppLayout.jsx             Sidebar/header/Outlet/footer
│   └── AuthLayout.jsx            Bố cục tính năng tài khoản
├── components/ui/                Brand, Icon, Button, Avatar, UserProfileLink
├── features/
│   ├── home/                     Tổng quan, trang khung, 404
│   ├── auth/                     Form login, session store, provider, route guard
│   ├── feed/                     FeedPage, composer/card, service/store/draft/validation
│   ├── comments/                 Panel, form, replies, service/store/drafts/validation
│   ├── profile/                  Hồ sơ mình/thành viên, avatar/cover, service/store/draft/validation
│   ├── friends/                  Bốn tab, store/memory và thao tác quan hệ dùng chung
│   └── development/              Trang và service health check
├── services/
│   ├── apiClient.js              Transport độc lập, có unit tests
│   ├── api.js                    Auth session singleton + client dùng chung
│   ├── mediaUrl.js               Resolve URL media dùng chung với avatar
│   ├── userProfilePath.js        Kiểm tra ID và tạo đường dẫn hồ sơ an toàn
│   └── currentAuthor.js          Tên/avatar của chính mình từ session hiện tại
├── index.css                     Reset, font, màu chung
└── App.css                       Layout và style responsive
```

Bấm Bảng tin → NavLink đổi URL thành `/feed` → AppRoutes chọn page → AppLayout
giữ sidebar/header → Outlet thay nội dung. Không reload toàn website; back/forward
và reload URL trực tiếp hoạt động trong dev server. Tổng quan, đăng ký và 404 là
public; các trang nghiệp vụ đi qua RequireAuth. Trừ feed/profile/friends có dữ liệu thật, các
trang nghiệp vụ vẫn là khung chờ phát triển.

## Gọi API cho feature tiếp theo

Mỗi feature có service riêng; tránh rải fetch trong component. Ví dụ protected request:

```javascript
import { api } from '../../services/api.js'

const response = await api.request('/v1/posts/feed', { auth: true, signal })
// Giữ nguyên envelope { success, message, data, meta? } cho phân trang.
```

`api` đã gắn authSession singleton. Component dùng `useAuth()` để login/logout và
đọc user; không gọi thẳng login/refresh API qua client public, vì như vậy sẽ bỏ qua
việc đồng bộ session. Cookie refresh gửi bằng credentials: include, backend quản
lý HttpOnly. Token/user không lưu vào localStorage/sessionStorage. Chỉ có một cờ
signed-out không chứa bí mật trong sessionStorage để chặn khôi phục sau logout
offline. Chi tiết concurrency và giới hạn ở [FRONTEND_AUTH.md](docs/FRONTEND_AUTH.md).

ApiError có `status`, `message`, `errors`, `code`; UI dùng errors cho lỗi field.
Giữ nguyên meta cho phân trang. FormData không tự gán Content-Type để browser
tạo multipart boundary. Timeout mặc định 15 giây, hủy được qua AbortSignal.

## Kiểm tra trước khi review

Từ `client/`:

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

197 tests dùng Node test runner: 4 inbox, 7 search, 8 notifications, 3 profile-posts, 3 post-detail, 7 transport, 23 auth, 22 feed/draft/media,
19 comments/feed races, 11 comment actions, 13 post actions, 15 profile/session sync,
12 profile media, 15 profile details, 18 friends, 17 user profile. Server có 5 tests ảnh qua
`npm.cmd run test:profile-media:unit`, 4 validator qua `npm.cmd run test:profile-details:unit`.
Kiểm thử thật: chạy `npm.cmd run demo:auth`, rồi `npm.cmd run test:auth:integration`
với backend đang bật. Hướng dẫn tài khoản demo local, các thao tác và kết quả trong
[FRONTEND_AUTH.md](docs/FRONTEND_AUTH.md).

Với backend/DB/Vite đang bật, chạy `npm.cmd run test:feed:integration` để kiểm tra
chữ/ảnh, privacy non-friend, cursor và LIKE bằng hai tài khoản tạm; script tự dọn
đúng dữ liệu của lần chạy. Luồng feed, giới hạn và kết quả browser trong
[FRONTEND_FEED.md](docs/FRONTEND_FEED.md). Trạng thái chung và Next Steps trong
[PROJECT_STATUS.md](../PROJECT_STATUS.md).

Chạy `npm.cmd run test:comments:integration` để kiểm tra comment/reply, pagination,
quyền xem và số đếm với DB/API local thật. Script tự dọn fixture riêng. Hướng dẫn
luồng, file thay đổi, giới hạn và kết quả trong [FRONTEND_COMMENTS.md](docs/FRONTEND_COMMENTS.md).
Menu sửa/xóa, LIKE, mutation coordination và kết quả mốc mới ở
[FRONTEND_COMMENT_ACTIONS.md](docs/FRONTEND_COMMENT_ACTIONS.md).
Sửa/xóa bài và các ca rollback/race mở rộng của feed integration ở
[FRONTEND_POST_ACTIONS.md](docs/FRONTEND_POST_ACTIONS.md).
Chạy `npm.cmd run test:profile:integration` để kiểm tra cập nhật, clear field,
identity và session sync với user tạm riêng. Luồng và giới hạn ở
[FRONTEND_PROFILE_EDIT.md](docs/FRONTEND_PROFILE_EDIT.md).
Auth integration đã pass lại ca replay cookie sau logout (401). Chạy
`npm.cmd run test:refresh:integration` cho replay/races/settings/rollback bằng hai
user tạm riêng; server có `npm.cmd run test:auth:unit` với 6 tests mới.
Chạy `npm.cmd run test:profile-media:integration` để kiểm tra avatar/cover/file cleanup/
rollback/races/session sync. Hướng dẫn ở [FRONTEND_PROFILE_MEDIA.md](docs/FRONTEND_PROFILE_MEDIA.md).
Chạy `npm.cmd run test:profile-details:integration` cho thông tin thêm/sở thích,
validation/partial/ownership/phone privacy và session sync/restore bằng user tạm riêng.
Luồng và kết quả ở [FRONTEND_PROFILE_DETAILS.md](docs/FRONTEND_PROFILE_DETAILS.md).
Chạy `npm.cmd run test:friends:integration` để kiểm tra lifecycle/quyền/races/
rollback, FRIENDS-only posts và frontend service/store bằng ba user tạm riêng.
Hướng dẫn ở [FRONTEND_FRIENDS.md](docs/FRONTEND_FRIENDS.md). Auth integration đọc
tên/avatar demo hiện tại trong DB để không đòi reset hồ sơ đã chỉnh sửa.
Chạy `npm.cmd run test:user-profile:integration` để kiểm tra privacy/block và
tải lại quyền sau thao tác quan hệ với API/DB thật. Xem luồng, file và kết quả
browser ở [FRONTEND_USER_PROFILE.md](docs/FRONTEND_USER_PROFILE.md).

Build ra `client/dist`. Proxy Vite chỉ dành cho development. Khi deploy cần cấu
hình web server chuyển `/api`, `/uploads` đến backend và fallback route giao diện
như `/feed` về index.html; không fallback HTML cho API. Chưa cấu hình hosting.

Chạy `npm.cmd run test:notifications:integration` để kiểm tra quyền recipient,
count/phân trang và mark-one/all với fixture local tự dọn. Hướng dẫn và giới hạn
browser: [FRONTEND_NOTIFICATIONS.md](docs/FRONTEND_NOTIFICATIONS.md).

Chạy `npm.cmd run test:search:integration` kiểm tra search visibility/pagination
và frontend service/store thật; hướng dẫn: [FRONTEND_SEARCH.md](docs/FRONTEND_SEARCH.md).

Chạy `npm.cmd run test:inbox:integration` với API, Vite và DB dev local để
kiểm tra quyền hội thoại, phân trang và số chưa đọc. Vào `/messages` để chọn hội
thoại, mở lịch sử và tải tin cũ. Khi quay lại hộp thư, danh sách lấy lại số chưa
đọc từ máy chủ. Kiểm tra trực quan desktop/mobile còn chờ quyền browser.

## Git workflow

Branch message-inbox kế thừa search và chuỗi frontend/backend Đức. Review task mới:

```powershell
git diff 9be14db -- client server PROJECT_STATUS.md
git status --short
```

Task này có backend fix privacy và phân trang search, cùng frontend/kiểm thử/tài liệu: stage đúng các file trong diff, kiểm tra trước khi commit/push.
Ví dụ lệnh kiểm tra và push khi đã được nhóm thống nhất:

```powershell
git diff --cached --stat
git push -u origin codex/frontend-message-inbox
```

Không `git add .` vì `ml/` và CSV là công việc AI chưa commit. Các lệnh commit/push
trên là hướng dẫn, không tự push. Nếu Đức chưa merge backend vào main, PR vào main
sẽ mang theo các commit backend. PR message-inbox dựa trên frontend-search chứa task mới;
thống nhất base với nhóm trước khi merge.

Luồng login → `/account/me` → feed → đăng bài/LIKE/comment/reply → reload → logout đã triển khai.
Ưu tiên trước production: nhóm backend review bản sửa, strict replay policy và rollout
đăng nhập lại cho cookie cũ; access JWT hiện có vẫn sống đến expiry. Task frontend
kế tiếp: nghiệm thu browser cho timeline và post-detail khi Work settings bật lại
local browser use. Xem [luồng và checklist](docs/FRONTEND_PROFILE_POSTS_AND_DETAIL.md).
Chưa làm đăng ký/quên mật khẩu/OAuth,
admin UI hoặc chia sẻ/lưu bài trên giao diện.
