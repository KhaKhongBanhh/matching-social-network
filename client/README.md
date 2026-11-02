# Frontend — Matching Social Network

Mốc nền: `codex/frontend-setup`, tạo từ `DucPM88` tại commit `fd49bb7`, đã commit
tại `f1a0667`. Mốc hiện tại: **`codex/frontend-auth`** từ commit setup này.
Giữ React + Vite + JavaScript, bổ sung React Router và CSS thuần. **Gần** là tên
giao diện tạm, có thể đổi ở Brand, nội dung trang và metadata.

## Phạm vi

- Trang tổng quan, sidebar/header/footer, responsive desktop/mobile.
- Điều hướng bằng URL, trang 404, title theo trang, skip link và focus nội dung.
- Trang khung: bảng tin, bạn bè, tin nhắn, hẹn hò, cá nhân, tìm kiếm, thông báo.
- `/login`: form đăng nhập thật, kiểm tra lỗi, hiện/ẩn mật khẩu, loading và chống
  submit trùng; `/register` vẫn là trang thông báo đang chuẩn bị.
- AuthProvider/session store: giữ token trong bộ nhớ, khôi phục phiên qua cookie,
  một refresh cho các request cùng hết hạn, đăng xuất và bảo vệ trang riêng tư.
- `/profile` hiển thị thông tin thật từ `/account/me`, chưa có chỉnh sửa hồ sơ.
- API transport dùng fetch: cookie, token getter, query, JSON/FormData, timeout,
  hủy request và lỗi HTTP/network/validation. Session layer xử lý refresh và retry
  tối đa một lần cho GET/HEAD protected; không tự replay thao tác ghi.
- `/dev/connection` gọi health endpoint thật, có idle/loading/success/error;
  chỉ đăng ký route/link trong development mode, không ghi dữ liệu.
- Proxy `/api`, `/uploads`, env mẫu, 30 unit tests và script kiểm thử auth tích hợp.

Không dùng mock feed, user giả hoặc giả lập đăng nhập thành công. Backend,
migrations và phần AI không bị chỉnh sửa bởi thay đổi frontend này.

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
├── components/ui/                Brand, Icon, Button, Avatar dùng chung
├── features/
│   ├── home/                     Tổng quan, trang khung, 404
│   ├── auth/                     Form login, session store, provider, route guard
│   ├── profile/                  Thông tin cá nhân chỉ đọc từ /account/me
│   └── development/              Trang và service health check
├── services/
│   ├── apiClient.js              Transport độc lập, có unit tests
│   └── api.js                    Auth session singleton + client dùng chung
├── index.css                     Reset, font, màu chung
└── App.css                       Layout và style responsive
```

Bấm Bảng tin → NavLink đổi URL thành `/feed` → AppRoutes chọn page → AppLayout
giữ sidebar/header → Outlet thay nội dung. Không reload toàn website; back/forward
và reload URL trực tiếp hoạt động trong dev server. Tổng quan, đăng ký và 404 là
public; các trang nghiệp vụ đi qua RequireAuth. Trừ profile có dữ liệu thật, các
trang nghiệp vụ vẫn là khung chờ phát triển.

## Gọi API cho feature tiếp theo

Mỗi feature có service riêng; tránh rải fetch trong component. Ví dụ public request:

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

30 tests dùng Node test runner: 7 transport và 23 auth/concurrency/validation.
Kiểm thử thật: chạy `npm.cmd run demo:auth`, rồi `npm.cmd run test:auth:integration`
với backend đang bật. Hướng dẫn tài khoản demo local, các thao tác và kết quả trong
[FRONTEND_AUTH.md](docs/FRONTEND_AUTH.md).

Build ra `client/dist`. Proxy Vite chỉ dành cho development. Khi deploy cần cấu
hình web server chuyển `/api`, `/uploads` đến backend và fallback route giao diện
như `/feed` về index.html; không fallback HTML cho API. Chưa cấu hình hosting.

## Git workflow

Branch auth kế thừa setup và backend Đức, không đổi main. Review riêng mốc auth:

```powershell
git diff codex/frontend-setup -- client
git status --short
```

Khi cần commit/push thủ công, chỉ stage frontend:

```powershell
git add client
git diff --cached --stat
git commit -m "feat(frontend): add login session recovery and logout"
git push -u origin codex/frontend-auth
```

Không `git add .` vì `ml/` và CSV là công việc AI chưa commit. Các lệnh commit/push
trên là hướng dẫn, không tự push. Nếu Đức chưa merge backend vào main, PR vào main
sẽ mang theo các commit backend. PR auth dựa trên frontend-setup chỉ chứa phần auth;
thống nhất base với nhóm trước khi merge.

Luồng login → `/account/me` → reload/refresh → logout đã triển khai. Mốc sau là
nối feed hoặc đăng ký/xác thực email tùy ưu tiên nhóm; gửi email cần cấu hình mail
backend sẵn sàng. Chưa làm đăng ký, quên mật khẩu, OAuth, admin UI hoặc feed thật.
