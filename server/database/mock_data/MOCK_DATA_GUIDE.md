# Hướng Dẫn Mock Data — Matching Social Network

> **Mục đích:** Nhập dữ liệu mẫu vào PostgreSQL để phục vụ test và chạy thử dự án.

---

## 📁 Cấu Trúc Thư Mục

```
server/database/mock_data/
├── 01_account_mock.sql          → Schema: account (accounts, users, user_profiles, ...)
├── 02_auth_friend_mock.sql      → Schema: auth + friend
├── 03_content_mock.sql          → Schema: content (posts, comments, reactions, ...)
├── 04_dating_mock.sql           → Schema: dating (profiles, swipes, matches, ...)
├── 05_conversation_mock.sql     → Schema: conversation (chats, messages, calls, ...)
├── 06_notification_ads_ai_mock.sql → Schema: notification + advertisement + ai_data
├── run_mock_data.js             → Script INSERT toàn bộ data
├── seed_dating_demo.js          → Thêm 12 tài khoản Hẹn hò cho UI local, không reset dữ liệu
└── run_clear_mock.js            → Script XÓA toàn bộ data
```

---

## Thêm hồ sơ để thử giao diện Hẹn hò

Sau khi đã nhập bộ SQL của nhóm và chạy migrations, tại thư mục repo:

```powershell
node server/database/mock_data/seed_dating_demo.js
```

Script chỉ chạy với DB development `matching_social_network` trên
`localhost:5433`. Thêm 12 tài khoản nữ trưởng thành, mỗi hồ sơ có giới thiệu,
khu vực TP. Hồ Chí Minh và 2 ảnh lưu local trong `server/uploads/dating/`.
Ba tài khoản gửi lượt thích đến tài khoản Nam trong bộ SQL, gồm một lượt
Thích nổi bật. Mở `/dating`, bấm Làm mới; vào Đã thích bạn rồi Thích lại để
tự thử luồng tương hợp. Script không tạo tương hợp hoặc thích thay Nam.

Tên và thông tin là hư cấu; ảnh minh họa tải từ Unsplash ở lần chạy đầu.
Mật khẩu được tạo ngẫu nhiên và chỉ in khi tạo tài khoản mới; có thể truyền
biến môi trường `DATING_DEMO_PASSWORD` trước khi chạy. Không ghi mật khẩu
vào tài liệu hoặc Git. Chạy lại giữ nguyên tài khoản, hồ sơ, bộ lọc và lịch sử
đã thao tác, không tạo trùng và không đặt lại mật khẩu. Script này là dữ liệu
bổ sung, các số đếm SQL bên dưới là bộ gốc trước khi thêm.

## 📊 Tổng Quan Dữ Liệu Mẫu

| Schema | Bảng chính | Số records |
|:---|:---|:---:|
| `account` | accounts | 22 (20 user + 2 admin) |
| `account` | users | 20 |
| `account` | user_profiles | 20 |
| `account` | user_verifications | 20 | 
| `account` | admin_profiles | 2 |
| `auth` | refresh_tokens | 20 |
| `auth` | oauth_providers | 10 |
| `friend` | friend_requests | 20 |
| `friend` | friendships | 20 |
| `friend` | user_blocks | 5 |
| `content` | posts | 25 |
| `content` | post_media | 20 |
| `content` | post_reactions | 25 |
| `content` | comments | 20 |
| `content` | hashtags | 20 |
| `content` | stories | 20 |
| `dating` | dating_profiles | 20 |
| `dating` | swipe_interactions | 25 |
| `dating` | dating_matches | 10 |
| `conversation` | conversations | 15 (10 direct + 5 group) |
| `conversation` | messages | 30 |
| `conversation` | call_logs | 10 |
| `notification` | notifications | 25 |
| `advertisement` | advertisements | 10 |
| `ai_data` | trust_scores | 20 |
| `ai_data` | user_reports | 10 |
| `ai_data` | ai_model_versions | 5 |

> **Tổng cộng:** ~400+ records trải đều trên 9 schema, 35+ bảng

---

## ✅ Yêu Cầu Trước Khi Chạy

Trước khi chạy mock data, đảm bảo đã hoàn thành:

- [ ] Docker Desktop đang chạy
- [ ] Container `msn_postgres` đang hoạt động (port `5433`)
- [ ] Database `matching_social_network` đã được tạo
- [ ] Đã chạy migration để tạo bảng: `npx sequelize-cli db:migrate`
- [ ] File `server/.env` đã cấu hình đúng

**Kiểm tra container:**
```powershell
docker compose ps
# Kết quả mong đợi: msn_postgres   Up (healthy)   0.0.0.0:5433->5432/tcp
```

---

## 🚀 Cách Chạy Mock Data

### Bước 1 — Di chuyển vào thư mục server

```powershell
cd "d:\DU AN HTML\DO AN TOT NGHIEP\matching-social-network\server"
```

### Bước 2 — Chạy migration (nếu chưa chạy)

```powershell
npm run db:migrate
# hoặc:
npx sequelize-cli db:migrate
```

### Bước 3 — Nhập mock data

```powershell
npm run mock:seed
```

**Output mong đợi:**
```
╔══════════════════════════════════════════════════╗
║         MATCHING SOCIAL NETWORK - MOCK DATA      ║
║                  Chạy INSERT data                ║
╚══════════════════════════════════════════════════╝

📡 Kết nối tới: localhost:5433/matching_social_network
✅ Kết nối PostgreSQL thành công!

📂 Đang chạy: 01_account_mock.sql
   ✅ Thành công: 01_account_mock.sql
📂 Đang chạy: 02_auth_friend_mock.sql
   ✅ Thành công: 02_auth_friend_mock.sql
...

╔══════════════════════════════════════════════════╗
║         ✅ HOÀN THÀNH NHẬP MOCK DATA!            ║
╚══════════════════════════════════════════════════╝

📊 Thống kê số lượng records đã nhập:
   account.accounts: 22 records
   account.users: 20 records
   ...
```

---

## 🗑️ Cách Xóa Mock Data

```powershell
npm run mock:clear
```

Script sẽ **hỏi xác nhận** trước khi xóa:
```
⚠️  Bạn có chắc muốn XÓA TOÀN BỘ mock data không? (gõ "yes" để xác nhận):
```

Nhập `yes` và nhấn Enter để xác nhận.

> **Lưu ý:** Script xóa theo đúng thứ tự FK (bảng con trước, bảng cha sau) để tránh lỗi constraint.

---

## 🔄 Reset Hoàn Toàn (Xóa + Nhập Lại)

```powershell
# Bước 1: Xóa data cũ
npm run mock:clear

# Bước 2: Nhập data mới
npm run mock:seed
```

---

## 🔑 Tài Khoản Test Sẵn Có

Tất cả tài khoản đều có **mật khẩu:** `password123`

### Tài khoản USER thông thường

| STT | Username | Email | Tên | Địa điểm |
|:---:|:---|:---|:---|:---|
| 1 | `nguyenvannam` | nguyenvannam@gmail.com | Nguyễn Văn Nam | TP. HCM - Q1 |
| 2 | `tranthihoa` | tranthihoa@gmail.com | Trần Thị Hoa | Hà Nội |
| 3 | `lehoanganh` | lehoanganh@gmail.com | Lê Hoàng Anh | TP. HCM - Q. Thủ Đức |
| 4 | `phamthimai` | phamthimai@yahoo.com | Phạm Thị Mai | Đà Nẵng |
| 5 | `doanminhtuan` | doanminhtuan@gmail.com | Đoàn Minh Tuấn | Hà Nội |
| 6 | `vothilanhuong` | vothilanhuong@gmail.com | Võ Thị Lan Hương | TP. HCM - Q7 |
| 7 | `buiminhduc` | buiminhduc@gmail.com | Bùi Minh Đức | Hà Nội |
| 8 | `ngothikimloan` | ngothikimloan@gmail.com | Ngô Thị Kim Loan | TP. HCM |
| 9 | `hoangductrung` | hoangductrung@gmail.com | Hoàng Đức Trung | TP. HCM - Q5 |
| 10 | `dinhthuphuong` | dinhthuphuong@gmail.com | Đinh Thu Phương | Hà Nội |
| 11 | `tranquocbao` | tranquocbao@gmail.com | Trần Quốc Bảo | Hà Nội |
| 12 | `nguyenthiyen` | nguyenthiyen@hotmail.com | Nguyễn Thị Yến | Đà Nẵng |
| 13 | `lyvanphuoc` | lyvanphuoc@gmail.com | Lý Văn Phước | Cần Thơ |
| 14 | `dangthihuyen` | dangthihuyen@gmail.com | Đặng Thị Huyền | Hà Nội |
| 15 | `maihuuphuc` | maihuuphuc@gmail.com | Mai Hữu Phúc | Đà Lạt |
| 16 | `luongthithuy` | luongthithuy@gmail.com | Lương Thị Thúy | Hà Nội |
| 17 | `vinhquocthanh` | vinhquocthanh@gmail.com | Vĩnh Quốc Thành | TP. HCM - Q2 |
| 18 | `caokhanhlinh` | caokhanhlinh@gmail.com | Cao Khánh Linh | Hà Nội |
| 19 | `levanquang` | levanquang@gmail.com | Lê Văn Quang | Hà Nội |
| 20 | `nguyenngocbich` | nguyenngocbich@gmail.com | Nguyễn Ngọc Bích | TP. HCM |

### Tài khoản ADMIN

| Username | Email | Quyền |
|:---|:---|:---|
| `admin_ducpm88` | admin@matchingsn.vn | Full quyền (USER_MANAGE, CONTENT_MODERATE, ADS_MANAGE, REPORT_REVIEW, SYSTEM_CONFIG) |
| `moderator_msn` | moderator@matchingsn.vn | Kiểm duyệt (CONTENT_MODERATE, REPORT_REVIEW, USER_WARN) |

> **Lưu ý quan trọng:** `password_hash` trong DB là bcrypt hash của chuỗi `password123`. Khi test API đăng nhập, dùng mật khẩu này.

---

## 🔗 Mối Quan Hệ Dữ Liệu Chính

```
Bạn bè (friendships):
  usr-001 ↔ usr-002, usr-003, usr-005, usr-011
  usr-002 ↔ usr-006, usr-020
  usr-003 ↔ usr-011, usr-017
  usr-006 ↔ usr-013, usr-014, usr-015
  ...

Dating matches:
  usr-001 ↔ usr-002 (conv-001) → đang nhắn tin
  usr-001 ↔ usr-008 (conv-002) → đang nhắn tin
  usr-006 ↔ usr-015 (mch-008) → đã match
  usr-007 ↔ usr-016 (mch-009) → đã match

Group chats:
  conv-011: Dev Vietnam Community (usr-003, usr-001, usr-011, usr-017, usr-007)
  conv-012: Nhóm du lịch mùa hè (usr-001, usr-002, usr-006, usr-015)
  conv-013: Foodie Sài Gòn (usr-006, usr-001, usr-013, usr-008)
  conv-014: Startup Founders VN (usr-005, usr-017, usr-003)
```

---

## ❌ Xử Lý Lỗi Thường Gặp

### Lỗi: `duplicate key value violates unique constraint`

**Nguyên nhân:** Mock data đã được nhập trước đó, chạy lại bị trùng.

**Giải pháp:**
```powershell
# Xóa data cũ rồi nhập lại
npm run mock:clear
npm run mock:seed
```

---

### Lỗi: `relation "account.accounts" does not exist`

**Nguyên nhân:** Migration chưa được chạy, các bảng chưa tồn tại.

**Giải pháp:**
```powershell
npm run db:migrate
# Sau đó nhập mock data
npm run mock:seed
```

---

### Lỗi: `connect ECONNREFUSED 127.0.0.1:5433`

**Nguyên nhân:** Docker container chưa khởi động.

**Giải pháp:**
```powershell
# Kiểm tra container
docker compose ps

# Khởi động nếu chưa chạy
docker compose up -d postgres

# Đợi container healthy rồi thử lại
npm run mock:seed
```

---

### Lỗi: `password authentication failed`

**Nguyên nhân:** Sai thông tin kết nối trong `.env`.

**Giải pháp:** Kiểm tra file `server/.env`:
```env
DB_HOST=localhost
DB_PORT=5433
DB_NAME=matching_social_network
ACCOUNT_DB_USER=postgres
ACCOUNT_DB_PASS=postgres123
```

---

## 🔍 Kiểm Tra Dữ Liệu Sau Khi Nhập

### Dùng pgAdmin

1. Mở pgAdmin → kết nối `localhost:5433`
2. Expand: `matching_social_network → Schemas → account → Tables → accounts`
3. Chuột phải → **View/Edit Data → All Rows**

### Dùng SQL trong pgAdmin Query Tool

```sql
-- Kiểm tra số users
SELECT COUNT(*) FROM account.accounts;

-- Xem danh sách users
SELECT u.full_name, a.username, a.email, a.role
FROM account.users u
JOIN account.accounts a ON u.account_id = a.account_id
ORDER BY u.created_at;

-- Xem posts mới nhất
SELECT p.content, u.full_name, p.created_at
FROM content.posts p
JOIN account.users u ON p.user_id = u.user_id
ORDER BY p.created_at DESC
LIMIT 5;

-- Xem các cặp match dating
SELECT
  u1.full_name AS user1,
  u2.full_name AS user2,
  m.matched_at
FROM dating.dating_matches m
JOIN account.users u1 ON m.user_id_1 = u1.user_id
JOIN account.users u2 ON m.user_id_2 = u2.user_id
WHERE m.is_active = true;

-- Xem tin nhắn gần nhất
SELECT
  c.name AS conversation,
  u.full_name AS sender,
  m.content,
  m.created_at
FROM conversation.messages m
JOIN conversation.conversations c ON m.conversation_id = c.conversation_id
JOIN account.users u ON m.sender_id = u.user_id
ORDER BY m.created_at DESC
LIMIT 10;
```

### Dùng psql trong Docker

```powershell
# Kết nối vào psql
docker exec -it msn_postgres psql -U postgres -d matching_social_network

# Trong psql:
SELECT COUNT(*) FROM account.accounts;
SELECT COUNT(*) FROM content.posts;
SELECT COUNT(*) FROM dating.dating_matches;
\q
```

---

## 📋 Tóm Tắt Các Lệnh

| Lệnh | Mô tả |
|:---|:---|
| `npm run mock:seed` | Nhập toàn bộ mock data |
| `npm run mock:clear` | Xóa toàn bộ mock data (có xác nhận) |
| `npm run db:migrate` | Chạy migrations tạo bảng |
| `npm run db:migrate:undo` | Rollback toàn bộ migrations |
| `docker compose up -d postgres` | Khởi động PostgreSQL Docker |
| `docker compose ps` | Kiểm tra trạng thái container |
| `docker compose logs -f postgres` | Xem log PostgreSQL real-time |

---

## 📝 Ghi Chú Kỹ Thuật

- **Password hash bộ SQL:** `password_hash` trong `01_account_mock.sql` là bcrypt hash của chuỗi `password123` (cost factor 10). Bộ Hẹn hò bổ sung dùng mật khẩu tạo riêng (cost factor 12).
- **UUID format:** Các ID được dùng dạng `acc-001`, `usr-001`, `post-001`... thay vì UUID thực để dễ đọc khi debug
- **Thứ tự INSERT:** File SQL phải chạy theo đúng thứ tự số (01 → 06) do phụ thuộc FK
- **Encoding:** Các trường text trong DB dùng Latin encoding (không có dấu tiếng Việt) để tránh lỗi encoding trên một số môi trường. Nếu muốn tiếng Việt có dấu, đảm bảo PostgreSQL được tạo với `ENCODING 'UTF8'`
- **Port:** Dự án dùng port `5433` (không phải 5432 mặc định) — xem file `.env`
- **Stories:** 20 stories được tạo với `expires_at` trong vòng 24h từ thời điểm chạy

---

*Tài liệu này thuộc dự án **Matching Social Network** — Đồ án tốt nghiệp*
