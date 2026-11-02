# Frontend — Matching Social Network

Mốc đầu tiên: `codex/frontend-setup`, tạo từ `DucPM88` tại commit `fd49bb7`.
Giữ React + Vite + JavaScript, bổ sung React Router và CSS thuần. **Gần** là tên
giao diện tạm, có thể đổi ở Brand, nội dung trang và metadata.

## Phạm vi

- Trang tổng quan, sidebar/header/footer, responsive desktop/mobile.
- Điều hướng bằng URL, trang 404, title theo trang, skip link và focus nội dung.
- Trang khung: bảng tin, bạn bè, tin nhắn, hẹn hò, cá nhân, tìm kiếm, thông báo.
- Layout riêng cho `/login`, `/register`: **chưa có form, phiên đăng nhập hoặc
  protected routes**; trang thông báo rõ tính năng đang chuẩn bị.
- API client dùng fetch: cookie, token getter, query, JSON/FormData, timeout,
  hủy request và lỗi HTTP/network/validation. Không tự retry/refresh.
- `/dev/connection` gọi health endpoint thật, có idle/loading/success/error;
  chỉ đăng ký route/link trong development mode, không ghi dữ liệu.
- Proxy `/api`, `/uploads`, env mẫu và 7 unit tests lớp gọi API.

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

Frontend vẫn mở khi backend tắt, nút kiểm tra sẽ báo lỗi. Trang dev không gọi
protected API, không kiểm tra phiên đăng nhập và không ghi DB.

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
├── components/ui/                Brand, Icon, Button dùng chung
├── features/
│   ├── home/                     Tổng quan, trang khung, 404
│   ├── auth/                     Trang tài khoản đang chuẩn bị
│   └── development/              Trang và service health check
├── services/
│   ├── apiClient.js              Transport độc lập, có unit tests
│   └── api.js                    Client dùng chung và base URL từ env
├── index.css                     Reset, font, màu chung
└── App.css                       Layout và style responsive
```

Bấm Bảng tin → NavLink đổi URL thành `/feed` → AppRoutes chọn page → AppLayout
giữ sidebar/header → Outlet thay nội dung. Không reload toàn website; back/forward
và reload URL trực tiếp hoạt động trong dev server. Hiện các trang là khung public,
không có dữ liệu riêng tư.

## Gọi API cho feature tiếp theo

Mỗi feature có service riêng; tránh rải fetch trong component. Ví dụ public request:

```javascript
import { api } from '../../services/api.js'

const response = await api.request('/v1/auth/login', {
  method: 'POST',
  body: { email, password },
  signal,
})
// Giữ nguyên envelope { success, message, data, meta? }.
// Backend trả token tại response.data.access_token.
```

Feature auth cần thiết lập session store/context rồi tạo client bằng
`createApiClient({ getAccessToken: () => session.accessToken })`. Token getter
được đọc lại mỗi request. Protected request dùng
`request('/v1/account/me', { auth: true })`. Client mặc định trong api.js chưa
gắn session, nên protected request với nó sẽ báo AUTH_REQUIRED trước khi gửi.

Cookie refresh gửi bằng `credentials: 'include'`; cookie HttpOnly do backend quản
lý, không đọc bằng JavaScript. Phục hồi phiên khi reload, auto-refresh, logout và
protected routes thuộc mốc auth tiếp theo. Chưa lưu token vào storage hoặc tự
chuyển trang khi 401; auth sẽ quyết định hành vi đó.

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

7 tests dùng Node test runner, không cài test framework. Bao phủ query/meta,
cookie/token, JSON/errors, upload, timeout/cancellation, network/HTML và endpoint
bất hợp lệ. Kiểm tra giao diện desktop/mobile, click điều hướng và health thật
bằng trình duyệt.

Build ra `client/dist`. Proxy Vite chỉ dành cho development. Khi deploy cần cấu
hình web server chuyển `/api`, `/uploads` đến backend và fallback route giao diện
như `/feed` về index.html; không fallback HTML cho API. Chưa cấu hình hosting.

## Git workflow

Branch setup dựa trên Đức, không đổi main. Review riêng phần frontend:

```powershell
git diff DucPM88 -- client
git status --short
```

Khi quyết định commit/push, chỉ stage frontend:

```powershell
git add client
git diff --cached --stat
git commit -m "feat(frontend): scaffold layout routing and API client"
git push -u origin codex/frontend-setup
```

Không `git add .` vì `ml/` và CSV là công việc AI chưa commit. Các lệnh commit/push
trên là hướng dẫn, chưa được chạy. Nếu Đức chưa merge backend vào main, PR vào main
sẽ mang theo các commit backend. Thống nhất base với nhóm hoặc đợi backend merge
trước. Sau khi setup tích hợp mới tạo nhánh auth từ nhánh chung đã cập nhật.

Mốc tiếp theo: login → lấy `/account/me` → hiển thị user → refresh phiên → logout,
sau đó nối feed. Đăng ký/xác thực email cần cấu hình mail của backend sẵn sàng.
