# ⚙️ PHASE 9: SETTINGS & ADVANCED

> Xây dựng các chức năng cài đặt tài khoản, quản lý phiên đăng nhập, AI data consent, và stress test

---

## 📌 TỔNG QUAN

Phase này hoàn thiện các chức năng còn lại:
- Cài đặt tài khoản (đổi mật khẩu, riêng tư) — đã có ở Phase 2, phase này bổ sung giao diện quản lý tập trung
- Quản lý phiên đăng nhập (xem/thu hồi sessions)
- Xác thực tài khoản (verification status)
- Cung cấp dữ liệu cho AI (data consent)
- Stress Test (load testing)

### Database tables liên quan

| Schema | Table | Mục đích |
|---|---|---|
| `account` | `accounts` | Trạng thái tài khoản, email verified |
| `account` | `user_profiles` | Privacy level |
| `account` | `user_verifications` | Token xác thực |
| `auth` | `refresh_tokens` | Phiên đăng nhập (device_info, ip_address) |
| `ai_data` | `user_behavior_logs` | Dữ liệu hành vi người dùng |
| `ai_data` | `trust_scores` | Điểm tin cậy |

### Cấu trúc

Các tính năng này chủ yếu mở rộng từ module `account` và `auth` đã có:

```
modules/
├── account/
│   ├── controllers/
│   │   └── settings.controller.js    ← MỚI
│   ├── services/
│   │   └── settings.service.js       ← MỚI
│   └── routes/
│       └── settings.routes.js        ← MỚI
└── ai_data/
    ├── controllers/
    │   └── aiConsent.controller.js    ← MỚI
    ├── services/
    │   └── aiConsent.service.js       ← MỚI
    └── routes/
        └── aiConsent.routes.js        ← MỚI
```

---

## 📦 BƯỚC 9.1: TRANG CÀI ĐẶT TÀI KHOẢN (SETTINGS HUB)

### Mục tiêu
Tạo một API endpoint tổng hợp để frontend hiển thị trang cài đặt, gom toàn bộ thông tin settings của user.

### API Endpoint - Lấy tất cả settings

```
GET /api/v1/settings
```

### Response (200 OK)

```json
{
  "success": true,
  "data": {
    "account": {
      "account_id": "uuid",
      "username": "johndoe",
      "email": "john@example.com",
      "is_email_verified": true,
      "is_active": true,
      "created_at": "2026-01-01T..."
    },
    "privacy": {
      "privacy_level": "PUBLIC"
    },
    "notification_settings": {
      "push_enabled": true,
      "email_enabled": false,
      "friend_requests": true,
      "messages": true,
      "post_likes": true,
      "post_comments": true,
      "dating_matches": true
    },
    "sessions": {
      "active_count": 3,
      "current_session": {
        "device_info": "Mozilla/5.0 ...",
        "ip_address": "192.168.1.1",
        "created_at": "2026-10-13T..."
      }
    },
    "ai_data_consent": {
      "is_consented": true,
      "consented_at": "2026-05-01T..."
    },
    "dating": {
      "is_active": true
    },
    "blocked_users_count": 2
  }
}
```

### Business Logic (settings.service.js)

```javascript
const getSettings = async (userId, accountId) => {
  const [account, profile, notifSettings, sessions, aiConsent, datingProfile, blockedCount] =
    await Promise.all([
      Account.findByPk(accountId, {
        attributes: ['account_id', 'username', 'email', 'is_email_verified', 'is_active', 'created_at'],
      }),
      UserProfile.findOne({
        where: { user_id: userId },
        attributes: ['privacy_level'],
      }),
      UserNotificationSetting.findOne({
        where: { user_id: userId },
      }),
      RefreshToken.findAndCountAll({
        where: { account_id: accountId, is_revoked: false, expires_at: { [Op.gt]: new Date() } },
        attributes: ['token_id', 'device_info', 'ip_address', 'created_at'],
        order: [['created_at', 'DESC']],
      }),
      // AI consent - sẽ tạo bảng hoặc dùng metadata
      getUserAiConsent(userId),
      DatingProfile.findOne({
        where: { user_id: userId },
        attributes: ['is_active'],
      }),
      UserBlock.count({ where: { blocker_id: userId } }),
    ]);

  return {
    account,
    privacy: profile,
    notification_settings: notifSettings,
    sessions: {
      active_count: sessions.count,
      current_session: sessions.rows[0] || null,
    },
    ai_data_consent: aiConsent,
    dating: datingProfile,
    blocked_users_count: blockedCount,
  };
};
```

---

## 📦 BƯỚC 9.2: QUẢN LÝ PHIÊN ĐĂNG NHẬP (SESSION MANAGEMENT)

### API Endpoint - Danh sách phiên đăng nhập

```
GET /api/v1/settings/sessions
```

### Response (200 OK)

```json
{
  "success": true,
  "data": [
    {
      "token_id": "uuid",
      "device_info": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120",
      "ip_address": "192.168.1.1",
      "is_current": true,
      "created_at": "2026-10-13T08:00:00Z",
      "expires_at": "2026-10-20T08:00:00Z"
    },
    {
      "token_id": "uuid",
      "device_info": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604.1",
      "ip_address": "10.0.0.5",
      "is_current": false,
      "created_at": "2026-10-10T12:00:00Z",
      "expires_at": "2026-10-17T12:00:00Z"
    }
  ]
}
```

### Business Logic

```javascript
const getSessions = async (accountId, currentRefreshToken) => {
  const sessions = await RefreshToken.findAll({
    where: {
      account_id: accountId,
      is_revoked: false,
      expires_at: { [Op.gt]: new Date() },
    },
    attributes: ['token_id', 'device_info', 'ip_address', 'created_at', 'expires_at', 'token_hash'],
    order: [['created_at', 'DESC']],
  });

  // Đánh dấu session hiện tại
  return sessions.map((session) => {
    const isCurrent = currentRefreshToken
      ? bcrypt.compareSync(currentRefreshToken, session.token_hash)
      : false;
    return {
      token_id: session.token_id,
      device_info: parseDeviceInfo(session.device_info), // Parse user-agent thành tên dễ đọc
      ip_address: session.ip_address,
      is_current: isCurrent,
      created_at: session.created_at,
      expires_at: session.expires_at,
    };
  });
};
```

### Helper: Parse Device Info

```javascript
/**
 * Parse User-Agent string thành tên thiết bị dễ đọc
 * @param {string} userAgent - User-Agent header
 * @returns {Object} { device, browser, os }
 */
const parseDeviceInfo = (userAgent) => {
  if (!userAgent) return { device: 'Unknown', browser: 'Unknown', os: 'Unknown' };

  let device = 'Desktop';
  let browser = 'Unknown';
  let os = 'Unknown';

  // Detect OS
  if (userAgent.includes('Windows')) os = 'Windows';
  else if (userAgent.includes('Mac OS')) os = 'macOS';
  else if (userAgent.includes('Linux')) os = 'Linux';
  else if (userAgent.includes('Android')) { os = 'Android'; device = 'Mobile'; }
  else if (userAgent.includes('iPhone') || userAgent.includes('iPad')) { os = 'iOS'; device = 'Mobile'; }

  // Detect Browser
  if (userAgent.includes('Chrome') && !userAgent.includes('Edg')) browser = 'Chrome';
  else if (userAgent.includes('Firefox')) browser = 'Firefox';
  else if (userAgent.includes('Safari') && !userAgent.includes('Chrome')) browser = 'Safari';
  else if (userAgent.includes('Edg')) browser = 'Edge';

  return { device, browser, os };
};
```

### API Endpoint - Thu hồi 1 phiên đăng nhập

```
DELETE /api/v1/settings/sessions/:tokenId
```

### Business Logic

```javascript
const revokeSession = async (accountId, tokenId, currentRefreshToken) => {
  const session = await RefreshToken.findOne({
    where: { token_id: tokenId, account_id: accountId },
  });

  if (!session) throw ApiError.notFound('Không tìm thấy phiên đăng nhập');

  // Không cho thu hồi phiên hiện tại (phải dùng logout)
  if (currentRefreshToken) {
    const isCurrent = await bcrypt.compare(currentRefreshToken, session.token_hash);
    if (isCurrent) {
      throw ApiError.badRequest('Không thể thu hồi phiên hiện tại. Vui lòng sử dụng đăng xuất.');
    }
  }

  await session.update({ is_revoked: true });
};
```

### API Endpoint - Thu hồi tất cả phiên (trừ phiên hiện tại)

```
DELETE /api/v1/settings/sessions
```

### Business Logic

```javascript
const revokeAllOtherSessions = async (accountId, currentRefreshToken) => {
  const sessions = await RefreshToken.findAll({
    where: {
      account_id: accountId,
      is_revoked: false,
      expires_at: { [Op.gt]: new Date() },
    },
  });

  for (const session of sessions) {
    const isCurrent = currentRefreshToken
      ? await bcrypt.compare(currentRefreshToken, session.token_hash)
      : false;
    if (!isCurrent) {
      await session.update({ is_revoked: true });
    }
  }
};
```

---

## 📦 BƯỚC 9.3: XÁC THỰC TÀI KHOẢN (VERIFICATION STATUS)

### API Endpoint - Kiểm tra trạng thái xác thực

```
GET /api/v1/settings/verification
```

### Response (200 OK)

```json
{
  "success": true,
  "data": {
    "is_email_verified": true,
    "email": "john@example.com",
    "verified_at": "2026-01-02T...",
    "trust_score": {
      "score": 95.5,
      "level": "HIGH"
    }
  }
}
```

### Business Logic

```javascript
const getVerificationStatus = async (accountId, userId) => {
  const account = await Account.findByPk(accountId, {
    attributes: ['is_email_verified', 'email'],
  });

  // Lấy trust score (nếu có)
  const trustScore = await TrustScore.findOne({
    where: { user_id: userId },
    attributes: ['score', 'level'],
  });

  // Lấy thời điểm verify (từ verification record đã dùng)
  const verificationRecord = await UserVerification.findOne({
    where: {
      account_id: accountId,
      type: 'EMAIL',
      is_used: true,
    },
    attributes: ['updated_at'],
    order: [['updated_at', 'DESC']],
  });

  return {
    is_email_verified: account.is_email_verified,
    email: account.email,
    verified_at: verificationRecord?.updated_at || null,
    trust_score: trustScore || { score: 100, level: 'HIGH' },
  };
};
```

### API Endpoint - Gửi lại email xác thực

```
POST /api/v1/settings/verification/resend
```

Đã triển khai ở Phase 2 (`POST /api/v1/auth/resend-verification`), route này có thể redirect hoặc gọi lại cùng service.

---

## 📦 BƯỚC 9.4: CUNG CẤP DỮ LIỆU CHO AI (AI DATA CONSENT)

### Khái niệm
Cho phép user **đồng ý/từ chối** cho hệ thống AI sử dụng dữ liệu của họ (bài viết, hành vi, sở thích) để cải thiện gợi ý (recommendation, dating matching,...).

### Cách triển khai

Vì chưa có bảng riêng cho consent, có 2 cách:

**Cách 1**: Thêm cột `ai_data_consent` vào bảng `user_profiles` (cần migration mới)

```javascript
// Migration mới
await queryInterface.addColumn(
  { tableName: 'user_profiles', schema: 'account' },
  'ai_data_consent',
  { type: Sequelize.BOOLEAN, defaultValue: false }
);
await queryInterface.addColumn(
  { tableName: 'user_profiles', schema: 'account' },
  'ai_consent_updated_at',
  { type: Sequelize.DATE, allowNull: true }
);
```

**Cách 2**: Dùng bảng `user_behavior_logs` để lưu consent event (không cần migration)

```javascript
// Lưu consent event
await UserBehaviorLog.create({
  user_id: userId,
  action: 'AI_DATA_CONSENT',
  entity_type: 'SETTING',
  entity_id: userId,
  metadata: { consented: true, consented_at: new Date() },
});
```

### API Endpoint - Lấy trạng thái consent

```
GET /api/v1/settings/ai-consent
```

### Response (200 OK)

```json
{
  "success": true,
  "data": {
    "is_consented": true,
    "consented_at": "2026-05-01T...",
    "data_usage_info": {
      "post_data": "Nội dung bài viết được sử dụng để cải thiện gợi ý",
      "behavior_data": "Hành vi sử dụng app được phân tích ẩn danh",
      "dating_data": "Sở thích hẹn hò được sử dụng để cải thiện matching"
    }
  }
}
```

### API Endpoint - Cập nhật consent

```
PUT /api/v1/settings/ai-consent
```

**Request Body:**
```json
{
  "is_consented": true
}
```

### Business Logic

```javascript
const updateAiConsent = async (userId, isConsented) => {
  // Cách 1: Nếu dùng cột trong user_profiles
  await UserProfile.update(
    {
      ai_data_consent: isConsented,
      ai_consent_updated_at: new Date(),
    },
    { where: { user_id: userId } }
  );

  // Log sự kiện
  await UserBehaviorLog.create({
    user_id: userId,
    action: isConsented ? 'AI_DATA_CONSENT_GRANTED' : 'AI_DATA_CONSENT_REVOKED',
    entity_type: 'SETTING',
    entity_id: userId,
    metadata: { timestamp: new Date() },
  });

  // Nếu user revoke consent -> xóa dữ liệu AI liên quan
  if (!isConsented) {
    await cleanupAiData(userId);
  }
};

const cleanupAiData = async (userId) => {
  // Xóa recommendation cache
  await RecommendationCache.destroy({ where: { user_id: userId } });
  // Xóa recommendation logs
  await RecommendationLog.destroy({ where: { user_id: userId } });
  // Xóa behavior logs (optional - tùy chính sách)
  // await UserBehaviorLog.destroy({ where: { user_id: userId } });
};
```

---

## 📦 BƯỚC 9.5: STRESS TEST

### Mục tiêu
Thực hiện load testing để đảm bảo backend xử lý được lượng request lớn, đặc biệt với các tính năng lazy fetching.

### Công cụ khuyến nghị

| Công cụ | Ưu điểm | Cài đặt |
|---|---|---|
| **Artillery** | Dễ dùng, config YAML, tích hợp tốt với Node.js | `npm install -g artillery` |
| **k6** | Performance cao, viết test bằng JavaScript | Download từ k6.io |
| **autocannon** | Nhẹ, nhanh, dùng cho Node.js | `npm install -g autocannon` |

### Cài đặt Artillery

```bash
npm install --save-dev artillery
```

### Tạo thư mục test

```
server/
└── tests/
    └── stress/
        ├── config.yml           # Cấu hình chung
        ├── auth.stress.yml      # Test auth endpoints
        ├── feed.stress.yml      # Test news feed (lazy fetch)
        ├── message.stress.yml   # Test messaging
        └── search.stress.yml    # Test search
```

### File cấu hình: `tests/stress/config.yml`

```yaml
config:
  target: "http://localhost:3000"
  phases:
    # Phase 1: Warm up (1 phút, 5 users/giây)
    - duration: 60
      arrivalRate: 5
      name: "Warm up"
    # Phase 2: Ramp up (2 phút, tăng từ 5 lên 50 users/giây)
    - duration: 120
      arrivalRate: 5
      rampTo: 50
      name: "Ramp up"
    # Phase 3: Sustained load (3 phút, 50 users/giây)
    - duration: 180
      arrivalRate: 50
      name: "Sustained load"
    # Phase 4: Spike (1 phút, 100 users/giây)
    - duration: 60
      arrivalRate: 100
      name: "Spike test"
  defaults:
    headers:
      Content-Type: "application/json"
```

### Test Auth Endpoints: `tests/stress/auth.stress.yml`

```yaml
config:
  target: "http://localhost:3000"
  phases:
    - duration: 60
      arrivalRate: 10
      name: "Auth load test"

scenarios:
  - name: "Register flow"
    weight: 30
    flow:
      - post:
          url: "/api/v1/auth/register"
          json:
            username: "user_{{ $randomNumber(10000, 99999) }}"
            email: "user{{ $randomNumber(10000, 99999) }}@test.com"
            password: "TestPass123!"
            confirm_password: "TestPass123!"
            full_name: "Test User {{ $randomNumber(1, 1000) }}"
          capture:
            - json: "$.data.account_id"
              as: "accountId"

  - name: "Login flow"
    weight: 70
    flow:
      - post:
          url: "/api/v1/auth/login"
          json:
            email: "test_user_01@example.com"
            password: "TestPass123!"
          capture:
            - json: "$.data.access_token"
              as: "accessToken"
      - get:
          url: "/api/v1/account/me"
          headers:
            Authorization: "Bearer {{ accessToken }}"
```

### Test News Feed (Lazy Fetch): `tests/stress/feed.stress.yml`

```yaml
config:
  target: "http://localhost:3000"
  phases:
    - duration: 120
      arrivalRate: 20
      name: "Feed pagination test"
  defaults:
    headers:
      Content-Type: "application/json"

scenarios:
  - name: "Browse feed with pagination"
    flow:
      # Login trước
      - post:
          url: "/api/v1/auth/login"
          json:
            email: "test_user_01@example.com"
            password: "TestPass123!"
          capture:
            - json: "$.data.access_token"
              as: "accessToken"
      # Lấy trang 1 feed
      - get:
          url: "/api/v1/posts/feed?page=1&limit=10"
          headers:
            Authorization: "Bearer {{ accessToken }}"
      # Lấy trang 2 feed
      - get:
          url: "/api/v1/posts/feed?page=2&limit=10"
          headers:
            Authorization: "Bearer {{ accessToken }}"
      # Lấy trang 3 feed
      - get:
          url: "/api/v1/posts/feed?page=3&limit=10"
          headers:
            Authorization: "Bearer {{ accessToken }}"

  - name: "View post detail + comments"
    flow:
      - post:
          url: "/api/v1/auth/login"
          json:
            email: "test_user_02@example.com"
            password: "TestPass123!"
          capture:
            - json: "$.data.access_token"
              as: "accessToken"
      - get:
          url: "/api/v1/posts/feed?page=1&limit=5"
          headers:
            Authorization: "Bearer {{ accessToken }}"
          capture:
            - json: "$.data[0].post_id"
              as: "postId"
      - get:
          url: "/api/v1/posts/{{ postId }}"
          headers:
            Authorization: "Bearer {{ accessToken }}"
      - get:
          url: "/api/v1/posts/{{ postId }}/comments?page=1&limit=20"
          headers:
            Authorization: "Bearer {{ accessToken }}"
```

### Test Messaging: `tests/stress/message.stress.yml`

```yaml
config:
  target: "http://localhost:3000"
  phases:
    - duration: 120
      arrivalRate: 15
      name: "Message load test"

scenarios:
  - name: "Load conversation list + messages"
    flow:
      - post:
          url: "/api/v1/auth/login"
          json:
            email: "test_user_01@example.com"
            password: "TestPass123!"
          capture:
            - json: "$.data.access_token"
              as: "accessToken"
      - get:
          url: "/api/v1/conversations?page=1&limit=20"
          headers:
            Authorization: "Bearer {{ accessToken }}"
          capture:
            - json: "$.data[0].conversation_id"
              as: "convId"
      - get:
          url: "/api/v1/conversations/{{ convId }}/messages?limit=30"
          headers:
            Authorization: "Bearer {{ accessToken }}"
      # Tải thêm messages cũ
      - get:
          url: "/api/v1/conversations/{{ convId }}/messages?limit=30&cursor=some_cursor"
          headers:
            Authorization: "Bearer {{ accessToken }}"
```

### Test Search: `tests/stress/search.stress.yml`

```yaml
config:
  target: "http://localhost:3000"
  phases:
    - duration: 60
      arrivalRate: 30
      name: "Search load test"

scenarios:
  - name: "Search users"
    weight: 40
    flow:
      - post:
          url: "/api/v1/auth/login"
          json:
            email: "test_user_01@example.com"
            password: "TestPass123!"
          capture:
            - json: "$.data.access_token"
              as: "accessToken"
      - get:
          url: "/api/v1/search/users?q=test&page=1&limit=20"
          headers:
            Authorization: "Bearer {{ accessToken }}"

  - name: "Search posts"
    weight: 30
    flow:
      - post:
          url: "/api/v1/auth/login"
          json:
            email: "test_user_01@example.com"
            password: "TestPass123!"
          capture:
            - json: "$.data.access_token"
              as: "accessToken"
      - get:
          url: "/api/v1/search/posts?q=hello&page=1&limit=10"
          headers:
            Authorization: "Bearer {{ accessToken }}"

  - name: "Search hashtags"
    weight: 30
    flow:
      - post:
          url: "/api/v1/auth/login"
          json:
            email: "test_user_01@example.com"
            password: "TestPass123!"
          capture:
            - json: "$.data.access_token"
              as: "accessToken"
      - get:
          url: "/api/v1/search/hashtags?q=social&limit=10"
          headers:
            Authorization: "Bearer {{ accessToken }}"
```

### Chạy stress test

```bash
# Chạy test riêng lẻ
npx artillery run tests/stress/auth.stress.yml

# Chạy test + xuất report HTML
npx artillery run --output report.json tests/stress/feed.stress.yml
npx artillery report report.json --output report.html

# Chạy quick test với autocannon
npx autocannon -c 50 -d 30 http://localhost:3000/api/health
```

### Thêm script vào `package.json`

```json
{
  "scripts": {
    "test:stress:auth": "artillery run tests/stress/auth.stress.yml",
    "test:stress:feed": "artillery run tests/stress/feed.stress.yml",
    "test:stress:message": "artillery run tests/stress/message.stress.yml",
    "test:stress:search": "artillery run tests/stress/search.stress.yml",
    "test:stress:all": "artillery run tests/stress/config.yml"
  }
}
```

### Metrics cần quan tâm

| Metric | Mục tiêu | Mô tả |
|---|---|---|
| **Response Time (p95)** | < 500ms | 95% requests phải nhanh hơn 500ms |
| **Response Time (p99)** | < 1000ms | 99% requests phải nhanh hơn 1s |
| **Throughput** | > 100 req/s | Số requests xử lý mỗi giây |
| **Error Rate** | < 1% | Tỷ lệ lỗi phải dưới 1% |
| **Concurrent Users** | > 50 | Số users đồng thời |

### Tối ưu nếu không đạt mục tiêu

1. **Database**: Thêm indexes cho các cột thường query
   ```sql
   -- Indexes quan trọng
   CREATE INDEX idx_posts_user_id ON content.posts(user_id);
   CREATE INDEX idx_posts_created_at ON content.posts(created_at DESC);
   CREATE INDEX idx_posts_visibility ON content.posts(visibility);
   CREATE INDEX idx_messages_conversation ON conversation.messages(conversation_id, created_at DESC);
   CREATE INDEX idx_friendships_users ON friend.friendships(user_id_1, user_id_2);
   CREATE INDEX idx_notifications_recipient ON notification.notifications(recipient_id, created_at DESC);
   CREATE INDEX idx_users_fullname ON account.users USING GIN(to_tsvector('simple', full_name));
   ```

2. **Connection Pool**: Tăng pool size trong Sequelize config
3. **Caching**: Thêm Redis cho frequently accessed data (friend list, feed cache)
4. **Query Optimization**: Tối ưu N+1 queries, dùng raw SQL khi cần

---

## 📦 TỔNG HỢP API ENDPOINTS - PHASE 9

### Settings Routes (`/api/v1/settings`)

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| GET | `/` | ✅ | Lấy tất cả settings |
| GET | `/sessions` | ✅ | Danh sách phiên đăng nhập |
| DELETE | `/sessions/:tokenId` | ✅ | Thu hồi 1 phiên |
| DELETE | `/sessions` | ✅ | Thu hồi tất cả (trừ hiện tại) |
| GET | `/verification` | ✅ | Trạng thái xác thực |
| POST | `/verification/resend` | ✅ | Gửi lại email xác thực |
| GET | `/ai-consent` | ✅ | Trạng thái AI data consent |
| PUT | `/ai-consent` | ✅ | Cập nhật AI data consent |

---

## ✅ CHECKLIST PHASE 9

- [ ] Settings hub API trả về đầy đủ thông tin
- [ ] Danh sách phiên đăng nhập hiển thị đúng device info
- [ ] Thu hồi 1 phiên hoạt động (không cho thu hồi phiên hiện tại)
- [ ] Thu hồi tất cả phiên (trừ hiện tại) hoạt động
- [ ] Verification status API hoạt động
- [ ] Gửi lại email xác thực hoạt động
- [ ] AI data consent CRUD hoạt động
- [ ] Cleanup AI data khi revoke consent
- [ ] Artillery stress test config đã tạo
- [ ] Stress test Auth endpoints chạy được
- [ ] Stress test Feed endpoints chạy được
- [ ] Stress test Message endpoints chạy được
- [ ] Stress test Search endpoints chạy được
- [ ] Response time p95 < 500ms
- [ ] Error rate < 1%

---

## 🎯 TỔNG KẾT TOÀN BỘ DỰ ÁN

### Thống kê tổng quan

| Hạng mục | Số lượng |
|---|---|
| **Tổng số API endpoints** | ~75 endpoints |
| **Tổng số database tables** | 54 bảng (9 schemas) |
| **Tổng số modules** | 9 modules + search |
| **Socket.IO events** | ~12 events |
| **Stress test scenarios** | 4 test suites |

### Thứ tự phụ thuộc (phải làm theo thứ tự)

```
Phase 1 → Phase 2 → Phase 3 → Phase 4 → Phase 5
                                   ↓         ↓
                              Phase 6    Phase 7
                                   
              Phase 2 → Phase 8 → Phase 9
```

### Nguyên tắc xuyên suốt

1. **Mỗi endpoint đều cần**: Authentication (trừ auth routes), Validation, Error handling
2. **Block check**: Kiểm tra block status ở MỌI tương tác giữa 2 users
3. **Visibility check**: Kiểm tra privacy_level khi xem content của user khác
4. **Pagination**: Tất cả danh sách phải có lazy fetching
5. **Transaction**: Sử dụng cho các thao tác multi-table
6. **Notification**: Tạo notification cho mọi sự kiện quan trọng
