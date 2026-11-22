# Frontend auth — hướng dẫn và kiểm thử

Branch: `codex/frontend-auth`, kế thừa commit setup `f1a0667`.
Không thay đổi backend, main, ml hoặc CSV. Chưa push GitHub.

## Chạy thử

PostgreSQL và backend chạy theo client/README.md. Từ client/:

```powershell
npm.cmd run dev
```

Mở http://localhost:5173/login. Tài khoản phải active, đã xác thực email và có
hồ sơ user. Nếu chưa có tài khoản development, chạy script **tùy chọn**:

```powershell
npm.cmd run demo:auth
```

Script tạo tài khoản riêng, không gửi mail, không seed các dữ liệu khác:

| Trường | Giá trị demo local |
| --- | --- |
| Email | frontend.auth@example.test |
| Password | FrontendDemo123! |
| Username | frontend_auth_demo |
| Tên | Bạn thử nghiệm |

Đây là credentials công khai dành riêng cho development. Script từ chối production,
DB ngoài loopback, port khác 5433 hoặc DB khác matching_social_network. Nếu email,
username trùng với tài khoản khác thì dừng; không reset mật khẩu hoặc ghi đè tài
khoản đã thay đổi. Tài khoản demo có avatar trỏ tới brand.svg của frontend local.

## Luồng đăng nhập

1. AuthProvider gọi restore một lần khi app mount; StrictMode dùng lại cùng promise.
2. Chưa có phiên: backend refresh trả 401 → guest. Mất mạng/5xx → error và nút thử
   lại, không giả định hết phiên. Form đăng nhập đợi kiểm tra hoàn tất.
3. Form kiểm tra email/mật khẩu không rỗng, chống submit trùng, gửi login thật.
4. Backend đặt refresh cookie HttpOnly; access token giữ trong closure của session.
5. Dùng token gọi GET /account/me. Chỉ khi có identity hợp lệ mới chuyển authenticated.
6. Đi đến trang riêng tư đã chọn trước đó hoặc /feed. Return URL chỉ cho phép các
   trang app đã biết; không chấp nhận redirect đến website bên ngoài.
7. Header lấy tên/avatar thật từ /me; /profile cho xem thông tin, chưa có chỉnh sửa.

Sai mật khẩu hoặc tài khoản chưa xác thực/bị khóa: giữ email, hiển thị message
backend. Validation field dùng cấu trúc thực `{field, message}`. Không áp quy tắc
độ mạnh mật khẩu của đăng ký vào form login. Chưa có nút quên mật khẩu giả.

## Reload, refresh và request

- Reload không còn access token trong bộ nhớ → POST /auth/refresh-token bằng
  cookie → GET /account/me → khôi phục user. Không flash dữ liệu riêng tư trước
  khi kiểm tra xong.
- Các request feature dùng api.request(path, {auth:true}). Request public không
  tự refresh khi 401. Request private có 401 dùng một refresh promise chung.
- GET/HEAD thử lại tối đa một lần. 401 tới trễ từ token cũ dùng token mới đã có,
  không rotate thêm. 403/network error không tự refresh hoặc replay thao tác.
- Sau refresh của phiên đang đăng nhập, gọi /me để kiểm tra account vẫn là người
  cũ. Nếu cookie đã đổi sang tài khoản khác ở tab khác, clear identity và yêu cầu
  đăng nhập lại thay vì để tên user cũ đi cùng token user mới.
- POST/PUT/PATCH/DELETE có 401 có thể refresh credentials, nhưng trả RETRY_REQUIRED;
  component phải yêu cầu người dùng thực hiện lại, tránh tạo thao tác ghi hai lần.
- Nếu refresh/retry vẫn 401: clear user/token và redirect login. Nếu refresh mất
  mạng/5xx: khóa nội dung riêng tư, cho retry kiểm tra phiên.
- AbortSignal của một caller không hủy refresh chung của các caller khác.
- Runtime dùng Web Locks khi browser hỗ trợ để serialize cookie writes giữa các
  tab. Nếu không có Web Locks thì vẫn serialize trong cùng tab. Đây không phải
  cơ chế đồng bộ user/logout tức thì giữa mọi tab hoặc thiết bị.

## Logout và request cũ

1. Lập tức xóa identity khỏi UI, tăng generation và hủy request private đang chạy.
2. Đánh dấu signed-out trong sessionStorage (chỉ cờ 1, không phải token/user).
3. Đợi cookie-write của login/refresh đang chạy hoàn tất, rồi gọi logout bằng token
   mới nhất. Nếu access token đã hết hạn, refresh một lần rồi gọi logout.
4. Backend thu hồi refresh token và clear cookie; app về /login.
5. Generation guard bỏ kết quả login/refresh/request cũ, không cho khôi phục user
   sau khi logout. Nút logout gọi nhiều lần dùng cùng promise.

Nếu server không xác nhận (offline/timeout/lỗi), UI vẫn thoát nhưng thông báo rõ
chưa thu hồi được phiên server. Cờ signed-out chặn auto-restore khi reload tab đó;
login lại thành công mới bỏ cờ. Nếu browser chặn sessionStorage, cờ chỉ không còn
tồn tại qua reload; token vẫn không bị lưu vào storage. Đóng/mở tab khác cũng không
được bảo đảm chặn cookie còn sống sau logout thất bại. Backend JWT là stateless,
logout thu hồi refresh token, không lập tức vô hiệu mọi access token đã cấp. Không
quảng bá tính năng này là logout-all-devices.

## State và file chính

```text
checking ── refresh + /me thành công ──→ authenticated
    ├───── 401 ──────────────────────→ guest
    └───── lỗi kết nối/server ────────→ error → retry checking
guest → authenticating → authenticated hoặc guest + lỗi form
authenticated → signing-out → guest
```

| File | Vai trò |
| --- | --- |
| features/auth/session.js | State machine, token closure, refresh single-flight, cookie queue và generation guard |
| services/api.js | Session singleton, cờ signed-out và Web Locks; api dùng chung |
| AuthProvider.jsx, authContext.js, useAuth.js | Kết nối session với React qua useSyncExternalStore |
| RequireAuth.jsx, SessionStatus.jsx | Bảo vệ trang, loading, lỗi kết nối và thử lại |
| LoginPage.jsx, loginValidation.js | Form, validation, trạng thái gửi và lỗi backend |
| UserMenu.jsx, components/ui/Avatar.jsx | Tên/avatar, fallback initials và menu logout |
| features/profile/MyProfilePage.jsx | Hiển thị read-only dữ liệu /me |
| app/AppRoutes.jsx, App.jsx, layouts/AppLayout.jsx | Gắn provider, routes và menu vào ứng dụng |
| auth.css, components/ui/Icon.jsx | Style responsive và icons mới |
| tests/session.test.js | 23 tests auth, concurrency, redirect và validation |
| scripts/authDemo.cjs, scripts/authIntegration.cjs | Fixture opt-in và kiểm thử backend local thật |

## Kiểm thử

```powershell
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run demo:auth
npm.cmd run test:auth:integration
```

30 unit tests = 7 transport + 23 auth. Bao phủ login sai/403, /me fail, restore
single-flight, network retry, nhiều 401, 401 tới trễ, retry có giới hạn, mutation
không replay, abort riêng caller, logout với token hết hạn, logout trong lúc login/
refresh/request cũ còn chạy, marker logout offline, cookie đổi account và redirect an toàn.

Integration chạy actual backend localhost:3000, giữ cookie jar chỉ trong process:
guest bị 401, sai mật khẩu bị từ chối, login lấy đúng tên/avatar, mô phỏng reload,
ba JWT hết hạn thật share một refresh, logout clear cookie và token bị thu hồi.
Chỉ tác động tài khoản demo; không log token, hash hoặc secrets backend. JWT hết
hạn được tạo từ cấu hình backend trong process test, không thay đổi backend/.env.
Muốn chạy qua Vite proxy:

```powershell
$env:AUTH_TEST_API = 'http://localhost:5173/api'
npm.cmd run test:auth:integration
```

Kiểm tra browser: form trống, sai mật khẩu, hiện/ẩn mật khẩu, returnTo, tên/avatar,
reload, logout và Back, desktop/mobile. Không cần email thật hoặc mật khẩu cá nhân.

Client route guard chỉ điều khiển UI. Backend vẫn phải xác thực/phân quyền từng
API; frontend không thay thế kiểm soát bảo mật server. Login không chứng minh
các chức năng feed, messaging, dating hoặc admin đã hoàn thành.
