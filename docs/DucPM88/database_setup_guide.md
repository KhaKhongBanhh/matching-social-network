# Hướng Dẫn Triển Khai Database
## Dự án: Matching Social Network

---

## Phần 1 — Lựa Chọn Chiến Lược Triển Khai Database

### 1.1. So sánh các chiến lược phổ biến

Trong kiến trúc microservice, có 3 cách triển khai database phổ biến:

| Chiến lược | Mô tả ngắn | Ưu điểm | Nhược điểm |
|:---|:---|:---|:---|
| **Private Tables per Service** | Cùng 1 DB, cùng 1 schema, mỗi service chỉ được "sở hữu" một nhóm bảng theo quy ước | Đơn giản, dễ JOIN | Dễ vi phạm ranh giới, không có cách ly thực sự |
| **Schema per Service** ✅ | Cùng 1 DB server, mỗi service có **schema riêng** (namespace) trong cùng 1 database | Cách ly rõ ràng, dễ quản lý quyền, vẫn dùng 1 DB | Cần cấu hình schema, không thể JOIN trực tiếp giữa schema |
| **Database per Service** | Mỗi service có một DB server riêng hoàn toàn | Cách ly tuyệt đối, scale độc lập | Quá phức tạp, tốn tài nguyên, khó đồng bộ cho đồ án |

---

### 1.2. Lựa chọn: **Schema-per-Service** ✅

#### Tại sao không chọn cái khác?

**❌ Private Tables per Service** — Không có ranh giới thực sự. Service A vẫn có thể vô tình query bảng của Service B vì tất cả nằm chung 1 schema `public`. Không phù hợp khi muốn thể hiện kiến trúc rõ ràng trong đồ án.

**❌ Database per Service** — Đây là chuẩn production cho các hệ thống lớn như Netflix, Uber. Tuy nhiên với đồ án tốt nghiệp:
- Cần chạy 10 DB server riêng biệt → tốn RAM, CPU
- Không thể dùng foreign key giữa service
- Phức tạp không cần thiết, làm mất thời gian vào việc không cốt lõi

**✅ Schema-per-Service** — Lý tưởng cho đồ án vì:
- **1 PostgreSQL instance** duy nhất → nhẹ, dễ quản lý
- Mỗi service có **schema riêng** (ví dụ: `account.users`, `content.posts`) → ranh giới rõ ràng, thể hiện đúng tinh thần microservice
- Vẫn có thể dùng **cross-schema reference** khi cần (ví dụ: `dating.swipe_interactions` tham chiếu `account.users`)
- **pgAdmin** quản lý trực quan theo schema
- Dễ demo, dễ giải thích trong báo cáo đồ án

---

### 1.3. Chiến lược chạy: Docker + pgAdmin

| Thành phần | Vai trò | Chạy ở đâu |
|:---|:---|:---|
| **PostgreSQL 16** | Lưu trữ dữ liệu thực tế | Docker container |
| **pgAdmin 4** | Giao diện quản lý, xem cấu trúc DB, viết SQL | Cài trên máy local |
| **Node.js services** | Kết nối vào PostgreSQL qua Docker port | Máy local hoặc Docker |

> **Lý do dùng Docker cho PostgreSQL:** Không cần cài PostgreSQL lên máy, không lo xung đột version, dễ reset, dễ share cấu hình với team qua `docker-compose.yml`.

---

### 1.4. Sơ đồ kiến trúc

```
PostgreSQL (Docker container, port 5432)
└── Database: matching_social_network
    ├── Schema: account      → accounts, users, user_profiles, user_verifications, admin_profiles
    ├── Schema: auth          → refresh_tokens, oauth_providers
    ├── Schema: friend        → friend_requests, friendships, user_blocks
    ├── Schema: content       → posts, post_media, post_reactions, comments, comment_likes,
    │                            hashtags, post_hashtags, saved_posts, stories, story_viewers, post_shares
    ├── Schema: dating        → dating_profiles, dating_media, dating_preferences,
    │                            dating_matches, swipe_interactions
    ├── Schema: conversation  → conversations, conversation_members, messages,
    │                            message_read_receipts, message_attachments, call_logs, call_participants
    ├── Schema: notification  → notifications, user_notification_settings,
    │                            user_device_tokens, notification_delivery_logs
    ├── Schema: advertisement → advertisements, advertisement_targeting,
    │                            advertisement_stats, advertisement_impressions
    └── Schema: ai_data       → ai_datasets, ai_model_versions, ai_training_runs,
                                 ai_censorship_logs, sentiment_analysis_logs,
                                 recommendation_caches, recommendation_logs,
                                 user_behavior_logs, search_logs,
                                 trust_scores, trust_score_logs, report_categories,
                                 user_reports, appeal_requests
```

---

## Phần 2 — Hướng Dẫn Triển Khai Từng Bước

### Bước 1: Cài đặt Docker Desktop

**Tải về:**
- Truy cập: https://www.docker.com/products/docker-desktop/
- Tải **Docker Desktop for Windows** và cài đặt
- Sau khi cài xong, khởi động lại máy nếu được yêu cầu

**Kiểm tra cài đặt thành công:**

Mở PowerShell và chạy:
```powershell
docker --version
docker compose version
```

Nếu thấy version của Docker là thành công (ví dụ: `Docker version 26.x.x`).

---

### Bước 2: Tạo file `docker-compose.yml`

Tạo file `docker-compose.yml` tại thư mục gốc của dự án (`matching-social-network/`):

```yaml
version: '3.9'

services:
  postgres:
    image: postgres:16-alpine
    container_name: msn_postgres
    restart: unless-stopped
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres123
      POSTGRES_DB: matching_social_network
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  postgres_data:
    driver: local
```

> **Giải thích:**
> - `postgres:16-alpine` — image PostgreSQL 16 bản nhẹ
> - `ports: "5432:5432"` — map port container ra máy host, các service Node.js kết nối qua `localhost:5432`
> - `volumes: postgres_data` — dữ liệu được lưu bền vững, không mất khi restart container

---

### Bước 3: Khởi động PostgreSQL bằng Docker

Mở PowerShell tại thư mục gốc dự án và chạy:

```powershell
# Khởi động PostgreSQL container (chạy nền)
docker compose up -d postgres

# Kiểm tra container đang chạy
docker compose ps

# Xem log nếu có lỗi
docker compose logs postgres
```

Kết quả mong đợi:
```
NAME           STATUS          PORTS
msn_postgres   Up (healthy)    0.0.0.0:5432->5432/tcp
```

**Kiểm tra kết nối:**

```powershell
docker exec -it msn_postgres psql -U postgres -c "SELECT version();"
```

---

### Bước 4: Cài đặt pgAdmin 4 (Quản lý DB)

pgAdmin 4 là công cụ GUI để xem cấu trúc database, chạy SQL, xem dữ liệu trực quan.

**Tải và cài đặt:**
- Truy cập: https://www.pgadmin.org/download/pgadmin-4-windows/
- Tải file `.exe` mới nhất → cài đặt bình thường
- Sau khi cài, mở **pgAdmin 4** từ Start Menu

**Kết nối pgAdmin tới PostgreSQL Docker:**

1. Mở pgAdmin → click chuột phải vào **Servers** → **Register → Server**
2. Tab **General**: Name = `MSN Docker PostgreSQL`
3. Tab **Connection**:
   - Host: `localhost`
   - Port: `5432`
   - Maintenance database: `matching_social_network`, `postgres`
   - Username: `postgres`
   - Password: `postgres123`
4. Nhấn **Save**

Sau khi kết nối thành công, bạn sẽ thấy database `matching_social_network` xuất hiện trong cây bên trái.

---

### Bước 5: Kích Hoạt Extension pgcrypto

Trong pgAdmin, click chuột phải vào database `matching_social_network` → **Query Tool**, rồi chạy:

```sql
-- Extension để dùng gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pgcrypto;
```

Nhấn **F5** hoặc nút ▶ để chạy. Nếu không có lỗi là thành công.

---

### Bước 6: Tạo Schemas Cho Từng Service

Vẫn trong Query Tool của pgAdmin, chạy đoạn SQL sau để tạo toàn bộ schemas:

```sql
CREATE SCHEMA IF NOT EXISTS account;
CREATE SCHEMA IF NOT EXISTS auth;
CREATE SCHEMA IF NOT EXISTS friend;
CREATE SCHEMA IF NOT EXISTS content;
CREATE SCHEMA IF NOT EXISTS dating;
CREATE SCHEMA IF NOT EXISTS conversation;
CREATE SCHEMA IF NOT EXISTS notification;
CREATE SCHEMA IF NOT EXISTS advertisement;
CREATE SCHEMA IF NOT EXISTS ai_data;
```

**Kiểm tra:** Trong cây bên trái pgAdmin, expand `matching_social_network → Schemas` → bạn sẽ thấy 9 schemas mới.

---

### Bước 7: Tạo DB Users Riêng Cho Từng Service (Khuyến nghị)

Tạo user DB riêng để mỗi service chỉ có quyền truy cập schema của mình — đúng chuẩn microservice:

```sql
-- Tạo users
CREATE USER svc_account      WITH PASSWORD 'account_pass_123';
CREATE USER svc_auth         WITH PASSWORD 'auth_pass_123';
CREATE USER svc_friend       WITH PASSWORD 'friend_pass_123';
CREATE USER svc_content      WITH PASSWORD 'content_pass_123';
CREATE USER svc_dating       WITH PASSWORD 'dating_pass_123';
CREATE USER svc_conversation WITH PASSWORD 'conv_pass_123';
CREATE USER svc_notification WITH PASSWORD 'notif_pass_123';
CREATE USER svc_advertisement WITH PASSWORD 'ads_pass_123';
CREATE USER svc_ai_data      WITH PASSWORD 'ai_pass_123';

-- Cấp quyền USAGE + CREATE (cho migration) trên schema tương ứng
GRANT USAGE, CREATE ON SCHEMA account       TO svc_account;
GRANT USAGE, CREATE ON SCHEMA auth          TO svc_auth;
GRANT USAGE, CREATE ON SCHEMA friend        TO svc_friend;
GRANT USAGE, CREATE ON SCHEMA content       TO svc_content;
GRANT USAGE, CREATE ON SCHEMA dating        TO svc_dating;
GRANT USAGE, CREATE ON SCHEMA conversation  TO svc_conversation;
GRANT USAGE, CREATE ON SCHEMA notification  TO svc_notification;
GRANT USAGE, CREATE ON SCHEMA advertisement TO svc_advertisement;
GRANT USAGE, CREATE ON SCHEMA ai_data       TO svc_ai_data;

-- ai_data cần đọc cross-schema từ account và dating
GRANT USAGE ON SCHEMA account TO svc_ai_data;
GRANT USAGE ON SCHEMA dating  TO svc_ai_data;
```

> Nếu muốn đơn giản hơn cho đồ án, có thể dùng chung 1 user `postgres` cho tất cả và bỏ qua bước này.

---

### Bước 8: Cài Sequelize Trong Node.js

Mở PowerShell, di chuyển vào thư mục server và cài các packages:

```powershell
cd "d:\DU AN HTML\DO AN TOT NGHIEP\matching-social-network\server"
npm install sequelize pg pg-hstore
npm install --save-dev sequelize-cli
```

**Tạo file .sequelizerc** ở thư mục `server/`:

```javascript
const path = require('path');

module.exports = {
  'config': path.resolve('config', 'database.json'),
  'migrations-path': path.resolve('database', 'migrations'),
  'seeders-path': path.resolve('database', 'seeders'),
};
```

**Tạo file `server/config/database.json`** (cho sequelize-cli):

```json
{
  "development": {
    "username": "postgres",
    "password": "postgres123",
    "database": "matching_social_network",
    "host": "127.0.0.1",
    "port": 5432,
    "dialect": "postgres",
    "schema": "public"
  }
}
```

---

### Bước 9: Cấu Hình Kết Nối Sequelize Theo Service

Mỗi module trong `server/modules/<service>/` kết nối vào đúng schema của mình.

**Ví dụ file kết nối cho service `account`:**

```javascript
// server/modules/account/config/db.js
const { Sequelize } = require('sequelize');

const sequelize = new Sequelize({
  dialect: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || 'matching_social_network',
  username: process.env.ACCOUNT_DB_USER || 'svc_account',
  password: process.env.ACCOUNT_DB_PASS || 'account_pass_123',
  define: {
    timestamps: true,
    underscored: true,
    schema: 'account',   // ← Chỉ định schema cho toàn bộ model của service này
  },
  logging: false,
});

module.exports = sequelize;
```

**Nội dung file `server/.env`:**

```env
DB_HOST=localhost
DB_PORT=5432
DB_NAME=matching_social_network

ACCOUNT_DB_USER=svc_account
ACCOUNT_DB_PASS=account_pass_123

AUTH_DB_USER=svc_auth
AUTH_DB_PASS=auth_pass_123

FRIEND_DB_USER=svc_friend
FRIEND_DB_PASS=friend_pass_123

CONTENT_DB_USER=svc_content
CONTENT_DB_PASS=content_pass_123

DATING_DB_USER=svc_dating
DATING_DB_PASS=dating_pass_123

CONVERSATION_DB_USER=svc_conversation
CONVERSATION_DB_PASS=conv_pass_123

NOTIFICATION_DB_USER=svc_notification
NOTIFICATION_DB_PASS=notif_pass_123

ADVERTISEMENT_DB_USER=svc_advertisement
ADVERTISEMENT_DB_PASS=ads_pass_123

AI_DATA_DB_USER=svc_ai_data
AI_DATA_DB_PASS=ai_pass_123
```

> **Quan trọng:** Thêm `.env` vào `.gitignore` ngay lập tức để không commit mật khẩu lên GitHub.

---

### Bước 10: Viết và Chạy Migration Tạo Bảng

Cấu trúc thư mục migrations đề xuất:

```
server/
└── database/
    └── migrations/
        ├── 20260001_account_schema.js
        ├── 20260002_auth_schema.js
        ├── 20260003_friend_schema.js
        ├── 20260004_content_schema.js
        ├── 20260005_dating_schema.js
        ├── 20260006_conversation_schema.js
        ├── 20260007_notification_schema.js
        ├── 20260008_advertisement_schema.js
        └── 20260009_ai_data_schema.js
```

**Lưu ý thứ tự migration:** Phải chạy `account` trước vì các schema khác có FK tham chiếu đến `account.users`.

**Ví dụ cấu trúc 1 file migration (account):**

```javascript
// database/migrations/20260001_account_schema.js
'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // Bước 1: tạo schema (idempotent — an toàn khi chạy lại)
    await queryInterface.sequelize.query('CREATE SCHEMA IF NOT EXISTS account;');

    // Bước 2: tạo từng bảng
    await queryInterface.createTable(
      { tableName: 'accounts', schema: 'account' },
      {
        account_id: { type: Sequelize.STRING(50), primaryKey: true },
        username:   { type: Sequelize.STRING(50), unique: true, allowNull: false },
        email:      { type: Sequelize.STRING(255), unique: true, allowNull: false },
        password_hash: { type: Sequelize.STRING(255), allowNull: false },
        role: {
          type: Sequelize.ENUM('USER', 'ADMIN'),
          defaultValue: 'USER',
          allowNull: false,
        },
        is_email_verified: { type: Sequelize.BOOLEAN, defaultValue: false },
        created_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
        updated_at: { type: Sequelize.DATE, defaultValue: Sequelize.NOW },
      }
    );

    // ... tiếp tục tạo bảng users, user_profiles, user_verifications, admin_profiles
  },

  async down(queryInterface) {
    await queryInterface.dropTable({ tableName: 'admin_profiles', schema: 'account' });
    await queryInterface.dropTable({ tableName: 'user_verifications', schema: 'account' });
    await queryInterface.dropTable({ tableName: 'user_profiles', schema: 'account' });
    await queryInterface.dropTable({ tableName: 'users', schema: 'account' });
    await queryInterface.dropTable({ tableName: 'accounts', schema: 'account' });
  },
};
```

**Chạy migration:**

```powershell
cd server
npx sequelize-cli db:migrate
```

**Rollback nếu có lỗi:**

```powershell
npx sequelize-cli db:migrate:undo:all
```

---

### Bước 11: Kiểm Tra Kết Quả

**Trong pgAdmin:**
1. Expand `matching_social_network → Schemas → account → Tables`
2. Bạn thấy danh sách bảng: `accounts`, `users`, `user_profiles`, ...
3. Click chuột phải vào bảng → **View/Edit Data** để xem cột

**Bằng SQL (chạy trong Query Tool):**

```sql
-- Kiểm tra tất cả bảng đã tạo theo schema
SELECT table_schema, table_name, table_type
FROM information_schema.tables
WHERE table_schema IN (
  'account', 'auth', 'friend', 'content', 'dating',
  'conversation', 'notification', 'advertisement', 'ai_data'
)
ORDER BY table_schema, table_name;

-- Kiểm tra pgcrypto
SELECT gen_random_uuid();
```

**Tạo ERD diagram trong pgAdmin (đưa vào báo cáo đồ án):**
1. Click chuột phải vào database `matching_social_network`
2. Chọn **Generate ERD**
3. Xuất ra ảnh PNG để đưa vào báo cáo

---

### Các lệnh Docker hữu ích

```powershell
# Khởi động PostgreSQL
docker compose up -d postgres

# Dừng PostgreSQL (dữ liệu vẫn còn)
docker compose stop postgres

# Xem log real-time
docker compose logs -f postgres

# Vào psql trực tiếp trong container
docker exec -it msn_postgres psql -U postgres -d matching_social_network

# Xóa hoàn toàn (kể cả dữ liệu) — cẩn thận!
docker compose down -v
```

---

## Tóm Tắt Workflow

```
[1] Cài Docker Desktop
        ↓
[2] Tạo docker-compose.yml tại thư mục gốc dự án
        ↓
[3] docker compose up -d postgres  →  PostgreSQL chạy trong Docker
        ↓
[4] Cài pgAdmin 4 → kết nối tới localhost:5432
        ↓
[5] Chạy SQL: CREATE EXTENSION pgcrypto;
        ↓
[6] Chạy SQL: CREATE SCHEMA cho 9 services
        ↓
[7] Tạo DB users riêng cho từng service (hoặc dùng chung postgres)
        ↓
[8] npm install sequelize pg pg-hstore sequelize-cli
        ↓
[9] Cấu hình db.js + .env cho từng service (schema: 'account', ...)
        ↓
[10] Viết file migration → npx sequelize-cli db:migrate
        ↓
[11] Kiểm tra trong pgAdmin + Generate ERD
```

---

> **Những điều cần nhớ:**
> - PostgreSQL chạy trong **Docker** → không cài trực tiếp lên máy
> - **pgAdmin** cài trên máy local → dùng để xem cấu trúc DB, viết SQL, generate ERD
> - Thứ tự migration: `account` → `auth` → `friend` → `content` → `dating` → `conversation` → `notification` → `advertisement` → `ai_data`
> - Không sửa file migration đã chạy thành công — tạo file migration mới nếu cần thay đổi
> - File `.env` **không** được commit lên Git
> - Dùng `gen_random_uuid()` để tận dụng pgcrypto
> - Khi query cross-schema, dùng tên đầy đủ: `account.users`, `dating.dating_profiles`, ...
> - Để reset DB về trạng thái ban đầu: `docker compose down -v` rồi `docker compose up -d postgres`
