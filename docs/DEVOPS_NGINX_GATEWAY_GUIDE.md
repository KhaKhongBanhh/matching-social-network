# 🚀 HƯỚNG DẪN VẬN HÀNH NGINX INGRESS & API GATEWAY

Tài liệu hướng dẫn vận hành, kiểm thử và chạy hệ thống với **Nginx Ingress**, **API Gateway**, **Redis**, **Core Backend Express**, **Frontend React** và **PostgreSQL** bằng Docker Compose.

---

## 📌 1. KIẾN TRÚC VẬN HÀNH

```
[ Trình duyệt / Mobile App ]
             │
             ▼ Cổng duy nhất: http://localhost:80
┌────────────────────────────────────────────────────────┐
│                      MSN_NGINX                         │
│  - Phục vụ Static & Gzip                               │
│  - Phân luồng Ingress thông minh                       │
└────────┬───────────────────────┬───────────────┬───────┘
         │ /                     │ /api/*        │ /socket.io/*
         ▼                       ▼               ▼
┌─────────────────┐    ┌─────────────────┐ ┌─────────────────┐
│   MSN_CLIENT    │    │ MSN_API_GATEWAY │ │   MSN_SERVER    │
│  (React 19 SPA) │    │   (Port 8000)   │ │  (Socket.IO     │
└─────────────────┘    └────────┬────────┘ │   Realtime :3000)│
                                │ Forward  └─────────────────┘
                                ▼
                       ┌─────────────────┐
                       │   MSN_SERVER    │
                       │(Express API:3000│
                       └────────┬────────┘
                                │
                    ┌───────────┴───────────┐
                    ▼                       ▼
          ┌──────────────────┐    ┌──────────────────┐
          │   MSN_POSTGRES   │    │    MSN_REDIS     │
          │ (PostgreSQL :5432│    │   (Redis :6379)  │
          └──────────────────┘    └──────────────────┘
```

---

## 📌 2. CÁC LỆNH KHỞI CHẠY HỆ THỐNG

### 2.1. Khởi chạy toàn bộ hệ thống (Toàn bộ 6 Containers)
Tại thư mục gốc dự án (`matching-social-network/`):
```bash
docker compose up -d --build
```

### 2.2. Kiểm tra trạng thái các container
```bash
docker compose ps
```
Bạn sẽ thấy 6 containers đều ở trạng thái `running`:
* `msn_nginx` (cổng `80:80`, `443:443`)
* `msn_api_gateway`
* `msn_client`
* `msn_server`
* `msn_postgres` (cổng `5433:5432`)
* `msn_redis` (cổng `6379:6379`)

### 2.3. Xem log thời gian thực (Realtime Logs)
* **Log toàn bộ hệ thống:**
  ```bash
  docker compose logs -f
  ```
* **Log riêng Nginx Ingress:**
  ```bash
  docker compose logs -f nginx
  ```
* **Log riêng API Gateway:**
  ```bash
  docker compose logs -f api-gateway
  ```
* **Log riêng Core Backend Server:**
  ```bash
  docker compose logs -f server
  ```

### 2.4. Dừng hệ thống
```bash
docker compose down
```
*(Nếu muốn xóa toàn bộ dữ liệu database để reset hoàn toàn, thêm cờ `-v`: `docker compose down -v`)*

---

## 📌 3. KỊCH BẢN KIỂM THỬ (TEST END-TO-END)

Sau khi hệ thống khởi chạy, bạn có thể kiểm thử ngay:

### ✅ Test 1: Kiểm tra Nginx Ingress & Giao diện Frontend
* Mở trình duyệt truy cập: `http://localhost`
* **Kết quả mong đợi:** Giao diện mạng xã hội React hiển thị đầy đủ, nén Gzip mượt mà.

### ✅ Test 2: Kiểm tra Health Check của API Gateway
* Truy cập URL: `http://localhost/api-gateway/health`
* **Kết quả mong đợi:**
  ```json
  {
    "status": "UP",
    "service": "API Gateway",
    "uptime": 12.34,
    "timestamp": "2026-11-10T15:10:00.000Z",
    "targetServer": "http://server:3000"
  }
  ```

### ✅ Test 3: Kiểm tra Backend Health qua Gateway
* Truy cập URL: `http://localhost/api/health`
* **Kết quả mong đợi:** Nginx nhận request `/api/health` -> chuyển qua `API Gateway` -> Gateway chuyển sang `Backend Server` -> Server trả về:
  ```json
  {
    "status": "OK",
    "timestamp": "2026-11-10T15:10:00.000Z"
  }
  ```

### ✅ Test 4: Kiểm tra Rate Limiting bảo vệ Auth
* Gửi liên tục 11 request POST tới `http://localhost/api/v1/auth/login` trong vòng 1 phút.
* **Kết quả mong đợi:** Từ request thứ 11, Gateway lập tức chặn với mã `429 Too Many Requests`:
  ```json
  {
    "success": false,
    "message": "API Gateway: Quá nhiều thao tác đăng nhập/đăng ký. Vui lòng đợi 1 phút.",
    "code": "AUTH_RATE_LIMIT_EXCEEDED"
  }
  ```

### ✅ Test 5: Kiểm tra WebSocket Realtime qua Nginx
* Mở Console trình duyệt hoặc Postman WebSocket kết nối tới:
  `ws://localhost/socket.io/?EIO=4&transport=websocket`
* **Kết quả mong đợi:** Nginx nâng cấp kết nối HTTP thành công (`101 Switching Protocols`), kết nối socket thông suốt vào Core Backend.

---

## 📌 4. CHẠY DATABASE MIGRATIONS & SEED DỮ LIỆU MOCK

Khi khởi động lần đầu trên máy mới, bạn có thể migrate và nạp dữ liệu mẫu trực tiếp vào container:

```bash
# 1. Chạy migrate database
docker compose exec server npx sequelize-cli db:migrate

# 2. Nạp dữ liệu mock (users, posts, dating profiles)
docker compose exec server npm run mock:seed
```

