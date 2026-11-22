# Báo cáo kiểm thử Matching Social Network

**Ngày kiểm thử:** 2026-10-16  
**Phạm vi:** backend, API, system smoke test và frontend build/lint  
**Nguyên tắc:** chỉ kiểm thử và ghi nhận; không sửa bất kỳ dòng mã nguồn nào trong dự án.

## 1. Tóm tắt kết quả

| Nhóm kiểm thử | Kết quả | Ghi chú |
|---|---|---|
| Unit test backend | **Không đạt / chưa có** | `server/package.json` chỉ có script placeholder `echo "Error: no test specified" && exit 1`; chưa có test suite ứng dụng. |
| Unit test frontend | **Chưa có** | `client/package.json` không có script test và không có test ứng dụng được phát hiện. |
| Backend syntax check | **Đạt** | `node --check` đạt trên 105 file JavaScript backend. |
| Database migration | **Đạt** | Chạy lại thành công; kết quả: schema đã up to date. Lần chạy đầu bị `ECONNREFUSED` vì PostgreSQL chưa sẵn sàng. |
| Mock data seed | **Đạt** | Nạp thành công 15 nhóm dữ liệu, gồm 22 accounts, 20 users, 25 posts, 30 messages và các nhóm liên quan. |
| Backend startup | **Đạt có điều kiện** | Backend kết nối DB và khởi động tại `http://localhost:3000`, tải 55 models. |
| API smoke test | **Một phần đạt** | Health, 404, validation và auth guard hoạt động; login bằng tài khoản mock được tài liệu hóa không thành công. |
| Frontend lint | **Đạt** | `npm run lint` thành công. |
| Frontend production build | **Đạt** | `npm run build` thành công, tạo bundle trong `client/dist`. |
| Frontend system/UI | **Chưa đạt mục tiêu sản phẩm** | Preview trả HTML thành công nhưng giao diện vẫn là màn hình mặc định Vite/React, chưa có luồng social-network thực tế. |

## 2. Môi trường và cách chạy

- Node.js: `v24.20.0`
- Backend: Express 5, Sequelize, PostgreSQL, Socket.IO.
- Frontend: React 19, Vite.
- PostgreSQL kiểm thử: `127.0.0.1:5433`, database `matching_social_network`.
- Worktree đã có thay đổi từ trước khi kiểm thử (bao gồm `server/index.js` và nhiều thư mục backend chưa tracked). Các thay đổi đó được giữ nguyên, không hoàn tác.
- Không ghi thông tin bí mật từ `.env` vào báo cáo.

## 3. Chi tiết kiểm thử backend

### 3.1. Unit test

Lệnh:

```text
cd server
npm test
```

Kết quả:

```text
Error: no test specified
exit code 1
```

Đây là thiếu sót về hạ tầng kiểm thử, chưa phải bằng chứng rằng từng service/controller đều sai. Cần bổ sung test isolation cho validator, token helper, auth service, account service, middleware và error handling.

### 3.2. Syntax/module smoke test

- Kiểm tra cú pháp toàn bộ 105 file `.js` backend bằng `node --check`: **đạt**.
- Load độc lập các route auth/account: **đạt**, lần lượt phát hiện 11 và 7 route handler.
- Backend startup: **đạt** sau khi PostgreSQL sẵn sàng.
- Kết nối database: **đạt**.
- Migration: **đạt**, không còn migration pending.
- Seed mock data: **đạt**.

### 3.3. API test đã thực hiện

Base URL: `http://127.0.0.1:3000`

| Case | Kết quả thực tế | Đánh giá |
|---|---|---|
| `GET /api/health` | HTTP 200, JSON có `status: "OK"` và timestamp | Đạt |
| `GET /api/v1/does-not-exist` | HTTP 404, JSON báo route không tồn tại | Đạt về status/format |
| `POST /api/v1/auth/register` với body `{}` | HTTP 400, trả danh sách lỗi field | Đạt |
| `POST /api/v1/auth/login` với body `{}` | HTTP 400, trả lỗi email/password | Đạt |
| `GET /api/v1/account/me` không có Bearer token | HTTP 401, `Access token is required` | Đạt |
| `POST /api/v1/auth/refresh-token` không có cookie | HTTP 401, `Refresh token is required` | Đạt |
| `POST /api/v1/auth/verify-otp` dữ liệu không hợp lệ | HTTP 400 theo validation/body parser | Đạt một phần; cần chạy lại với client gửi JSON chuẩn để kiểm tra đủ các nhánh nghiệp vụ |
| Login account mock `nguyenvannam@gmail.com` với `password123` | HTTP 401, `Email hoặc mật khẩu không đúng` | **Lỗi cần điều tra**; trái với ghi chú trong mock SQL/guide rằng toàn bộ account dùng mật khẩu này |
| `GET /` frontend preview | HTTP 200, trả HTML build | Đạt ở mức server static |

### 3.4. System test

Luồng có thể xác nhận end-to-end:

1. PostgreSQL sẵn sàng.
2. Migration xác nhận schema up to date.
3. Mock data seed chạy thành công.
4. Backend kết nối DB, load 55 model và listen port 3000.
5. Health endpoint phản hồi.
6. Frontend production build và preview phản hồi HTML.

Luồng end-to-end người dùng **chưa thể xác nhận đạt** vì login bằng account mock không thành công; do đó chưa thể lấy access token để kiểm tra `/account/me`, refresh-token hợp lệ, logout và các luồng account protected tiếp theo.

## 4. Lỗi và điểm cần sửa

### Mức cao

1. **Tài khoản mock không đăng nhập được bằng credential được tài liệu hóa.**
   - Vị trí liên quan: `server/database/mock_data/01_account_mock.sql`, `server/database/mock_data/MOCK_DATA_GUIDE.md`, logic compare tại `server/modules/account/services/auth.service.js` quanh bước `bcrypt.compare`.
   - Hiện tượng: seed thành công nhưng login với `password123` trả HTTP 401.
   - Tác động: chặn kiểm thử các API protected và làm giảm giá trị của mock dataset.
   - Hướng xử lý đề xuất: xác minh hash bcrypt thực tế trong database sau seed, kiểm tra encoding/giá trị cột, rồi đồng bộ lại hash hoặc tài liệu; không nên chỉ đổi test case để che lỗi.

2. **Socket.IO chưa xác minh JWT.**
   - Vị trí: `server/sockets/index.js` phần middleware connection, hiện có TODO xác minh `socket.handshake.auth.token`.
   - Hiện trạng: chỉ kiểm tra token có tồn tại; token giả/không hợp lệ vẫn được cho qua.
   - Tác động: client có thể mở kết nối socket không được xác thực; `socket.userId` cũng chưa được gắn nên room notification cá nhân chưa hoạt động.
   - Trạng thái: phù hợp với việc dự án đang building nhưng cần đánh dấu là blocker trước khi phát hành.

### Mức trung bình

3. **Response lỗi đang trả stack trace khi môi trường là development.**
   - Vị trí: `server/index.js`, global error handler.
   - Quan sát: 404, 401, lỗi JSON malformed và lỗi xác thực đều chứa `stack`.
   - Tác động: lộ đường dẫn tuyệt đối, cấu trúc file và chi tiết nội bộ nếu cấu hình development bị dùng nhầm khi triển khai.
   - Hướng xử lý: bảo đảm production luôn đặt `NODE_ENV=production`; cân nhắc policy response lỗi không trả stack ra client.

4. **Upload avatar/cover mới lưu data URL trong database.**
   - Vị trí: `server/modules/account/controllers/account.controller.js`, hai TODO upload cloud storage.
   - Tác động: phình kích thước DB, tăng tải response/request, chưa phù hợp lưu trữ production; đây là tính năng chưa hoàn thiện đã được ghi chú trong code.

5. **Chưa có test regression tự động cho API.**
   - Không có Jest/Vitest/Mocha/Supertest hoặc test runner tương đương cho mã ứng dụng.
   - Tác động: thay đổi auth, validator, migration hoặc model khó được phát hiện hồi quy.

### Mức thấp / sản phẩm đang xây dựng

6. **Frontend hiện vẫn là template Vite.**
   - Vị trí: `client/src/App.jsx`.
   - UI hiển thị “Get started”, counter và liên kết tài liệu Vite/React; chưa có màn hình đăng nhập, đăng ký, feed, matching, chat hoặc tích hợp API.
   - Đây là giới hạn phạm vi hiện tại, không phải lỗi build: lint/build đều đạt.

7. **Không có kiểm thử Socket.IO và các module nghiệp vụ ngoài account.**
   - Backend đã load nhiều model nhưng chưa có API route/controller tương ứng được kiểm thử qua HTTP trong phiên này.
   - Cần bổ sung test khi các module social, dating, conversation, notification, advertisement và AI hoàn thiện.

## 5. Ưu điểm

- Backend có cấu trúc module tương đối rõ: routes, controllers, services, validators, models và middleware.
- Có các lớp bảo vệ cơ bản: Helmet, CORS có cấu hình origin, cookie parser, JWT middleware, express-validator và global error handler.
- Migration có thể chạy lặp lại và xác nhận trạng thái up to date.
- Mock data có quy mô đủ để bắt đầu kiểm thử quan hệ giữa nhiều domain.
- API validation cho register/login trả lỗi theo field, thuận tiện cho frontend xử lý.
- Frontend lint và production build hiện ổn định.
- Syntax/module smoke test không phát hiện lỗi cú pháp trong 105 file backend.

## 6. Nhược điểm và rủi ro

- Chưa có unit, integration, contract hoặc API automation test cho code ứng dụng.
- Các luồng auth quan trọng chưa được xác nhận end-to-end do credential mock không hoạt động.
- Socket authentication còn là placeholder.
- Một số tính năng backend vẫn là TODO, đặc biệt upload và mapping user room.
- Error response phụ thuộc `NODE_ENV`, dễ lộ stack nếu triển khai sai cấu hình.
- Frontend chưa tích hợp backend nên system test thực tế của sản phẩm chưa thể hoàn tất.
- Lần chạy đầu của migration/seed thất bại khi DB chưa sẵn sàng; quy trình local nên có health check/readiness rõ ràng trước khi chạy.

## 7. Đề xuất thứ tự ưu tiên sau kiểm thử

1. Xác minh và sửa đồng bộ bcrypt hash/credential của mock account; thêm test login thành công, login sai, account inactive và email chưa verify.
2. Hoàn thiện JWT verification cho Socket.IO và test kết nối bằng token hợp lệ/không hợp lệ.
3. Thiết lập test runner backend, bắt đầu từ validator, auth middleware, token helper và auth service.
4. Thêm API integration test cho register, verify email, login, refresh, logout, password reset và account profile.
5. Chặn stack trace ở production và thêm test cho error response.
6. Khi các module còn lại hoàn thiện, mở rộng contract/system test và kết nối frontend thật với API.

## 8. Kết luận

Dự án **build được và backend có thể khởi động khi PostgreSQL sẵn sàng**, nhưng chưa đủ điều kiện để kết luận các luồng nghiệp vụ chính hoạt động hoàn chỉnh. Hai blocker chính được phát hiện là credential mock không đăng nhập được và Socket.IO chưa xác minh JWT. Việc thiếu test suite tự động khiến độ tin cậy hồi quy hiện thấp. Các giới hạn frontend/upload/socket phù hợp với trạng thái dự án đang building và nên được theo dõi trong các mốc phát triển tiếp theo.
