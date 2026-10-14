# 🔐 PHASE 2: AUTHENTICATION & ACCOUNT

> Xây dựng hệ thống xác thực, đăng ký, đăng nhập, quản lý tài khoản & profile

---

## 📌 TỔNG QUAN

Phase này bao gồm toàn bộ luồng xác thực và quản lý tài khoản:
- Đăng ký tài khoản (Register)
- Xác thực email (Email Verification)
- Đăng nhập (Login + JWT)
- Refresh Token mechanism
- Quên mật khẩu (Forgot Password + OTP)
- Đăng xuất (Logout)
- Đổi mật khẩu (Change Password)
- Quản lý Profile (CRUD)
- Trang cá nhân & Cài đặt riêng tư

### Database tables liên quan

| Schema | Table | Mục đích |
|---|---|---|
| `account` | `accounts` | Thông tin đăng nhập (email, password_hash, role) |
| `account` | `users` | Thông tin cá nhân (full_name, avatar, bio) |
| `account` | `user_profiles` | Thông tin mở rộng (phone, education, interests) |
| `account` | `user_verifications` | Token xác thực email, OTP reset password |
| `account` | `admin_profiles` | Profile riêng cho admin |
| `auth` | `refresh_tokens` | Quản lý phiên đăng nhập |
| `auth` | `oauth_providers` | Đăng nhập qua Google/Facebook (optional) |

### Cấu trúc module cần tạo

```
modules/
├── account/
│   ├── config/
│   ├── models/          (đã tạo ở Phase 1)
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   └── account.controller.js
│   ├── services/
│   │   ├── auth.service.js
│   │   └── account.service.js
│   ├── routes/
│   │   ├── auth.routes.js
│   │   └── account.routes.js
│   ├── validators/
│   │   ├── auth.validator.js
│   │   └── account.validator.js
│   └── helpers/
│       └── token.helper.js
└── auth/
    ├── config/
    └── models/          (đã tạo ở Phase 1)
```

---

## 📦 BƯỚC 2.1: ĐĂNG KÝ TÀI KHOẢN (REGISTER)

### API Endpoint

```
POST /api/v1/auth/register
```

### Request Body

```json
{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "Password123!",
  "confirm_password": "Password123!",
  "full_name": "John Doe"
}
```

### Response (201 Created)

```json
{
  "success": true,
  "message": "Đăng ký thành công. Vui lòng kiểm tra email để xác thực tài khoản.",
  "data": {
    "account_id": "uuid-string",
    "username": "johndoe",
    "email": "john@example.com",
    "is_email_verified": false
  }
}
```

### Business Logic (auth.service.js)

1. **Validate input** (ở validator layer):
   - `username`: 3-50 ký tự, chỉ chứa chữ cái, số, underscore, chưa tồn tại trong DB
   - `email`: format email hợp lệ, chưa tồn tại trong DB
   - `password`: tối thiểu 8 ký tự, chứa ít nhất 1 chữ hoa, 1 chữ thường, 1 số
   - `confirm_password`: khớp với password
   - `full_name`: 2-100 ký tự

2. **Hash password** bằng `bcryptjs` (salt rounds = 12)

3. **Tạo account** trong bảng `account.accounts`:
   ```javascript
   const account = await Account.create({
     username,
     email,
     password_hash: hashedPassword,
     role: 'USER',
     is_email_verified: false,
     is_active: true,
   });
   ```

4. **Tạo user** trong bảng `account.users`:
   ```javascript
   const user = await User.create({
     account_id: account.account_id,
     full_name,
   });
   ```

5. **Tạo user_profile** mặc định:
   ```javascript
   await UserProfile.create({
     user_id: user.user_id,
     privacy_level: 'PUBLIC',
   });
   ```

6. **Tạo verification token** (UUID hoặc crypto random):
   ```javascript
   const token = crypto.randomBytes(32).toString('hex');
   await UserVerification.create({
     account_id: account.account_id,
     type: 'EMAIL',
     token: hashedToken, // hash token trước khi lưu DB
     expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h
   });
   ```

7. **Gửi email xác thực** chứa link với token

8. **Trả response** với thông tin account (không trả password)

### Validation Rules (auth.validator.js)

```javascript
const { body } = require('express-validator');

const registerValidator = [
  body('username')
    .trim()
    .isLength({ min: 3, max: 50 }).withMessage('Username phải từ 3-50 ký tự')
    .matches(/^[a-zA-Z0-9_]+$/).withMessage('Username chỉ chứa chữ cái, số và underscore'),
  body('email')
    .trim()
    .isEmail().withMessage('Email không hợp lệ')
    .normalizeEmail(),
  body('password')
    .isLength({ min: 8 }).withMessage('Mật khẩu tối thiểu 8 ký tự')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Mật khẩu phải chứa chữ hoa, chữ thường và số'),
  body('confirm_password')
    .custom((value, { req }) => value === req.body.password).withMessage('Mật khẩu xác nhận không khớp'),
  body('full_name')
    .trim()
    .isLength({ min: 2, max: 100 }).withMessage('Họ tên phải từ 2-100 ký tự'),
];
```

### Lưu ý quan trọng
- Toàn bộ quá trình tạo account + user + profile nên được **wrap trong transaction** để đảm bảo data consistency
- Nếu bất kỳ bước nào fail, rollback toàn bộ

```javascript
const transaction = await sequelize.transaction();
try {
  // Tạo account, user, profile...
  await transaction.commit();
} catch (error) {
  await transaction.rollback();
  throw error;
}
```

---

## 📦 BƯỚC 2.2: XÁC THỰC EMAIL (EMAIL VERIFICATION)

### API Endpoint

```
GET /api/v1/auth/verify-email?token=<verification_token>
```

### Response (200 OK)

```json
{
  "success": true,
  "message": "Email đã được xác thực thành công."
}
```

### Business Logic

1. **Hash token từ query params** (vì trong DB lưu hash của token)
2. **Tìm verification record** trong bảng `user_verifications`:
   ```javascript
   const verification = await UserVerification.findOne({
     where: {
       token: hashedToken,
       type: 'EMAIL',
       is_used: false,
       expires_at: { [Op.gt]: new Date() }, // Chưa hết hạn
     },
   });
   ```
3. **Nếu không tìm thấy**: Trả lỗi 400 "Token không hợp lệ hoặc đã hết hạn"
4. **Cập nhật account**: Set `is_email_verified = true`
5. **Đánh dấu token đã dùng**: Set `is_used = true`

### API Gửi lại email xác thực

```
POST /api/v1/auth/resend-verification
```

**Request Body:**
```json
{
  "email": "john@example.com"
}
```

**Business Logic:**
1. Tìm account theo email
2. Kiểm tra nếu đã verified -> trả lỗi
3. Xóa các verification token cũ (type = EMAIL)
4. Tạo token mới + gửi email

---

## 📦 BƯỚC 2.3: ĐĂNG NHẬP (LOGIN)

### API Endpoint

```
POST /api/v1/auth/login
```

### Request Body

```json
{
  "email": "john@example.com",
  "password": "Password123!"
}
```

### Response (200 OK)

```json
{
  "success": true,
  "message": "Đăng nhập thành công.",
  "data": {
    "account": {
      "account_id": "uuid",
      "username": "johndoe",
      "email": "john@example.com",
      "role": "USER"
    },
    "user": {
      "user_id": "uuid",
      "full_name": "John Doe",
      "avatar_url": null
    },
    "access_token": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```

> **Lưu ý:** Refresh token được gửi qua **HTTP-only cookie**, KHÔNG nằm trong response body.

### Business Logic

1. **Validate input**:
   - `email`: required, format email
   - `password`: required

2. **Tìm account** theo email:
   ```javascript
   const account = await Account.findOne({
     where: { email },
     include: [{ model: User, as: 'user' }],
   });
   ```

3. **Kiểm tra account tồn tại** -> Nếu không: lỗi 401 "Email hoặc mật khẩu không đúng"

4. **Kiểm tra is_active** -> Nếu false: lỗi 403 "Tài khoản đã bị vô hiệu hóa"

5. **So sánh password** với `bcryptjs`:
   ```javascript
   const isMatch = await bcrypt.compare(password, account.password_hash);
   ```

6. **Kiểm tra email verified** -> Nếu chưa: lỗi 403 "Vui lòng xác thực email trước khi đăng nhập" (tùy yêu cầu, có thể cho phép đăng nhập nhưng hạn chế quyền)

7. **Tạo Access Token** (JWT, thời hạn ngắn: 15 phút):
   ```javascript
   const accessToken = jwt.sign(
     { accountId: account.account_id, userId: user.user_id, role: account.role },
     process.env.JWT_ACCESS_SECRET,
     { expiresIn: process.env.JWT_ACCESS_EXPIRES_IN }
   );
   ```

8. **Tạo Refresh Token** (JWT, thời hạn dài: 7 ngày):
   ```javascript
   const refreshToken = jwt.sign(
     { accountId: account.account_id },
     process.env.JWT_REFRESH_SECRET,
     { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN }
   );
   ```

9. **Lưu Refresh Token** vào DB (hash trước khi lưu):
   ```javascript
   await RefreshToken.create({
     account_id: account.account_id,
     token_hash: await bcrypt.hash(refreshToken, 10),
     device_info: req.headers['user-agent'],
     ip_address: req.ip,
     expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
   });
   ```

10. **Set refresh token vào cookie**:
    ```javascript
    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 ngày
    });
    ```

11. **Trả response** với access_token + user info

### Token Helper (helpers/token.helper.js)

```javascript
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const generateAccessToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_ACCESS_SECRET, {
    expiresIn: process.env.JWT_ACCESS_EXPIRES_IN,
  });
};

const generateRefreshToken = (payload) => {
  return jwt.sign(payload, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN,
  });
};

const hashToken = (token) => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

const generateOTP = (length = 6) => {
  return crypto.randomInt(10 ** (length - 1), 10 ** length).toString();
};

module.exports = { generateAccessToken, generateRefreshToken, hashToken, generateOTP };
```

---

## 📦 BƯỚC 2.4: REFRESH TOKEN

### API Endpoint

```
POST /api/v1/auth/refresh-token
```

### Request
- Refresh token được lấy từ **HTTP-only cookie** (tự động gửi kèm request)

### Response (200 OK)

```json
{
  "success": true,
  "message": "Token đã được làm mới.",
  "data": {
    "access_token": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```

### Business Logic

1. **Lấy refresh token từ cookie**: `req.cookies.refreshToken`
2. **Verify refresh token** (JWT verify)
3. **Tìm refresh token trong DB** (so sánh hash):
   ```javascript
   const storedTokens = await RefreshToken.findAll({
     where: {
       account_id: decoded.accountId,
       is_revoked: false,
       expires_at: { [Op.gt]: new Date() },
     },
   });
   // So sánh hash với từng token
   const validToken = null;
   for (const stored of storedTokens) {
     if (await bcrypt.compare(refreshToken, stored.token_hash)) {
       validToken = stored;
       break;
     }
   }
   ```
4. **Nếu không tìm thấy**: Revoke tất cả tokens của user (có thể bị đánh cắp) -> lỗi 401
5. **Tạo access token mới**
6. **(Optional) Rotate refresh token**: Tạo refresh token mới, revoke cái cũ
7. **Trả response** với access_token mới

---

## 📦 BƯỚC 2.5: QUÊN MẬT KHẨU (FORGOT PASSWORD)

### API Endpoints

#### Bước 1: Gửi OTP

```
POST /api/v1/auth/forgot-password
```

**Request Body:**
```json
{
  "email": "john@example.com"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Mã OTP đã được gửi đến email của bạn."
}
```

**Business Logic:**
1. Tìm account theo email
2. Nếu không tồn tại: **vẫn trả 200** (không leak thông tin email có tồn tại)
3. Xóa các OTP cũ (type = PASSWORD_RESET)
4. Tạo OTP 6 chữ số + lưu hash vào `user_verifications`:
   ```javascript
   const otp = generateOTP(6);
   await UserVerification.create({
     account_id: account.account_id,
     type: 'PASSWORD_RESET',
     token: hashToken(otp),
     expires_at: new Date(Date.now() + 15 * 60 * 1000), // 15 phút
   });
   ```
5. Gửi email chứa OTP

#### Bước 2: Verify OTP

```
POST /api/v1/auth/verify-otp
```

**Request Body:**
```json
{
  "email": "john@example.com",
  "otp": "123456"
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "OTP hợp lệ.",
  "data": {
    "reset_token": "temporary-reset-token-uuid"
  }
}
```

**Business Logic:**
1. Tìm account theo email
2. Tìm verification record với `token = hash(otp)`, `type = PASSWORD_RESET`, chưa hết hạn
3. Nếu valid: Tạo reset_token tạm thời (dùng cho bước 3)
4. Đánh dấu OTP đã dùng

#### Bước 3: Đặt lại mật khẩu

```
POST /api/v1/auth/reset-password
```

**Request Body:**
```json
{
  "reset_token": "temporary-reset-token-uuid",
  "new_password": "NewPassword123!",
  "confirm_password": "NewPassword123!"
}
```

**Business Logic:**
1. Verify reset_token
2. Hash new_password
3. Cập nhật `password_hash` trong account
4. **Revoke tất cả refresh tokens** (đăng xuất khỏi mọi thiết bị)
5. Xóa reset_token

---

## 📦 BƯỚC 2.6: ĐĂNG XUẤT (LOGOUT)

### API Endpoint

```
POST /api/v1/auth/logout
```

**Headers:** `Authorization: Bearer <access_token>`

### Response (200 OK)

```json
{
  "success": true,
  "message": "Đăng xuất thành công."
}
```

### Business Logic

1. **Lấy refresh token từ cookie**
2. **Revoke refresh token** trong DB (set `is_revoked = true`)
3. **Xóa cookie**:
   ```javascript
   res.clearCookie('refreshToken', {
     httpOnly: true,
     secure: process.env.NODE_ENV === 'production',
     sameSite: 'strict',
   });
   ```

### API Đăng xuất tất cả thiết bị

```
POST /api/v1/auth/logout-all
```

**Business Logic:**
- Revoke tất cả refresh tokens của account
- Xóa cookie hiện tại

---

## 📦 BƯỚC 2.7: ĐỔI MẬT KHẨU

### API Endpoint

```
PUT /api/v1/auth/change-password
```

**Headers:** `Authorization: Bearer <access_token>`

### Request Body

```json
{
  "current_password": "OldPassword123!",
  "new_password": "NewPassword456!",
  "confirm_password": "NewPassword456!"
}
```

### Business Logic

1. **Lấy account** từ `req.user.accountId`
2. **Verify current_password** với `bcrypt.compare()`
3. **Kiểm tra new_password !== current_password**
4. **Hash new_password**
5. **Cập nhật password_hash**
6. **(Optional) Revoke các refresh tokens khác** (giữ lại token hiện tại)

---

## 📦 BƯỚC 2.8: QUẢN LÝ PROFILE (CRUD)

### API Endpoints

#### Lấy thông tin profile của mình

```
GET /api/v1/account/me
```

**Headers:** `Authorization: Bearer <access_token>`

**Response:**
```json
{
  "success": true,
  "data": {
    "account": {
      "account_id": "uuid",
      "username": "johndoe",
      "email": "john@example.com",
      "role": "USER",
      "is_email_verified": true
    },
    "user": {
      "user_id": "uuid",
      "full_name": "John Doe",
      "date_of_birth": "1995-01-15",
      "gender": "MALE",
      "avatar_url": "https://...",
      "cover_url": null,
      "bio": "Hello world",
      "location": "Ho Chi Minh",
      "website": null
    },
    "profile": {
      "phone_number": null,
      "relationship_status": null,
      "education": null,
      "work": null,
      "interests": ["coding", "gaming"],
      "privacy_level": "PUBLIC"
    }
  }
}
```

**Business Logic:**
1. Lấy `req.user.accountId`
2. Query account + user + profile (JOIN)
3. Loại bỏ `password_hash` khỏi response

#### Cập nhật thông tin user

```
PUT /api/v1/account/me
```

**Request Body (partial update):**
```json
{
  "full_name": "John Smith Doe",
  "bio": "Updated bio",
  "date_of_birth": "1995-01-15",
  "gender": "MALE",
  "location": "Hanoi",
  "website": "https://johndoe.com"
}
```

**Business Logic:**
1. Lấy `req.user.userId`
2. Update chỉ những fields được gửi trong body
3. Validate từng field

#### Cập nhật avatar

```
PUT /api/v1/account/me/avatar
```

**Request:** `multipart/form-data` với field `avatar` (file)

**Business Logic:**
1. Upload file -> Lưu trữ (local/cloud) -> Lấy URL
2. Cập nhật `avatar_url` trong bảng `users`
3. Trả về URL mới

#### Cập nhật ảnh bìa

```
PUT /api/v1/account/me/cover
```

Tương tự avatar.

#### Cập nhật profile mở rộng

```
PUT /api/v1/account/me/profile
```

**Request Body:**
```json
{
  "phone_number": "0901234567",
  "relationship_status": "Single",
  "education": "HCMUT",
  "work": "Software Engineer at Company X",
  "interests": ["coding", "music", "travel"]
}
```

---

## 📦 BƯỚC 2.9: TRANG CÁ NHÂN & CÀI ĐẶT RIÊNG TƯ

### Xem trang cá nhân của user khác

```
GET /api/v1/account/users/:userId
```

**Business Logic:**
1. Tìm user theo `userId`
2. Kiểm tra `privacy_level`:
   - **PUBLIC**: Trả đầy đủ thông tin
   - **FRIENDS**: Kiểm tra friendship -> Nếu là bạn: trả đầy đủ, nếu không: trả thông tin cơ bản (full_name, avatar, bio)
   - **PRIVATE**: Chỉ trả thông tin tối thiểu (full_name, avatar)
3. Kiểm tra block status: Nếu bị chặn -> trả lỗi 404 "Không tìm thấy người dùng"

### Cập nhật cài đặt riêng tư

```
PUT /api/v1/account/me/privacy
```

**Request Body:**
```json
{
  "privacy_level": "FRIENDS"
}
```

**Validation:** Chỉ chấp nhận `PUBLIC`, `FRIENDS`, `PRIVATE`

---

## 📦 TỔNG HỢP API ENDPOINTS - PHASE 2

### Auth Routes (`/api/v1/auth`)

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| POST | `/register` | ❌ | Đăng ký tài khoản |
| GET | `/verify-email` | ❌ | Xác thực email qua token |
| POST | `/resend-verification` | ❌ | Gửi lại email xác thực |
| POST | `/login` | ❌ | Đăng nhập |
| POST | `/refresh-token` | ❌* | Làm mới access token |
| POST | `/forgot-password` | ❌ | Gửi OTP reset password |
| POST | `/verify-otp` | ❌ | Xác thực OTP |
| POST | `/reset-password` | ❌ | Đặt lại mật khẩu |
| POST | `/logout` | ✅ | Đăng xuất |
| POST | `/logout-all` | ✅ | Đăng xuất tất cả thiết bị |
| PUT | `/change-password` | ✅ | Đổi mật khẩu |

> *Refresh token endpoint không cần access token, nhưng cần refresh token từ cookie

### Account Routes (`/api/v1/account`)

| Method | Endpoint | Auth? | Mô tả |
|---|---|---|---|
| GET | `/me` | ✅ | Lấy thông tin cá nhân |
| PUT | `/me` | ✅ | Cập nhật thông tin user |
| PUT | `/me/avatar` | ✅ | Cập nhật avatar |
| PUT | `/me/cover` | ✅ | Cập nhật ảnh bìa |
| PUT | `/me/profile` | ✅ | Cập nhật profile mở rộng |
| PUT | `/me/privacy` | ✅ | Cập nhật cài đặt riêng tư |
| GET | `/users/:userId` | ✅ | Xem trang cá nhân user khác |

---

## ✅ CHECKLIST PHASE 2

- [ ] Register API hoạt động, tạo đủ account + user + profile
- [ ] Email verification gửi đúng email, verify thành công
- [ ] Login trả đúng access_token + refresh_token cookie
- [ ] Refresh token tạo access_token mới thành công
- [ ] Forgot password flow (gửi OTP -> verify -> reset) hoạt động
- [ ] Logout revoke đúng refresh token
- [ ] Change password validate đúng mật khẩu cũ
- [ ] Profile CRUD hoạt động (get, update, avatar, cover)
- [ ] Privacy level hoạt động đúng khi xem profile người khác
- [ ] Tất cả validation rules hoạt động
- [ ] Transaction được sử dụng cho các thao tác multi-table
- [ ] Error handling đúng format ApiResponse
