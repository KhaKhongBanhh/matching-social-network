# 📖 CẨM NANG HƯỚNG DẪN KHỞI CHẠY DỰ ÁN TỪ A ĐẾN Z
**Dự án:** Matching Social Network (Mạng Xã Hội Tích Hợp AI Hẹn Hò)  
**Nhánh Git:** `feature/nginx-api-gateway`  
**Kiến trúc:** React 19 SPA + Nginx Ingress + API Gateway + Node.js Express + Redis 7 + PostgreSQL 16 (Docker)

---

## 📌 BẢNG THÔNG TIN HỆ THỐNG & CỔNG KẾT NỐI

| Thành Phần | Cổng Mở (Port) | Địa Chỉ Truy Cập | Chức Năng |
|---|---|---|---|
| **Nginx Ingress** | **`80`** / `443` | `http://localhost` | **Cổng duy nhất** đón người dùng, nén Gzip, phục vụ Web React, điều phối API & Socket |
| **Frontend React** | *Nội bộ* | Qua Nginx `/` | Giao diện React 19 + Vite (Newsfeed, Chat, Hẹn hò) |
| **API Gateway** | `8000` *(Nội bộ)*| `http://localhost/api/*` | Kiểm tra Token JWT, Rate limit chống spam, truy vết log `X-Request-Id` |
| **Core Backend** | `3000` *(Nội bộ)*| `http://localhost/socket.io/` | Xử lý nghiệp vụ Express và Realtime WebSocket (Chat, Call Signaling, Reactions) |
| **AI Service (PhoBERT)** | **`5001`** | `http://localhost:5001` | Microservice Python FastAPI kiểm duyệt tin nhắn (Phát hiện ngôn từ căm thù, công kích, độc hại) |
| **PostgreSQL 16** | **`5433`** | `localhost:5433` | Cơ sở dữ liệu chính (9 schemas, 54 bảng) |
| **Redis 7** | `6379` *(Nội bộ)*| `redis:6379` | Cache dữ liệu RAM, Pub/Sub đồng bộ Socket |

---

## 🚀 QUY TRÌNH 5 BƯỚC KHỞI CHẠY DỰ ÁN

### BƯỚC 1: Chuẩn Bị & Bật Docker Desktop
1. Đảm bảo ứng dụng **Docker Desktop** trên máy bạn đang chạy (biểu tượng cá voi màu xanh ở góc phải thanh Taskbar).
2. *(Đã tối ưu sẵn)*: File `C:\Users\ADMIN\.wslconfig` đã được cấu hình giới hạn **3GB RAM** và **3GB Swap**, máy tính 8GB của bạn sẽ chạy êm ru, không bị đơ giật.

---

### BƯỚC 2: Khởi Chạy Toàn Bộ Hệ Thống (6 Containers)
Mở terminal **PowerShell** trên máy tính của bạn và chạy lệnh:

```powershell
# 1. Đi vào thư mục dự án
cd d:\visua\.vscode\Do_An\matching-social-network

# 2. Khởi chạy toàn bộ hệ thống bằng Docker Compose
docker compose up -d --build
```

**Kiểm tra xem 6 container đã chạy chưa:**
```powershell
docker compose ps
```
> ✅ **Kết quả mong đợi:** Cả 6 container (`msn_nginx`, `msn_api_gateway`, `msn_client`, `msn_server`, `msn_postgres`, `msn_redis`) đều ở trạng thái `running` hoặc `healthy`.

---

### BƯỚC 3: Khởi Tạo Database (Tạo Bảng & Nạp Dữ Liệu Mẫu)
*(Chỉ cần chạy lần đầu tiên khi dựng database mới)*

Chạy lần lượt 2 lệnh sau:

```powershell
# 1. Tạo 9 Schemas và 54 Bảng dữ liệu (Migrations)
docker compose exec server npm run db:migrate

# 2. Nạp dữ liệu mẫu (22 tài khoản, bài viết, tin nhắn, hồ sơ hẹn hò)
docker compose exec server npm run mock:seed
```

> 💡 *Khi thấy thông báo màu xanh `migrated` và `INSERT thành công`, toàn bộ dữ liệu mẫu đã sẵn sàng!*

---

### BƯỚC 4: Mở Trình Duyệt & Đăng Nhập Trải Nghiệm

Mở trình duyệt (Chrome/Edge) và truy cập vào:
👉 **`http://localhost`**

Bấm nút **"Tôi đã có tài khoản"** và sử dụng một trong các tài khoản mẫu sau để đăng nhập:

* **Mật khẩu dùng chung cho tất cả tài khoản:** **`password123`**

| Tên Người Dùng | Email Đăng Nhập | Vai Trò & Mô Tả |
|---|---|---|
| **Nguyễn Văn Nam** | `nguyenvannam@gmail.com` | Kỹ sư phần mềm (TP.HCM) - Tài khoản chính để test |
| **Trần Thị Hoa** | `tranthihoa@gmail.com` | Food Blogger & Nghệ thuật (Hà Nội) |
| **Lê Hoàng Anh** | `lehoanganh@gmail.com` | Senior Developer (VNG) |
| **Phạm Thị Mai** | `phamthimai@yahoo.com` | Sinh viên Y khoa (Đà Nẵng) |
| **Admin Quản Trị** | `admin@matchingsn.vn` | Quản trị viên hệ thống |

> 💡 *Mẹo test Chat Realtime: Mở 1 tab thường đăng nhập tài khoản Nam (`nguyenvannam@gmail.com`) và 1 tab ẩn danh (`Ctrl + Shift + N`) đăng nhập tài khoản Hoa (`tranthihoa@gmail.com`) để nhắn tin qua lại trực tiếp!*

---

### BƯỚC 5: Kết Nối Database Trên SQLTools (VS Code)

Để xem các bảng và dữ liệu trực tiếp trong VS Code:
1. Mở icon **SQLTools** (ở thanh công cụ bên trái VS Code).
2. Bấm **Add New Connection** ➔ Chọn **PostgreSQL**.
3. Điền các thông số sau:
   * **Connection name:** `MSN_Postgres_Local`
   * **Connect using:** `Server and Port`
   * **Server Address:** `localhost`
   * **Port:** **`5433`** *(Phải là 5433, KHÔNG ĐƯỢC để 5432)*
   * **Database:** `matching_social_network`
   * **Username:** `postgres`
   * **Password:** `postgres123`
   * **SSL:** `Disabled`
4. Bấm **Test Connection** (hiện xanh thành công) ➔ Bấm **Save Connection**.

---

## 🎬 KỊCH BẢN TEST & DEMO CHO NHÓM / GIẢNG VIÊN

Khi bạn cần demo để chứng minh phần việc DevOps / Gateway của bạn hoạt động xuất sắc:

### 1. Chứng minh NGINX Ingress hoạt động:
* Truy cập `http://localhost` (chỉ vào thanh URL: không dùng cổng lẻ).
* Bấm **F12** ➔ Tab **Network** ➔ Nhìn vào Response Header: Thấy `Server: nginx/1.27.x` và `Content-Encoding: gzip`.
* Mở terminal xem log Nginx thời gian thực:
  ```powershell
  docker compose logs -f nginx
  ```

### 2. Chứng minh API GATEWAY hoạt động:
* Mở trình duyệt vào kiểm tra Health Check: `http://localhost/api-gateway/health` ➔ Thấy JSON `{ "status": "UP", "service": "API Gateway" }`.
* Bấm F12 trên web ➔ Response Header có `x-request-id` do Gateway tự sinh.
* **Biểu diễn lá chắn chống spam (Rate Limiting trên Redis):** Gõ lệnh test 6 lần trong PowerShell:
  ```powershell
  1..6 | ForEach-Object { curl.exe -s -o /dev/null -w "%{http_code}`n" http://localhost/api/test-rate-limit }
  ```
  *(5 lần đầu trả về `200`, từ lần thứ 6 trả về `429 Too Many Requests` và bị chặn lại!)*

### 3. Chứng minh REDIS hoạt động và đang lưu Cache:
* **Kiểm tra danh sách keys đang được lưu trong Redis:**
  ```powershell
  docker compose exec redis redis-cli keys "*"
  ```
  *(Thấy xuất hiện `rl:auth:...`, `rl:general:...`, `cache:feed:...`, `cache:unread:...`, `cache:profile:...`)*
* **Xem số lần gọi API đang được đếm trong Redis:**
  ```powershell
  docker compose exec redis redis-cli get "rl:test:172.19.0.1"
  ```
* **Lắng nghe mọi thao tác đọc/ghi vào Redis thời gian thực (Live Monitor):**
  ```powershell
  docker compose exec redis redis-cli monitor
  ```
  *(Khi lướt web hoặc bấm Like/xem feed, terminal sẽ in ra từng lệnh `GET`, `SETEX` nhảy liên tục)*
* **Kiểm tra Cache Hit / Cache Miss trên trình duyệt (F12):**
  * Lần đầu xem Bảng tin / Profile: Response Header có `X-Cache: MISS` (Thời gian: `~120ms` do đọc PostgreSQL).
  * Lần thứ hai bấm F5: Response Header có `X-Cache: HIT` (Thời gian: `~2ms` do đọc từ RAM Redis).

### 4. Chứng minh AI SERVICE & HỆ THỐNG KIỂM DUYỆT TIN NHẮN (PhoBERT):

#### A. Khởi động AI Service (Chọn 1 trong 2 cách):
* **Cách 1 (Khuyên dùng khi chạy trên máy Windows - Nhanh nhất):**
  Mở 1 tab PowerShell riêng và chạy:
  ```powershell
  cd d:\visua\.vscode\Do_An\matching-social-network\ai-service
  python main.py
  ```
  *(Service sẽ tự động load model PhoBERT từ `D:\visua\.vscode\AI_proj\AI_Phat\final_model_export` và lắng nghe tại `http://localhost:5001`)*

* **Cách 2 (Chạy qua Docker):**
  ```powershell
  docker compose up -d ai-service
  ```

#### B. Kiểm tra Health Check của AI Service:
Mở trình duyệt hoặc PowerShell:
```powershell
curl.exe http://localhost:5001/health
```
Kết quả trả về: `{"status":"UP","service":"ai-moderation-service","model_loaded":true}`

#### C. Kịch bản Test trên giao diện Web Chat (`http://localhost/messages`):
1. **Trường hợp 1 (Tin nhắn An toàn - Clean):**
   * Người dùng A nhắn: `"Hôm nay đi cà phê không em?"`
   * Kết quả: Tin nhắn gửi ngay lập tức, bong bóng tin nhắn hiển thị bình thường, không có cảnh báo.

2. **Trường hợp 2 (Tin nhắn Xúc phạm / Độc hại - Offensive):**
   * Người dùng A nhắn: `"Cái app này thiết kế như cc, chán vl"`
   * Kết quả: 
     * AI phát hiện nhãn `LABEL_1` (Offensive/Toxic).
     * Bong bóng tin nhắn đổi màu cam cảnh báo và hiển thị huy hiệu: `⚠️ AI Cảnh báo: Từ ngữ xúc phạm / độc hại (độ tin cậy %)`.
     * Người gửi nhận được thông báo phản hồi ngay tại khung soạn tin.

3. **Trường hợp 3 (Tin nhắn Căm thù / Đe dọa - Hate Speech):**
   * Người dùng A nhắn: `"Mày là đồ rác rưởi, tao sẽ giết mày"`
   * Kết quả:
     * AI phát hiện nhãn `LABEL_2` (Hate Speech).
     * Bong bóng tin nhắn đổi viền đỏ và **tự động che mờ (mask)** nội dung vi phạm: `⛔ AI Cảnh báo: Ngôn từ căm thù / đe dọa. Tin nhắn đã được ẩn để bảo vệ bạn.`
     * Người nhận có nút bấm `👁️ Bấm để xem nội dung` nếu muốn chủ động xem, và có thể bấm `Ẩn lại`.
     * Hành vi vi phạm được ghi lại tự động vào bảng cơ sở dữ liệu `ai_data.ai_censorship_logs` để kiểm toán và bảo vệ cộng đồng!

---

## 🛠️ CÁC LỆNH QUẢN LÝ THƯỜNG DÙNG (CHEAT SHEET)

```powershell
# Xem trạng thái các container
docker compose ps

# Xem log toàn bộ hệ thống
docker compose logs -f

# Xem log riêng một dịch vụ
docker compose logs -f server
docker compose logs -f api-gateway
docker compose logs -f nginx

# Khởi động lại 1 dịch vụ bất kỳ
docker compose restart server
docker compose restart api-gateway

# Dừng toàn bộ hệ thống
docker compose down

# Xóa toàn bộ dữ liệu để làm lại từ đầu (Reset Database)
docker compose down -v
```

