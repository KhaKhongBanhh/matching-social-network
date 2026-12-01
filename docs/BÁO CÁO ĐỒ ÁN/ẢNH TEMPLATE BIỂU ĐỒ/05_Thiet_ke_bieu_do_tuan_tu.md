# 5. Thiết kế biểu đồ tuần tự cho từng Use Case trong hệ thống (UC01 – UC24)

> **Tài liệu phục vụ mục 2.4.5 — Báo cáo Đồ án tốt nghiệp**  
> **Đề tài:** Xây dựng hệ thống gợi ý tương thích người dùng dựa trên học máy cho ứng dụng mạng xã hội (Matching Social Network)  
> **Đối chiếu template:** `Thiết kế biểu đồ tuần tự.png` (Visual Paradigm — mô hình **BCE: Actor – Boundary – Control – Entity**, đánh số tự động `1:`, `2:`, ..., thanh kích hoạt màu xanh nhạt, self-call và mũi tên phản hồi nét đứt).

---

## Quy ước chung bám sát template `Thiết kế biểu đồ tuần tự.png`

| Biểu tượng UML (Visual Paradigm / PlantUML) | Vai trò trong dự án thực tế | Ví dụ |
| :--- | :--- | :--- |
| `actor` (Hình người que) | Tác nhân tương tác | `Người dùng (User)`, `Người nhận`, `Quản trị viên (Admin)` |
| `boundary` (Hình tròn có vạch trái `|-O`) | Màn hình / Component ReactJS Frontend | `LoginPage.jsx`, `FeedPage.jsx`, `MessagesPage.jsx`, `DatingPage.jsx` |
| `control` (Hình tròn có mũi tên vòng) | Client Service, API Gateway, Express Controller, Backend Service, Redis, Socket.IO, FileStorage, EmailService, AI Service | `ApiGateway`, `AuthController`, `AuthService`, `Redis`, `Socket.IO` |
| `entity` (Hình tròn có gạch chân `_O_`) | Thực thể dữ liệu (Sequelize Model / Bảng PostgreSQL) | `Account`, `User`, `Post`, `DatingMatch`, `Message`, `Notification` |

> **Phạm vi thực tế trong mã nguồn:** Các biểu đồ **UC01 – UC22** phản ánh trực tiếp tên file React (`.jsx`), Express Controller, Backend Service, Socket.IO Handler và Sequelize Entity thực tế trong repo. Các biểu đồ **UC23 – UC24** và nhánh gọi `AI Matching Service` trong **UC21** được thiết kế đồng bộ với kiến trúc Chương 1–2 và các bảng/model `ai_data` + `account.admin_profiles` đã có sẵn trong CSDL.

---

## Mục lục 24 Biểu đồ Tuần tự

- **Nhóm 1 — Xác thực & Tài khoản:** [UC01](#uc01-đăng-ký-tài-khoản) | [UC02](#uc02-xác-thực-email) | [UC03](#uc03-đăng-nhập-hệ-thống) | [UC04](#uc04-quên-mật-khẩu-và-đặt-lại-mật-khẩu) | [UC05](#uc05-đăng-xuất-và-quản-lý-phiên-đăng-nhập) | [UC06](#uc06-quản-lý-hồ-sơ-cá-nhân-và-quyền-riêng-tư) | [UC07](#uc07-cài-đặt-tài-khoản-và-quyền-dữ-liệu-ai)
- **Nhóm 2 — Bạn bè:** [UC08](#uc08-quản-lý-kết-bạn) | [UC09](#uc09-chặn-và-bỏ-chặn-người-dùng)
- **Nhóm 3 — Nội dung Mạng xã hội:** [UC10](#uc10-xem-bảng-tin-và-chi-tiết-bài-viết) | [UC11](#uc11-quản-lý-bài-viết) | [UC12](#uc12-tương-tác-bài-viết-cảm-xúc-lưu-chia-sẻ) | [UC13](#uc13-quản-lý-bình-luận) | [UC14](#uc14-quản-lý-câu-chuyện-story-24h)
- **Nhóm 4 — Tìm kiếm:** [UC15](#uc15-tìm-kiếm-người-dùng-bài-viết-và-hashtag)
- **Nhóm 5 — Nhắn tin & Cuộc gọi:** [UC16](#uc16-quản-lý-hội-thoại-và-nhóm-chat) | [UC17](#uc17-nhắn-tin-thời-gian-thực) | [UC18](#uc18-gọi-âm-thanh-và-gọi-video-webrtc)
- **Nhóm 6 — Thông báo:** [UC19](#uc19-xem-và-quản-lý-thông-báo-thời-gian-thực)
- **Nhóm 7 — Hẹn hò & AI Matching:** [UC20](#uc20-quản-lý-hồ-sơ-hẹn-hò-và-bộ-lọc-tiêu-chí) | [UC21](#uc21-xem-gợi-ý-tương-thích-ai-và-tương-tác-vuốt) | [UC22](#uc22-quản-lý-tương-hợp-và-trò-chuyện-hẹn-hò)
- **Nhóm 8 — Báo cáo & Quản trị:** [UC23](#uc23-báo-cáo-vi-phạm-và-gửi-khiếu-nại) | [UC24](#uc24-quản-trị-tài-khoản-và-kiểm-duyệt-nội-dung-admin)

---

## UC01: Đăng ký tài khoản

> **API:** `POST /api/v1/auth/register` (Rate limit 5 lần/phút qua API Gateway + Redis)

```plantuml
@startuml SD_UC01_DangKyTaiKhoan
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam sequenceParticipantBorderColor #1F4E79
skinparam sequenceParticipantBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "RegisterPage.jsx" as UI
control "registrationService" as ClientCtrl
control "ApiGateway" as Gateway
control "AuthController" as Ctrl
control "AuthService" as Svc
entity "Account" as Account
entity "User" as UserEntity
entity "UserProfile" as Profile
entity "UserVerification" as Verify
control "EmailService" as Email

activate User
User -> UI : nhập username, email, password, full_name & nhấn Đăng ký
activate UI
UI -> ClientCtrl : register(formData)
activate ClientCtrl
ClientCtrl -> Gateway : POST /api/v1/auth/register
activate Gateway
Gateway -> Gateway : checkAuthRateLimit(ip)
Gateway -> Ctrl : forward request
activate Ctrl
Ctrl -> Ctrl : validate(registerValidator)
Ctrl -> Svc : register(data)
activate Svc

Svc -> Account : findOne(username / email)
activate Account
Account --> Svc : existingAccount
deactivate Account

alt Username hoặc Email đã tồn tại
  Svc --> Ctrl : throw ApiError(409 Conflict)
  Ctrl --> Gateway : 409 Conflict
  Gateway --> ClientCtrl : 409 error
  ClientCtrl --> UI : return error
  UI --> User : hiển thị thông báo trùng tài khoản
else Hợp lệ (chưa tồn tại)
  Svc -> Svc : bcrypt.hash(password, 12)
  Svc -> Account : create({username, email, password_hash, role='USER'})
  activate Account
  Account --> Svc : account
  deactivate Account

  Svc -> UserEntity : create({account_id, full_name})
  activate UserEntity
  UserEntity --> Svc : user
  deactivate UserEntity

  Svc -> Profile : create({user_id, privacy_level='PUBLIC'})
  activate Profile
  Profile --> Svc : profile
  deactivate Profile

  Svc -> Svc : generateRandomToken() & hashToken()
  Svc -> Verify : create({account_id, type='EMAIL', token, expires_at=24h})
  activate Verify
  Verify --> Svc : verification
  deactivate Verify

  Svc ->> Email : sendVerificationEmail(email, token)
  activate Email
  deactivate Email

  Svc --> Ctrl : return {account_id, username, email, is_email_verified: false}
  Ctrl --> Gateway : 201 Created
  Gateway --> ClientCtrl : 201 response
  ClientCtrl --> UI : return success
  UI --> User : hiển thị yêu cầu kiểm tra email xác thực
end

deactivate Svc
deactivate Ctrl
deactivate Gateway
deactivate ClientCtrl
deactivate UI
deactivate User
@enduml
```

---

## UC02: Xác thực email

> **API:** `GET /api/v1/auth/verify-email?token=...` và `POST /api/v1/auth/resend-verification`

```plantuml
@startuml SD_UC02_XacThucEmail
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "VerifyEmailPage.jsx" as UI
control "registrationService" as ClientCtrl
control "AuthController" as Ctrl
control "AuthService" as Svc
entity "UserVerification" as Verify
entity "Account" as Account

activate User
User -> UI : mở liên kết xác thực email (chứa token)
activate UI
UI -> ClientCtrl : verifyEmail(token)
activate ClientCtrl
ClientCtrl -> Ctrl : GET /api/v1/auth/verify-email?token=...
activate Ctrl
Ctrl -> Ctrl : verifyEmail()
Ctrl -> Svc : verifyEmail(token)
activate Svc
Svc -> Svc : hashToken(token)

Svc -> Verify : findOne({token: hashedToken, type='EMAIL', is_used=false, expires_at > now})
activate Verify
Verify --> Svc : verification
deactivate Verify

alt Token không hợp lệ hoặc đã hết hạn
  Svc --> Ctrl : throw ApiError(400 Bad Request)
  Ctrl --> ClientCtrl : 400 error
  ClientCtrl --> UI : return error
  UI --> User : hiển thị lỗi & nút gửi lại email xác thực
else Token hợp lệ
  Svc -> Account : update({is_email_verified: true}, where account_id)
  activate Account
  Account --> Svc : updated
  deactivate Account

  Svc -> Verify : update({is_used: true})
  activate Verify
  Verify --> Svc : updated
  deactivate Verify

  Svc --> Ctrl : return {message: "Email đã được xác thực thành công"}
  Ctrl --> ClientCtrl : 200 OK
  ClientCtrl --> UI : return success
  UI --> User : hiển thị xác thực thành công & nút Đăng nhập
end

deactivate Svc
deactivate Ctrl
deactivate ClientCtrl
deactivate UI
deactivate User
@enduml
```

---

## UC03: Đăng nhập hệ thống

> **API:** `POST /api/v1/auth/login` (dùng chung cho cả `Người dùng` và `Quản trị viên`; mô phỏng sát cấu trúc ảnh template `Thiết kế biểu đồ tuần tự.png`)

```plantuml
@startuml SD_UC03_DangNhapHeThong
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng / Admin" as User
boundary "LoginPage.jsx" as UI
control "AuthProvider" as ClientCtrl
control "ApiGateway" as Gateway
control "Redis" as Redis
control "AuthController" as Ctrl
control "AuthService" as Svc
control "RefreshSessionService" as SessionSvc
entity "Account" as Account
entity "User" as UserEntity
entity "RefreshToken" as Token

activate User
User -> UI : nhập email, password & nhấn Đăng nhập
activate UI
UI -> ClientCtrl : login(email, password)
activate ClientCtrl
ClientCtrl -> ClientCtrl : validateForm()
ClientCtrl -> Gateway : POST /api/v1/auth/login
activate Gateway

Gateway -> Redis : INCR rl:auth:{ip} (max 5/phút)
activate Redis
Redis --> Gateway : currentCount
deactivate Redis

alt Vượt quá giới hạn tần suất (Rate Limit)
  Gateway --> ClientCtrl : 429 Too Many Requests
  ClientCtrl --> UI : return rateLimitError
  UI --> User : hiển thị thông báo tạm khóa 1 phút
else Trong giới hạn cho phép
  Gateway -> Ctrl : forward login request
  activate Ctrl
  Ctrl -> Ctrl : login()
  Ctrl -> Svc : login({email, password}, req, res)
  activate Svc

  Svc -> Account : findOne({email}, include User)
  activate Account
  Account --> Svc : account
  deactivate Account

  Svc -> Svc : check is_active, bcrypt.compare(), is_email_verified

  alt Sai thông tin / bị khóa / chưa xác thực email
    Svc --> Ctrl : throw ApiError(401 / 403)
    Ctrl --> Gateway : 401 / 403 error
    Gateway --> ClientCtrl : error response
    ClientCtrl --> UI : return error
    UI --> User : hiển thị thông báo lỗi đăng nhập
  else Xác thực thành công
    Svc -> SessionSvc : open(account, req)
    activate SessionSvc
    SessionSvc -> Account : findByPk(account_id, LOCK.UPDATE)
    activate Account
    Account --> SessionSvc : lockedAccount
    deactivate Account

    SessionSvc -> UserEntity : findOne({account_id})
    activate UserEntity
    UserEntity --> SessionSvc : user
    deactivate UserEntity

    SessionSvc -> SessionSvc : generateAccessToken() & mintRefreshToken()
    SessionSvc -> Token : create({token_id, account_id, token_hash, device_info, ip_address, expires_at})
    activate Token
    Token --> SessionSvc : savedToken
    deactivate Token
    SessionSvc --> Svc : return {account, user, accessToken, refresh}
    deactivate SessionSvc

    Svc -> Svc : setRefreshCookie(res, refresh) [HttpOnly, SameSite=Strict]
    Svc --> Ctrl : return {account, user, access_token}
    Ctrl --> Gateway : 200 OK + Set-Cookie
    Gateway --> ClientCtrl : 200 OK
    ClientCtrl -> ClientCtrl : saveAccessToken & connectSocketIO()
    ClientCtrl --> UI : return session
    UI --> User : chuyển hướng sang trang chính (/feed hoặc /admin)
  end

  deactivate Svc
  deactivate Ctrl
end

deactivate Gateway
deactivate ClientCtrl
deactivate UI
deactivate User
@enduml
```

---

## UC04: Quên mật khẩu và đặt lại mật khẩu

> **API:** `POST /api/v1/auth/forgot-password` → `POST /api/v1/auth/verify-otp` → `POST /api/v1/auth/reset-password`

```plantuml
@startuml SD_UC04_QuenMatKhau
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "ForgotPasswordPage.jsx" as UI
control "recoveryService" as ClientCtrl
control "AuthController" as Ctrl
control "PasswordRecoveryService" as Svc
entity "Account" as Account
entity "UserVerification" as Verify
control "EmailService" as Email
entity "RefreshToken" as Token

activate User
' === Bước 1: Yêu cầu gửi OTP ===
User -> UI : nhập email & yêu cầu mã OTP
activate UI
UI -> ClientCtrl : sendOtp(email)
activate ClientCtrl
ClientCtrl -> Ctrl : POST /api/v1/auth/forgot-password
activate Ctrl
Ctrl -> Svc : send(email)
activate Svc
Svc -> Account : findOne({email})
activate Account
Account --> Svc : account
deactivate Account
Svc -> Verify : update(is_used=true) các OTP cũ & create(otp1:hash(otp), expires=15p)
activate Verify
Verify --> Svc : savedOtp
deactivate Verify
Svc ->> Email : sendPasswordResetEmail(email, otp)
activate Email
deactivate Email
Svc --> Ctrl : return genericMessage
deactivate Svc
Ctrl --> ClientCtrl : 200 OK
deactivate Ctrl
ClientCtrl --> UI : chuyển bước nhập OTP
deactivate ClientCtrl
UI --> User : hiển thị form nhập mã OTP 6 số

' === Bước 2: Xác thực OTP ===
User -> UI : nhập mã OTP 6 số
UI -> ClientCtrl : verifyOtp(email, otp)
activate ClientCtrl
ClientCtrl -> Ctrl : POST /api/v1/auth/verify-otp
activate Ctrl
Ctrl -> Svc : verify({email, otp})
activate Svc
Svc -> Verify : findOne(PASSWORD_RESET, otp1:%, LOCK.UPDATE)
activate Verify
Verify --> Svc : otpRow
deactivate Verify

alt OTP sai hoặc quá 5 lần thử / hết hạn
  Svc -> Verify : update({attempts: attempts+1, is_used: attempts+1 >= 5})
  activate Verify
  Verify --> Svc : updated
  deactivate Verify
  Svc --> Ctrl : throw ApiError(400 Bad Request)
  Ctrl --> ClientCtrl : 400 error
  ClientCtrl --> UI : return error
  UI --> User : hiển thị lỗi mã OTP không hợp lệ
else OTP hợp lệ
  Svc -> Verify : update({is_used: true}) & create(reset1:hash(resetToken), expires=10p)
  activate Verify
  Verify --> Svc : resetRow
  deactivate Verify
  Svc --> Ctrl : return {reset_token}
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : chuyển bước đặt mật khẩu mới
  deactivate ClientCtrl
  UI --> User : hiển thị form nhập mật khẩu mới

  ' === Bước 3: Đặt lại mật khẩu ===
  User -> UI : nhập new_password & xác nhận
  UI -> ClientCtrl : resetPassword(reset_token, new_password)
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/auth/reset-password
  activate Ctrl
  Ctrl -> Svc : reset({reset_token, new_password})
  activate Svc
  Svc -> Svc : bcrypt.hash(new_password, 12)
  Svc -> Account : update({password_hash}) [trong withSessionLock]
  activate Account
  Account --> Svc : updated
  deactivate Account
  Svc -> Verify : update({is_used: true})
  activate Verify
  Verify --> Svc : updated
  deactivate Verify
  Svc -> Token : update({is_revoked: true}, where account_id)
  activate Token
  Token --> Svc : revokedAllSessions
  deactivate Token
  Svc --> Ctrl : return success
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : return success
  deactivate ClientCtrl
  UI --> User : thông báo đổi mật khẩu thành công & chuyển về /login
end

deactivate UI
deactivate User
@enduml
```

---

## UC05: Đăng xuất và quản lý phiên đăng nhập

> **API:** `POST /api/v1/auth/logout`, `GET /api/v1/settings/sessions`, `DELETE /api/v1/settings/sessions/:tokenId`, `DELETE /api/v1/settings/sessions`

```plantuml
@startuml SD_UC05_DangXuatVaQuanLyPhien
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng / Admin" as User
boundary "UserMenu.jsx / SettingsPage.jsx" as UI
control "settingsService / AuthProvider" as ClientCtrl
control "AuthController / SettingsController" as Ctrl
control "RefreshSessionService" as SessionSvc
entity "Account" as Account
entity "RefreshToken" as Token

activate User
alt Trường hợp 1: Đăng xuất phiên hiện tại
  User -> UI : nhấn Đăng xuất
  activate UI
  UI -> ClientCtrl : logout()
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/auth/logout (Access Token + Cookie refreshToken)
  activate Ctrl
  Ctrl -> SessionSvc : revoke(refreshTokenValue, accountId)
  activate SessionSvc
  SessionSvc -> SessionSvc : verifyRefreshToken(ignoreExpiration=true)
  SessionSvc -> Account : findByPk(accountId, LOCK.UPDATE)
  activate Account
  Account --> SessionSvc : account
  deactivate Account
  SessionSvc -> Token : update({is_revoked: true}, where token_id & account_id)
  activate Token
  Token --> SessionSvc : updated
  deactivate Token
  SessionSvc --> Ctrl : done
  deactivate SessionSvc
  Ctrl -> Ctrl : clearRefreshCookie(res)
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl -> ClientCtrl : clearAccessToken & disconnectSocketIO()
  ClientCtrl --> UI : logged out
  deactivate ClientCtrl
  UI --> User : chuyển hướng về trang /login
  deactivate UI
else Trường hợp 2: Xem và thu hồi phiên trên thiết bị khác
  User -> UI : mở mục Phiên đăng nhập & chọn Thu hồi thiết bị
  activate UI
  UI -> ClientCtrl : getSessions() / revokeSession(tokenId)
  activate ClientCtrl
  ClientCtrl -> Ctrl : DELETE /api/v1/settings/sessions/:tokenId
  activate Ctrl
  Ctrl -> SessionSvc : revokeSession(accountId, tokenId, currentCookie)
  activate SessionSvc
  SessionSvc -> Token : findOne({token_id, account_id, is_revoked: false})
  activate Token
  Token --> SessionSvc : targetSession
  deactivate Token
  SessionSvc -> Token : update({is_revoked: true})
  activate Token
  Token --> SessionSvc : updated
  deactivate Token
  SessionSvc --> Ctrl : return {revoked: true}
  deactivate SessionSvc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : cập nhật danh sách phiên
  deactivate ClientCtrl
  UI --> User : hiển thị danh sách phiên còn hoạt động
  deactivate UI
end
deactivate User
@enduml
```

---

## UC06: Quản lý hồ sơ cá nhân và quyền riêng tư

> **API:** `GET /api/v1/account/me`, `PUT /api/v1/account/me`, `PUT /api/v1/account/me/profile`, `PUT /api/v1/account/me/avatar`, `PUT /api/v1/account/me/cover`, `PUT /api/v1/account/me/privacy`

```plantuml
@startuml SD_UC06_QuanLyHoSoCaNhan
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "MyProfilePage.jsx" as UI
control "profileService" as ClientCtrl
control "AccountController" as Ctrl
control "AccountService" as Svc
control "ProfileMediaService" as MediaSvc
control "FileStorage" as Storage
entity "User" as UserEntity
entity "UserProfile" as Profile

activate User
User -> UI : chỉnh sửa thông tin cá nhân / chọn ảnh đại diện / đổi quyền riêng tư
activate UI
UI -> ClientCtrl : updateProfile / uploadAvatar / updatePrivacy
activate ClientCtrl

alt Cập nhật thông tin cơ bản & mở rộng / Quyền riêng tư
  ClientCtrl -> Ctrl : PUT /api/v1/account/me & PUT /me/profile & PUT /me/privacy
  activate Ctrl
  Ctrl -> Ctrl : validate(accountValidator)
  Ctrl -> Svc : updateUser / updateProfile / updatePrivacy
  activate Svc
  Svc -> UserEntity : findByPk(userId) & update({full_name, date_of_birth, gender, bio, location, website})
  activate UserEntity
  UserEntity --> Svc : updatedUser
  deactivate UserEntity
  Svc -> Profile : findOne({user_id}) & update({phone_number, education, work, interests, privacy_level})
  activate Profile
  Profile --> Svc : updatedProfile
  deactivate Profile
  Svc --> Ctrl : return updatedProfileData
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
else Cập nhật ảnh đại diện (Avatar) hoặc ảnh bìa (Cover)
  ClientCtrl -> Ctrl : PUT /api/v1/account/me/avatar (multipart/form-data)
  activate Ctrl
  Ctrl -> Svc : updateAvatar(userId, file)
  activate Svc
  Svc -> MediaSvc : replace(userId, 'avatar', file)
  activate MediaSvc
  MediaSvc -> MediaSvc : sharp resize & optimize image
  MediaSvc -> Storage : saveFile(processedImage, 'profiles')
  activate Storage
  Storage --> MediaSvc : newUrl
  deactivate Storage
  MediaSvc -> UserEntity : update({avatar_url: newUrl}) [trong transaction]
  activate UserEntity
  UserEntity --> MediaSvc : previousAvatarUrl
  deactivate UserEntity
  MediaSvc -> Storage : deleteFile(previousAvatarUrl)
  activate Storage
  Storage --> MediaSvc : deleted
  deactivate Storage
  MediaSvc --> Svc : return {avatar_url: newUrl}
  deactivate MediaSvc
  Svc --> Ctrl : return result
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
end

ClientCtrl --> UI : cập nhật profileStore
deactivate ClientCtrl
UI --> User : hiển thị hồ sơ cá nhân đã cập nhật
deactivate UI
deactivate User
@enduml
```

---

## UC07: Cài đặt tài khoản và quyền dữ liệu AI

> **API:** `PUT /api/v1/auth/change-password`, `GET /api/v1/settings/ai-consent`, `PUT /api/v1/settings/ai-consent`, `PUT /api/v1/notifications/settings`

```plantuml
@startuml SD_UC07_CaiDatTaiKhoanVaQuyenAI
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "SettingsPage.jsx" as UI
control "settingsService" as ClientCtrl
control "AiConsentController / AuthController" as Ctrl
control "AiConsentService / AuthService" as Svc
entity "UserBehaviorLog" as BehaviorLog
entity "RecommendationCache" as RecCache
entity "RecommendationLog" as RecLog
entity "Account" as Account
entity "RefreshToken" as Token

activate User
alt Trường hợp 1: Bật / Thu hồi quyền cung cấp dữ liệu cho AI (Nghị định 13/2023/NĐ-CP)
  User -> UI : bật hoặc tắt công tắc Đồng ý dữ liệu AI
  activate UI
  UI -> ClientCtrl : updateAiConsent(is_consented)
  activate ClientCtrl
  ClientCtrl -> Ctrl : PUT /api/v1/settings/ai-consent
  activate Ctrl
  Ctrl -> Svc : updateConsent(userId, isConsented)
  activate Svc
  Svc -> BehaviorLog : create({user_id, action: GRANTED/REVOKED, entity_type='SETTING'})
  activate BehaviorLog
  BehaviorLog --> Svc : savedLog
  deactivate BehaviorLog

  alt Người dùng thu hồi đồng ý (is_consented = false)
    Svc -> Svc : cleanupAiData(userId)
    Svc -> RecCache : destroy({where: {user_id}})
    activate RecCache
    RecCache --> Svc : deleted
    deactivate RecCache
    Svc -> RecLog : destroy({where: {user_id}})
    activate RecLog
    RecLog --> Svc : deleted
    deactivate RecLog
  end

  Svc --> Ctrl : return {is_consented, consented_at, data_usage_info}
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : cập nhật trạng thái AI consent
  deactivate ClientCtrl
  UI --> User : hiển thị trạng thái quyền dữ liệu AI
  deactivate UI
else Trường hợp 2: Đổi mật khẩu
  User -> UI : nhập current_password & new_password
  activate UI
  UI -> ClientCtrl : changePassword(data)
  activate ClientCtrl
  ClientCtrl -> Ctrl : PUT /api/v1/auth/change-password
  activate Ctrl
  Ctrl -> Svc : changePassword(data, accountId)
  activate Svc
  Svc -> Account : findByPk(accountId) & bcrypt.compare(current_password)
  activate Account
  Account --> Svc : account
  deactivate Account
  Svc -> Account : update({password_hash: newHash}) [withSessionLock]
  activate Account
  Account --> Svc : updated
  deactivate Account
  Svc -> Token : update({is_revoked: true}, where account_id)
  activate Token
  Token --> Svc : revokedAll
  deactivate Token
  Svc --> Ctrl : return success
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : thông báo thành công
  deactivate ClientCtrl
  UI --> User : yêu cầu đăng nhập lại bằng mật khẩu mới
  deactivate UI
end
deactivate User
@enduml
```

---

## UC08: Quản lý kết bạn

> **API:** `POST /api/v1/friends/requests`, `PUT /api/v1/friends/requests/:requestId/accept`, `PUT /api/v1/friends/requests/:requestId/reject`, `PUT /api/v1/friends/requests/:requestId/cancel`, `DELETE /api/v1/friends/:friendshipId`

```plantuml
@startuml SD_UC08_QuanLyKetBan
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng A" as UserA
boundary "UserProfilePage.jsx / FriendsPage.jsx" as UI
control "friendsService" as ClientCtrl
control "FriendController" as Ctrl
control "FriendService" as Svc
entity "UserBlock" as Block
entity "FriendRequest" as Req
entity "Friendship" as Friend
control "NotificationService" as NotifSvc
control "Socket.IO" as Socket
actor "Người dùng B" as UserB

activate UserA
alt Luồng 1: Gửi lời mời kết bạn
  UserA -> UI : nhấn "Kết bạn" với Người dùng B
  activate UI
  UI -> ClientCtrl : sendFriendRequest(userB_id, message)
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/friends/requests
  activate Ctrl
  Ctrl -> Svc : sendRequest(userA_id, userB_id, message)
  activate Svc
  Svc -> Block : isBlockedEither(userA_id, userB_id)
  activate Block
  Block --> Svc : false
  deactivate Block
  Svc -> Friend : areFriends(userA_id, userB_id)
  activate Friend
  Friend --> Svc : false
  deactivate Friend
  Svc -> Req : create({sender_id: userA_id, receiver_id: userB_id, status: 'PENDING'})
  activate Req
  Req --> Svc : friendRequest
  deactivate Req
  Svc ->> NotifSvc : notify(recipientId=userB, type='FRIEND_REQUEST')
  activate NotifSvc
  NotifSvc ->> Socket : emit('notification:new') tới room user:B
  activate Socket
  Socket -->> UserB : thông báo lời mời kết bạn realtime
  deactivate Socket
  deactivate NotifSvc
  Svc --> Ctrl : return friendRequest
  deactivate Svc
  Ctrl --> ClientCtrl : 201 Created
  deactivate Ctrl
  ClientCtrl --> UI : cập nhật trạng thái "Đã gửi lời mời"
  deactivate ClientCtrl
  UI --> UserA : hiển thị nút "Hủy lời mời"
  deactivate UI

else Luồng 2: Chấp nhận lời mời kết bạn
  UserB -> UI : nhấn "Chấp nhận" lời mời (requestId)
  activate UserB
  activate UI
  UI -> ClientCtrl : acceptFriendRequest(requestId)
  activate ClientCtrl
  ClientCtrl -> Ctrl : PUT /api/v1/friends/requests/:requestId/accept
  activate Ctrl
  Ctrl -> Svc : acceptRequest(requestId, userB_id)
  activate Svc
  Svc -> Req : findByPk(requestId, LOCK.UPDATE) & update({status: 'ACCEPTED'})
  activate Req
  Req --> Svc : acceptedReq
  deactivate Req
  Svc -> Svc : sortPair(userA_id, userB_id) -> [id1, id2]
  Svc -> Friend : create({user_id_1: id1, user_id_2: id2})
  activate Friend
  Friend --> Svc : friendship
  deactivate Friend
  Svc ->> NotifSvc : notify(recipientId=userA, type='FRIEND_ACCEPT')
  activate NotifSvc
  NotifSvc ->> Socket : emit('notification:new') tới room user:A
  activate Socket
  Socket -->> UserA : thông báo đã trở thành bạn bè
  deactivate Socket
  deactivate NotifSvc
  Svc --> Ctrl : return friendship
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : cập nhật danh sách bạn bè
  deactivate ClientCtrl
  UI --> UserB : hiển thị trạng thái "Bạn bè"
  deactivate UI
  deactivate UserB
end
deactivate UserA
@enduml
```

---

## UC09: Chặn và bỏ chặn người dùng

> **API:** `POST /api/v1/friends/block`, `DELETE /api/v1/friends/block/:blockedId`, `GET /api/v1/friends/blocked`

```plantuml
@startuml SD_UC09_ChanVaBoChanNguoiDung
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "UserProfilePage.jsx / SettingsPage.jsx" as UI
control "friendsService" as ClientCtrl
control "FriendController" as Ctrl
control "FriendService" as Svc
entity "UserBlock" as Block
entity "Friendship" as Friend
entity "FriendRequest" as Req
control "Socket.IO" as Socket

activate User
alt Chặn người dùng
  User -> UI : chọn "Chặn người dùng" & xác nhận
  activate UI
  UI -> ClientCtrl : blockUser(targetUserId)
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/friends/block
  activate Ctrl
  Ctrl -> Svc : blockUser(userId, targetUserId)
  activate Svc
  Svc -> Svc : _withPair(userId, targetUserId) [transaction lock]
  Svc -> Block : findOrCreate({blocker_id: userId, blocked_id: targetUserId})
  activate Block
  Block --> Svc : blockRecord
  deactivate Block
  Svc -> Friend : destroy(quan hệ bạn bè giữa 2 user nếu có)
  activate Friend
  Friend --> Svc : destroyed
  deactivate Friend
  Svc -> Req : update({status: 'CANCELLED'}, các lời mời PENDING 2 chiều)
  activate Req
  Req --> Svc : cancelled
  deactivate Req
  Svc ->> Socket : emit access hint (thu hồi quyền xem bài viết / chat realtime)
  activate Socket
  deactivate Socket
  Svc --> Ctrl : return blockRecord
  deactivate Svc
  Ctrl --> ClientCtrl : 201 Created
  deactivate Ctrl
  ClientCtrl --> UI : cập nhật danh sách chặn & ẩn nội dung
  deactivate ClientCtrl
  UI --> User : hiển thị đã chặn người dùng
  deactivate UI
else Bỏ chặn người dùng
  User -> UI : nhấn "Bỏ chặn" trong danh sách bị chặn
  activate UI
  UI -> ClientCtrl : unblockUser(blockedId)
  activate ClientCtrl
  ClientCtrl -> Ctrl : DELETE /api/v1/friends/block/:blockedId
  activate Ctrl
  Ctrl -> Svc : unblockUser(userId, blockedId)
  activate Svc
  Svc -> Block : destroy({where: {blocker_id: userId, blocked_id: blockedId}})
  activate Block
  Block --> Svc : deletedCount
  deactivate Block
  Svc --> Ctrl : return {unblocked: true}
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : xóa khỏi danh sách bị chặn
  deactivate ClientCtrl
  UI --> User : hiển thị đã bỏ chặn
  deactivate UI
end
deactivate User
@enduml
```

---

## UC10: Xem bảng tin và chi tiết bài viết

> **API:** `GET /api/v1/posts/feed?cursor=...&limit=10`, `GET /api/v1/posts/:postId`, `GET /api/v1/posts/saved`

```plantuml
@startuml SD_UC10_XemBangTinVaChiTietBaiViet
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "FeedPage.jsx / PostDetailPage.jsx" as UI
control "feedStore / postService" as ClientCtrl
control "PostController" as Ctrl
control "PostService" as Svc
entity "Friendship" as Friend
entity "UserBlock" as Block
entity "Post" as Post
entity "PostMedia" as Media
entity "PostReaction" as Reaction
entity "SavedPost" as Saved

activate User
User -> UI : mở trang Bảng tin (/feed) hoặc cuộn xem thêm
activate UI
UI -> ClientCtrl : loadFeed(cursor, limit)
activate ClientCtrl
ClientCtrl -> Ctrl : GET /api/v1/posts/feed?cursor=...&limit=10
activate Ctrl
Ctrl -> Svc : getFeed(userId, {cursor, limit})
activate Svc

Svc -> Friend : getFriendIds(userId)
activate Friend
Friend --> Svc : friendIds
deactivate Friend

Svc -> Block : getBlockedUserIds(userId)
activate Block
Block --> Svc : blockedIds
deactivate Block

Svc -> Svc : buildVisiblePostWhere(PUBLIC | FRIENDS của bạn bè | bài của mình, loại blockedIds)
Svc -> Post : findAll(where, order createdAt DESC, limit + 1)
activate Post
Post --> Svc : pagePostIds
deactivate Post

Svc -> Media : findAll(where post_id IN pagePostIds)
activate Media
Media --> Svc : mediaList
deactivate Media

Svc -> Reaction : countByType & findMyReaction(pagePostIds, userId)
activate Reaction
Reaction --> Svc : reactionSummary
deactivate Reaction

Svc -> Saved : findAll(where user_id, post_id IN pagePostIds)
activate Saved
Saved --> Svc : savedFlags
deactivate Saved

Svc -> Svc : enrichPosts(posts, media, reactions, comments_count, is_saved)
Svc --> Ctrl : return {items, meta: {has_next, next_cursor}}
deactivate Svc
Ctrl --> ClientCtrl : 200 OK
deactivate Ctrl
ClientCtrl --> UI : render PostCard[] & đăng ký socket watch reactions
deactivate ClientCtrl
UI --> User : hiển thị danh sách bài viết trên bảng tin
deactivate UI
deactivate User
@enduml
```

---

## UC11: Quản lý bài viết

> **API:** `POST /api/v1/posts`, `PUT /api/v1/posts/:postId`, `DELETE /api/v1/posts/:postId`

```plantuml
@startuml SD_UC11_QuanLyBaiViet
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "PostComposer.jsx / PostEditDialog.jsx" as UI
control "postService" as ClientCtrl
control "PostController" as Ctrl
control "PostService" as Svc
control "FileStorage" as Storage
entity "Post" as Post
entity "PostMedia" as Media
entity "Hashtag" as Hashtag
entity "PostHashtag" as PostHashtag

activate User
alt Luồng 1: Đăng bài viết mới (kèm ảnh/video & hashtag)
  User -> UI : nhập nội dung, chọn quyền riêng tư, chọn ảnh/video & nhấn Đăng
  activate UI
  UI -> ClientCtrl : createPost(FormData)
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/posts (multipart/form-data)
  activate Ctrl
  Ctrl -> Ctrl : multer upload.array('media', MAX_POST_MEDIA) & validate
  Ctrl -> Svc : createPost(userId, {content, visibility}, files)
  activate Svc

  Svc -> Storage : saveFiles(files, 'posts')
  activate Storage
  Storage --> Svc : savedFiles[]
  deactivate Storage

  Svc -> Post : create({user_id, content, visibility}) [trong transaction]
  activate Post
  Post --> Svc : post
  deactivate Post

  opt Có ảnh/video đính kèm
    Svc -> Media : bulkCreate(post_id, url, type, order_index)
    activate Media
    Media --> Svc : savedMedia[]
    deactivate Media
  end

  opt Có #hashtag trong nội dung
    Svc -> Svc : extractHashtags(content)
    Svc -> Hashtag : findOrCreate(name) & increment(post_count)
    activate Hashtag
    Hashtag --> Svc : hashtags[]
    deactivate Hashtag
    Svc -> PostHashtag : findOrCreate(post_id, hashtag_id)
    activate PostHashtag
    PostHashtag --> Svc : links[]
    deactivate PostHashtag
  end

  Svc --> Ctrl : return enrichedPost
  deactivate Svc
  Ctrl --> ClientCtrl : 201 Created
  deactivate Ctrl
  ClientCtrl --> UI : chèn bài viết mới lên đầu bảng tin
  deactivate ClientCtrl
  UI --> User : hiển thị bài viết vừa đăng
  deactivate UI

else Luồng 2: Xóa bài viết (Soft delete)
  User -> UI : chọn "Xóa bài viết" & xác nhận
  activate UI
  UI -> ClientCtrl : deletePost(postId)
  activate ClientCtrl
  ClientCtrl -> Ctrl : DELETE /api/v1/posts/:postId
  activate Ctrl
  Ctrl -> Svc : deletePost(postId, currentUser)
  activate Svc
  Svc -> Post : findOne({post_id, is_deleted: false}, LOCK.UPDATE)
  activate Post
  Post --> Svc : post
  deactivate Post
  Svc -> Svc : kiểm tra quyền (chủ bài viết hoặc ADMIN)
  Svc -> Post : update({is_deleted: true})
  activate Post
  Post --> Svc : updated
  deactivate Post
  Svc -> Hashtag : decrement(post_count) cho các hashtag của bài
  activate Hashtag
  Hashtag --> Svc : decremented
  deactivate Hashtag
  Svc --> Ctrl : return {post_id}
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : gỡ PostCard khỏi danh sách
  deactivate ClientCtrl
  UI --> User : thông báo đã xóa bài viết
  deactivate UI
end
deactivate User
@enduml
```

---

## UC12: Tương tác bài viết (Cảm xúc, Lưu, Chia sẻ)

> **API:** `POST /api/v1/posts/:postId/reactions`, `DELETE /api/v1/posts/:postId/reactions`, `GET /api/v1/posts/:postId/reactions`, `PUT/DELETE /api/v1/posts/:postId/save`, `POST /api/v1/posts/:postId/share` (và đồng bộ cảm xúc realtime qua `postReaction.socket.js`)

```plantuml
@startuml SD_UC12_TuongTacBaiViet
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "PostCard.jsx / PostReactionButton.jsx" as UI
control "feedStore / postService" as ClientCtrl
control "PostController" as Ctrl
control "PostService" as Svc
entity "Post" as Post
entity "PostReaction" as Reaction
entity "SavedPost" as Saved
control "Socket.IO" as Socket
control "NotificationService" as NotifSvc
actor "Tác giả / Người xem khác" as Viewer

activate User
alt Luồng 1: Bày tỏ / Đổi / Gỡ 6 loại cảm xúc (LIKE, LOVE, HAHA, WOW, SAD, ANGRY)
  User -> UI : chọn cảm xúc trên bài viết
  activate UI
  UI -> ClientCtrl : toggleReaction(postId, type)
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/posts/:postId/reactions
  activate Ctrl
  Ctrl -> Svc : toggleReaction(postId, userId, type)
  activate Svc
  Svc -> Post : findOne({post_id, is_deleted: false}, LOCK.UPDATE) & canViewPost()
  activate Post
  Post --> Svc : lockedPost
  deactivate Post
  Svc -> Reaction : findOne({post_id, user_id})
  activate Reaction
  Reaction --> Svc : existing
  deactivate Reaction
  Svc -> Reaction : create / update(type) / destroy (tùy trạng thái cũ)
  activate Reaction
  Reaction --> Svc : updatedSummary
  deactivate Reaction

  Svc ->> Socket : publishPostReactionChange(postId) tới room post_reactions:{postId}
  activate Socket
  Socket -->> Viewer : emit('post_reactions_updated', {post_id}) -> client tự GET lại
  deactivate Socket

  opt Tạo cảm xúc mới (action = CREATED)
    Svc ->> NotifSvc : notify(recipientId=post.user_id, type='POST_LIKE')
    activate NotifSvc
    deactivate NotifSvc
  end

  Svc --> Ctrl : return {action, my_reaction, reactions_count}
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : cập nhật icon/nhãn/tổng cảm xúc
  deactivate ClientCtrl
  UI --> User : hiển thị trạng thái cảm xúc mới
  deactivate UI

else Luồng 2: Lưu / Bỏ lưu bài viết
  User -> UI : nhấn nút "Lưu bài viết" / "Bỏ lưu"
  activate UI
  UI -> ClientCtrl : setSaved(postId, desired)
  activate ClientCtrl
  ClientCtrl -> Ctrl : PUT / DELETE /api/v1/posts/:postId/save
  activate Ctrl
  Ctrl -> Svc : setSaved(postId, userId, desired)
  activate Svc
  Svc -> Saved : create / destroy({post_id, user_id}) [trong transaction]
  activate Saved
  Saved --> Svc : result
  deactivate Saved
  Svc --> Ctrl : return {post_id, is_saved}
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : cập nhật cờ đã lưu & trang /saved
  deactivate ClientCtrl
  UI --> User : hiển thị thông báo đã lưu / bỏ lưu
  deactivate UI
end
deactivate User
@enduml
```

---

## UC13: Quản lý bình luận

> **API:** `POST /api/v1/posts/:postId/comments`, `GET /api/v1/posts/:postId/comments`, `PUT /api/v1/comments/:commentId`, `DELETE /api/v1/comments/:commentId`, `POST /api/v1/comments/:commentId/likes`

```plantuml
@startuml SD_UC13_QuanLyBinhLuan
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "CommentsSection.jsx" as UI
control "commentService" as ClientCtrl
control "PostController / CommentController" as Ctrl
control "CommentService" as Svc
entity "Post" as Post
entity "Comment" as Comment
entity "CommentLike" as CommentLike
control "NotificationService" as NotifSvc

activate User
alt Luồng 1: Viết bình luận mới hoặc trả lời bình luận (reply)
  User -> UI : nhập nội dung bình luận & nhấn Gửi
  activate UI
  UI -> ClientCtrl : createComment(postId, {content, parent_comment_id})
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/posts/:postId/comments
  activate Ctrl
  Ctrl -> Svc : createComment(postId, userId, payload)
  activate Svc
  Svc -> Post : findOne({post_id, is_deleted: false}, LOCK.UPDATE) & canViewPost()
  activate Post
  Post --> Svc : lockedPost
  deactivate Post

  opt Có parent_comment_id (trả lời bình luận)
    Svc -> Comment : findOne({comment_id: parentId, post_id, is_deleted: false})
    activate Comment
    Comment --> Svc : parentComment
    deactivate Comment
  end

  Svc -> Comment : create({post_id, user_id, parent_comment_id, content})
  activate Comment
  Comment --> Svc : createdComment
  deactivate Comment

  Svc ->> NotifSvc : notify(tác giả bài viết / tác giả bình luận cha, type='POST_COMMENT')
  activate NotifSvc
  deactivate NotifSvc

  Svc --> Ctrl : return enrichedComment
  deactivate Svc
  Ctrl --> ClientCtrl : 201 Created
  deactivate Ctrl
  ClientCtrl --> UI : chèn bình luận vào luồng hiển thị
  deactivate ClientCtrl
  UI --> User : hiển thị bình luận mới
  deactivate UI

else Luồng 2: Thích / Bỏ thích bình luận
  User -> UI : nhấn "Thích" bình luận
  activate UI
  UI -> ClientCtrl : toggleCommentLike(commentId)
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/comments/:commentId/likes
  activate Ctrl
  Ctrl -> Svc : toggleLike(commentId, userId)
  activate Svc
  Svc -> CommentLike : findOne({comment_id, user_id}) & create / destroy
  activate CommentLike
  CommentLike --> Svc : likeState
  deactivate CommentLike
  opt Thích mới bình luận
    Svc ->> NotifSvc : notify(tác giả bình luận, type='COMMENT_LIKE')
    activate NotifSvc
    deactivate NotifSvc
  end
  Svc --> Ctrl : return {is_liked, likes_count}
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : cập nhật nút Thích & số lượt thích
  deactivate ClientCtrl
  UI --> User : hiển thị trạng thái đã thích bình luận
  deactivate UI
end
deactivate User
@enduml
```

---

## UC14: Quản lý câu chuyện (Story 24h)

> **API:** `POST /api/v1/stories`, `GET /api/v1/stories/feed`, `POST /api/v1/stories/:storyId/view`, `GET /api/v1/stories/:storyId/viewers`, `DELETE /api/v1/stories/:storyId`

```plantuml
@startuml SD_UC14_QuanLyCauChuyenStory
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "StoryUI (Composer / Viewer)" as UI
control "storyService (Client)" as ClientCtrl
control "StoryController" as Ctrl
control "StoryService" as Svc
control "FileStorage" as Storage
entity "Friendship" as Friend
entity "Story" as Story
entity "StoryViewer" as Viewer

activate User
alt Luồng 1: Đăng Story mới (tự động hết hạn sau 24h)
  User -> UI : chọn ảnh/video, nhập caption & nhấn Đăng Story
  activate UI
  UI -> ClientCtrl : createStory(FormData)
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/stories (multipart/form-data)
  activate Ctrl
  Ctrl -> Svc : createStory(userId, file, caption)
  activate Svc
  Svc -> Storage : saveFile(file, 'stories')
  activate Storage
  Storage --> Svc : {url, type}
  deactivate Storage
  Svc -> Story : create({user_id, media_url, media_type, caption, expires_at: now + 24h})
  activate Story
  Story --> Svc : story
  deactivate Story
  Svc --> Ctrl : return formattedStory
  deactivate Svc
  Ctrl --> ClientCtrl : 201 Created
  deactivate Ctrl
  ClientCtrl --> UI : thêm vào thanh Story
  deactivate ClientCtrl
  UI --> User : hiển thị Story vừa đăng
  deactivate UI

else Luồng 2: Xem Story bạn bè & ghi nhận lượt xem
  User -> UI : nhấn xem Story của bạn bè
  activate UI
  UI -> ClientCtrl : markStoryViewed(storyId)
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/stories/:storyId/view
  activate Ctrl
  Ctrl -> Svc : markViewed(storyId, userId)
  activate Svc
  Svc -> Story : findOne({story_id, expires_at > now})
  activate Story
  Story --> Svc : activeStory
  deactivate Story
  Svc -> Friend : areFriends(story.user_id, userId)
  activate Friend
  Friend --> Svc : true
  deactivate Friend
  Svc -> Viewer : findOrCreate({story_id, viewer_id: userId, viewed_at: now})
  activate Viewer
  Viewer --> Svc : viewRecord
  deactivate Viewer
  Svc --> Ctrl : return {viewed: true}
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : đánh dấu Story đã xem
  deactivate ClientCtrl
  UI --> User : phát nội dung Story
  deactivate UI
end
deactivate User
@enduml
```

---

## UC15: Tìm kiếm người dùng, bài viết và hashtag

> **API:** `GET /api/v1/search?q=...&type=all|users|posts|hashtags`, `GET /api/v1/search/history`, `DELETE /api/v1/search/history`

```plantuml
@startuml SD_UC15_TimKiemHeThong
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "SearchPage.jsx / TopbarSearch.jsx" as UI
control "searchService" as ClientCtrl
control "SearchController" as Ctrl
control "SearchService" as Svc
entity "UserBlock" as Block
entity "User" as UserEntity
entity "Post" as Post
entity "Hashtag" as Hashtag
entity "SearchLog" as SearchLog

activate User
User -> UI : nhập từ khóa tìm kiếm & nhấn Tìm
activate UI
UI -> ClientCtrl : search(query, type, page)
activate ClientCtrl
ClientCtrl -> Ctrl : GET /api/v1/search?q=...&type=all
activate Ctrl
Ctrl -> Ctrl : validate(searchValidator)
Ctrl -> Svc : searchAll(queryStr, currentUserId, type, pagination)
activate Svc

Svc -> Block : getBlockedUserIds(currentUserId)
activate Block
Block --> Svc : blockedIds
deactivate Block

Svc -> UserEntity : findAndCountAll(full_name / username iLike, loại blockedIds)
activate UserEntity
UserEntity --> Svc : matchedUsers
deactivate UserEntity

Svc -> Post : findAndCountAll(content iLike, lọc quyền PUBLIC/FRIENDS, loại blockedIds)
activate Post
Post --> Svc : matchedPosts
deactivate Post

Svc -> Hashtag : findAll(name iLike, order post_count DESC)
activate Hashtag
Hashtag --> Svc : matchedHashtags
deactivate Hashtag

Svc -> SearchLog : create({user_id: currentUserId, query, result_count})
activate SearchLog
SearchLog --> Svc : savedLog
deactivate SearchLog

Svc --> Ctrl : return {users, posts, hashtags, meta}
deactivate Svc
Ctrl --> ClientCtrl : 200 OK
deactivate Ctrl
ClientCtrl --> UI : phân loại kết quả theo tab Mọi người / Bài viết / Hashtag
deactivate ClientCtrl
UI --> User : hiển thị kết quả tìm kiếm
deactivate UI
deactivate User
@enduml
```

---

## UC16: Quản lý hội thoại và nhóm chat

> **API:** `POST /api/v1/conversations` (DIRECT / GROUP), `GET /api/v1/conversations`, `GET /api/v1/conversations/requests`, `PUT /api/v1/conversations/:id/accept`, `PATCH /api/v1/conversations/:id/group`, `POST /api/v1/conversations/:id/leave`

```plantuml
@startuml SD_UC16_QuanLyHoiThoaiVaNhomChat
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "MessagesPage.jsx / CreateGroupPage.jsx" as UI
control "messageService / groupCreation" as ClientCtrl
control "ConversationController" as Ctrl
control "ConversationService / GroupCreationService" as Svc
entity "UserBlock" as Block
entity "Conversation" as Conv
entity "ConversationMember" as Member
control "Socket.IO" as Socket

activate User
alt Luồng 1: Tạo hội thoại 1-1 (DIRECT) hoặc Tạo nhóm chat (GROUP)
  User -> UI : chọn người nhận / chọn danh sách thành viên & nhập tên nhóm
  activate UI
  UI -> ClientCtrl : createConversation({type, participant_ids, name, client_creation_id})
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/conversations
  activate Ctrl
  Ctrl -> Svc : createConversation(userId, body)
  activate Svc
  Svc -> Block : kiểm tra quan hệ chặn giữa các thành viên
  activate Block
  Block --> Svc : notBlocked
  deactivate Block
  Svc -> Conv : findOrCreate(kiểm tra idempotency client_creation_id / cặp DIRECT)
  activate Conv
  Conv --> Svc : conversation
  deactivate Conv
  Svc -> Member : bulkCreate(người tạo role='ADMIN', các thành viên role='MEMBER')
  activate Member
  Member --> Svc : members[]
  deactivate Member
  Svc ->> Socket : notifyConversation(conversation_id) tới các thành viên
  activate Socket
  deactivate Socket
  Svc --> Ctrl : return conversationDetail
  deactivate Svc
  Ctrl --> ClientCtrl : 201 Created / 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : mở khung hội thoại mới
  deactivate ClientCtrl
  UI --> User : hiển thị phòng trò chuyện
  deactivate UI

else Luồng 2: Đổi tên nhóm hoặc Rời khỏi nhóm chat
  User -> UI : chọn Đổi tên nhóm / Rời nhóm trên GroupManagement.jsx
  activate UI
  UI -> ClientCtrl : renameGroup / leaveGroup(conversationId)
  activate ClientCtrl
  ClientCtrl -> Ctrl : PATCH /:id/group hoặc POST /:id/leave
  activate Ctrl
  Ctrl -> Svc : renameGroup / leaveGroup(conversationId, userId)
  activate Svc
  Svc -> Member : kiểm tra tư cách thành viên / xóa bản ghi member
  activate Member
  Member --> Svc : updated
  deactivate Member
  Svc -> Conv : update(name) & tạo tin nhắn SYSTEM thông báo
  activate Conv
  Conv --> Svc : updatedConv
  deactivate Conv
  Svc ->> Socket : socketsLeave(room) & emit cập nhật danh sách hội thoại
  activate Socket
  deactivate Socket
  Svc --> Ctrl : return result
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : cập nhật hộp thư & thành viên nhóm
  deactivate ClientCtrl
  UI --> User : hiển thị trạng thái mới của nhóm chat
  deactivate UI
end
deactivate User
@enduml
```

---

## UC17: Nhắn tin thời gian thực

> **API & Socket:** `POST /api/v1/conversations/:id/messages`, `POST /api/v1/conversations/:id/messages/media`, `PATCH /api/v1/conversations/:id/messages/:messageId`, `POST /api/v1/conversations/:id/messages/:messageId/recall`, `POST /api/v1/conversations/:id/read`; Socket events: `send_message`, `new_message`, `typing_start`, `mark_read`, `message_read`

```plantuml
@startuml SD_UC17_NhanTinThoiGianThuc
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người gửi" as Sender
boundary "MessagesPage.jsx / MessageComposer.jsx" as UI
control "messageSender / messageRealtime" as ClientCtrl
control "ConversationController / MessageSocket" as Ctrl
control "TextMessageService / MediaMessageService" as Svc
control "FileStorage" as Storage
entity "Conversation" as Conv
entity "Message" as Msg
entity "MessageAttachment" as Attach
entity "MessageReadReceipt" as Receipt
control "Socket.IO" as Socket
control "NotificationService" as NotifSvc
actor "Người nhận" as Receiver

activate Sender
Sender -> UI : nhập nội dung tin nhắn (hoặc chọn ảnh/file) & nhấn Gửi
activate UI
UI -> ClientCtrl : sendMessage(conversationId, content, client_message_id, files)
activate ClientCtrl
ClientCtrl -> Ctrl : POST /api/v1/conversations/:id/messages (hoặc /media / socket send_message)
activate Ctrl
Ctrl -> Svc : send(conversationId, senderId, payload, files)
activate Svc

Svc -> Conv : withAccess(kiểm tra thành viên, không bị chặn, không ở trạng thái dating read-only)
activate Conv
Conv --> Svc : lockedConversation
deactivate Conv

Svc -> Msg : findOne(conversation_id, sender_id, client_message_id) [chống gửi trùng]
activate Msg
Msg --> Svc : null (chưa tồn tại)
deactivate Msg

opt Gửi tệp ảnh / video / tài liệu
  Svc -> Storage : savePrivateAttachments(files)
  activate Storage
  Storage --> Svc : savedFiles[]
  deactivate Storage
end

Svc -> Msg : create({conversation_id, sender_id, content, type, client_message_id, text_send_hash})
activate Msg
Msg --> Svc : createdMessage
deactivate Msg

opt Có tệp đính kèm
  Svc -> Attach : bulkCreate({message_id, url, file_name, file_size, mime_type})
  activate Attach
  Attach --> Svc : attachments[]
  deactivate Attach
end

Svc -> Conv : update({updatedAt: now})
activate Conv
Conv --> Svc : updated
deactivate Conv

Svc ->> Socket : emit('new_message', messageData) tới room conversation:{id}
activate Socket
Socket -->> Receiver : đẩy tin nhắn mới realtime
deactivate Socket

Svc ->> NotifSvc : notify(các thành viên khác, type='MESSAGE')
activate NotifSvc
deactivate NotifSvc

Svc --> Ctrl : return formattedMessage
deactivate Svc
Ctrl --> ClientCtrl : 201 Created
deactivate Ctrl
ClientCtrl --> UI : xác nhận tin nhắn đã gửi
deactivate ClientCtrl
UI --> Sender : hiển thị tin nhắn trong khung chat
deactivate UI

' === Luồng đánh dấu đã đọc ===
Receiver -> Socket : emit('mark_read', {conversation_id, message_id})
activate Receiver
activate Socket
Socket -> Receipt : findOrCreate({message_id, user_id: receiverId, read_at: now})
activate Receipt
Receipt --> Socket : receipt
deactivate Receipt
Socket -->> Sender : emit('message_read', {message_id, reader_id, read_at})
deactivate Socket
deactivate Receiver
deactivate Sender
@enduml
```

---

## UC18: Gọi âm thanh và gọi video (WebRTC)

> **API & Socket:** `POST /api/v1/conversations/:id/calls`, `PUT /api/v1/calls/:callId`, `PUT /api/v1/calls/:callId/end`; Socket events (`call.socket.js`): `incoming_call`, `call_answer`, `call_decline`, `sdp_offer`, `sdp_answer`, `ice_candidate`, `call_end`

```plantuml
@startuml SD_UC18_GoiAmThanhVaGoiVideo
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người gọi" as Caller
boundary "VideoCallModal.jsx" as CallerUI
control "CallProvider (WebRTC)" as ClientCtrl
control "CallController" as Ctrl
control "CallService" as Svc
entity "CallLog" as CallLog
entity "CallParticipant" as CallPart
control "CallSocket (Socket.IO)" as Socket
boundary "IncomingCallModal.jsx" as CalleeUI
actor "Người nhận" as Callee

activate Caller
Caller -> CallerUI : nhấn nút Gọi thoại / Gọi video trong hội thoại
activate CallerUI
CallerUI -> ClientCtrl : startCall(conversationId, type='AUDIO'|'VIDEO')
activate ClientCtrl
ClientCtrl -> Ctrl : POST /api/v1/conversations/:id/calls
activate Ctrl
Ctrl -> Svc : createCall(conversationId, callerId, {type, participant_ids})
activate Svc
Svc -> CallLog : create({conversation_id, caller_id, type, status='MISSED'})
activate CallLog
CallLog --> Svc : callLog
deactivate CallLog
Svc -> CallPart : bulkCreate(caller + participants)
activate CallPart
CallPart --> Svc : participants[]
deactivate CallPart
Svc ->> Socket : emit('incoming_call', {call_id, conversation_id, type, caller}) tới room user:Callee
activate Socket
Socket -->> CalleeUI : hiển thị thông báo cuộc gọi đến
activate CalleeUI
CalleeUI --> Callee : đổ chuông & nút Chấp nhận / Từ chối
deactivate Socket
Svc --> Ctrl : return {call_id, status}
deactivate Svc
Ctrl --> ClientCtrl : 201 Created
deactivate Ctrl

activate Callee
alt Người nhận từ chối cuộc gọi
  Callee -> CalleeUI : nhấn Từ chối
  CalleeUI -> Socket : emit('call_decline', {call_id, conversation_id})
  activate Socket
  Socket -->> ClientCtrl : emit('call_declined')
  deactivate Socket
  CalleeUI -> Ctrl : PUT /api/v1/calls/:callId {status: 'DECLINED'}
  activate Ctrl
  Ctrl -> CallLog : update({status: 'DECLINED'})
  activate CallLog
  CallLog --> Ctrl : updated
  deactivate CallLog
  Ctrl --> CalleeUI : 200 OK
  deactivate Ctrl
  ClientCtrl --> CallerUI : đóng modal & báo người nhận bận/từ chối
else Người nhận chấp nhận cuộc gọi
  Callee -> CalleeUI : nhấn Nghe máy
  CalleeUI -> Ctrl : PUT /api/v1/calls/:callId {status: 'ANSWERED'}
  activate Ctrl
  Ctrl -> Svc : updateCall(callId, calleeId, {status: 'ANSWERED'})
  activate Svc
  Svc -> CallLog : update({status: 'ANSWERED', started_at: now})
  activate CallLog
  CallLog --> Svc : updated
  deactivate CallLog
  Svc -> CallPart : update({joined_at: now})
  activate CallPart
  CallPart --> Svc : updated
  deactivate CallPart
  Svc --> Ctrl : return updated
  deactivate Svc
  Ctrl --> CalleeUI : 200 OK
  deactivate Ctrl

  CalleeUI -> Socket : emit('call_answer', {call_id, conversation_id})
  activate Socket
  Socket -->> ClientCtrl : emit('call_answered')
  ClientCtrl -> Socket : emit('sdp_offer' & 'ice_candidate')
  Socket -->> CalleeUI : chuyển tiếp SDP Offer & ICE Candidates
  CalleeUI -> Socket : emit('sdp_answer' & 'ice_candidate')
  Socket -->> ClientCtrl : chuyển tiếp SDP Answer & ICE Candidates
  deactivate Socket

  note over ClientCtrl, CalleeUI : Thiết lập kênh truyền âm thanh/video trực tiếp ngang hàng (WebRTC P2P)

  ' === Kết thúc cuộc gọi ===
  Caller -> CallerUI : nhấn Kết thúc cuộc gọi
  CallerUI -> Ctrl : PUT /api/v1/calls/:callId/end
  activate Ctrl
  Ctrl -> Svc : endCall(callId, callerId)
  activate Svc
  Svc -> CallLog : update({status: 'ENDED', ended_at: now, duration_seconds})
  activate CallLog
  CallLog --> Svc : updated
  deactivate CallLog
  Svc -> CallPart : update({left_at: now})
  activate CallPart
  CallPart --> Svc : updated
  deactivate CallPart
  Svc --> Ctrl : return callSummary
  deactivate Svc
  Ctrl --> CallerUI : 200 OK
  deactivate Ctrl
  ClientCtrl -> Socket : emit('call_end', {call_id, conversation_id})
  activate Socket
  Socket -->> CalleeUI : emit('call_ended') -> đóng kết nối WebRTC
  deactivate Socket
end

deactivate Callee
deactivate CalleeUI
deactivate ClientCtrl
deactivate CallerUI
deactivate Caller
@enduml
```

---

## UC19: Xem và quản lý thông báo thời gian thực

> **API & Socket:** `GET /api/v1/notifications`, `GET /api/v1/notifications/unread-count`, `PUT /api/v1/notifications/:id/read`, `PUT /api/v1/notifications/read-all`, `DELETE /api/v1/notifications/:id`; Socket events: `notification:new`, `notification_changed`, `unread_count`

```plantuml
@startuml SD_UC19_XemVaQuanLyThongBao
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "NotificationBell.jsx / NotificationsPage.jsx" as UI
control "notificationStore / notificationService" as ClientCtrl
control "NotificationController" as Ctrl
control "NotificationService" as Svc
control "Redis" as Redis
entity "Notification" as Notif
entity "NotificationDeliveryLog" as DeliveryLog
control "Socket.IO" as Socket

activate User
' === Luồng 1: Xem danh sách & số thông báo chưa đọc ===
User -> UI : mở trang Thông báo (/notifications) hoặc chuông thông báo
activate UI
UI -> ClientCtrl : loadNotifications(page, unreadOnly) & getUnreadCount()
activate ClientCtrl
ClientCtrl -> Ctrl : GET /api/v1/notifications & GET /unread-count
activate Ctrl
Ctrl -> Svc : getNotifications(userId) & getUnreadCount(userId)
activate Svc

Svc -> Redis : GET cache:unread:{userId}
activate Redis
Redis --> Svc : cachedCount / null
deactivate Redis

opt Cache Miss
  Svc -> Notif : count({recipient_id: userId, is_read: false})
  activate Notif
  Notif --> Svc : unreadCount
  deactivate Notif
  Svc -> Redis : SET cache:unread:{userId} (TTL)
  activate Redis
  Redis --> Svc : OK
  deactivate Redis
end

Svc -> Notif : findAndCountAll({recipient_id: userId}, include sender, order createdAt DESC)
activate Notif
Notif --> Svc : {rows, count}
deactivate Notif
Svc --> Ctrl : return {items, unread_count, meta}
deactivate Svc
Ctrl --> ClientCtrl : 200 OK
deactivate Ctrl
ClientCtrl --> UI : hiển thị danh sách thông báo & badge số chưa đọc
deactivate ClientCtrl
UI --> User : hiển thị thông báo (phân biệt chưa đọc / đã đọc)

' === Luồng 2: Đánh dấu đã đọc một hoặc tất cả thông báo ===
User -> UI : nhấn vào 1 thông báo (hoặc "Đánh dấu tất cả đã đọc")
UI -> ClientCtrl : markAsRead(notificationId) / markAllAsRead()
activate ClientCtrl
ClientCtrl -> Ctrl : PUT /api/v1/notifications/:id/read (hoặc /read-all)
activate Ctrl
Ctrl -> Svc : markAsRead / markAllAsRead(userId)
activate Svc
Svc -> Notif : update({is_read: true})
activate Notif
Notif --> Svc : updated
deactivate Notif
Svc -> Redis : DEL cache:unread:{userId}
activate Redis
Redis --> Svc : deleted
deactivate Redis
Svc ->> Socket : emit('notification_changed', {kind: 'read'|'read_all'}) tới mọi tab của user:{userId}
activate Socket
Socket -->> ClientCtrl : đồng bộ trạng thái đã đọc & badge giữa các tab
deactivate Socket
Svc --> Ctrl : return success
deactivate Svc
Ctrl --> ClientCtrl : 200 OK
deactivate Ctrl
ClientCtrl --> UI : cập nhật badge & điều hướng tới trang đích (bài viết / chat / lời mời)
deactivate ClientCtrl
UI --> User : mở nội dung đích tương ứng
deactivate UI
deactivate User
@enduml
```

---

## UC20: Quản lý hồ sơ hẹn hò và bộ lọc tiêu chí

> **API:** `GET /api/v1/dating/profile`, `PUT /api/v1/dating/profile`, `PUT /api/v1/dating/profile/media/:mediaId/primary`, `DELETE /api/v1/dating/profile/media/:mediaId`, `PUT /api/v1/dating/preferences`

```plantuml
@startuml SD_UC20_QuanLyHoSoHenHoVaBoLoc
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "DatingPage.jsx / DatingProfileEditor.jsx" as UI
control "datingService" as ClientCtrl
control "DatingProfileController" as Ctrl
control "DatingProfileService" as Svc
control "FileStorage" as Storage
entity "User" as UserEntity
entity "DatingProfile" as DProfile
entity "DatingMedia" as DMedia
entity "DatingPreference" as DPref

activate User
alt Luồng 1: Tạo / Cập nhật hồ sơ hẹn hò & tải ảnh/video (tối đa 6 tệp)
  User -> UI : nhập bio, chọn khu vực (region_code), chọn ảnh/video, bật/tắt hiển thị
  activate UI
  UI -> ClientCtrl : upsertProfile(FormData)
  activate ClientCtrl
  ClientCtrl -> Ctrl : PUT /api/v1/dating/profile (multipart/form-data)
  activate Ctrl
  Ctrl -> Svc : upsertProfile(userId, {bio, is_active, region_code}, files)
  activate Svc
  Svc -> UserEntity : requireEligibleUser(kiểm tra đủ >= 18 tuổi & tài khoản active)
  activate UserEntity
  UserEntity --> Svc : eligibleUser
  deactivate UserEntity
  Svc -> Storage : saveFiles(files, 'dating') [thư mục riêng tư]
  activate Storage
  Storage --> Svc : savedFiles[]
  deactivate Storage
  Svc -> DProfile : create / update({user_id, bio, is_active, region_code})
  activate DProfile
  DProfile --> Svc : datingProfile
  deactivate DProfile
  Svc -> DPref : findOrCreate({dating_profile_id}, defaults)
  activate DPref
  DPref --> Svc : preference
  deactivate DPref
  opt Có ảnh/video tải lên
    Svc -> DMedia : bulkCreate({dating_profile_id, url, type, is_primary})
    activate DMedia
    DMedia --> Svc : mediaList[]
    deactivate DMedia
  end
  Svc --> Ctrl : return fullDatingProfile
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : cập nhật thẻ xem trước hồ sơ hẹn hò
  deactivate ClientCtrl
  UI --> User : hiển thị hồ sơ hẹn hò đã lưu
  deactivate UI

else Luồng 2: Thiết lập bộ lọc tiêu chí tìm kiếm (tuổi, giới tính, khoảng cách)
  User -> UI : điều chỉnh min_age, max_age, preferred_gender, max_distance_km
  activate UI
  UI -> ClientCtrl : updatePreferences(payload)
  activate ClientCtrl
  ClientCtrl -> Ctrl : PUT /api/v1/dating/preferences
  activate Ctrl
  Ctrl -> Svc : updatePreferences(userId, payload)
  activate Svc
  Svc -> DProfile : requireDatingProfile(userId)
  activate DProfile
  DProfile --> Svc : profile
  deactivate DProfile
  Svc -> DPref : update({min_age, max_age, preferred_gender, max_distance_km, distance_filter_enabled})
  activate DPref
  DPref --> Svc : updatedPref
  deactivate DPref
  Svc --> Ctrl : return formattedPreferences
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : lưu bộ lọc & tải lại danh sách gợi ý
  deactivate ClientCtrl
  UI --> User : hiển thị thông báo đã lưu bộ lọc
  deactivate UI
end
deactivate User
@enduml
```

---

## UC21: Xem gợi ý tương thích AI và tương tác vuốt

> **API:** `GET /api/v1/dating/suggestions`, `GET /api/v1/dating/likes`, `POST /api/v1/dating/swipe`  
> *Ghi chú:* Kết hợp lọc điều kiện bắt buộc hai chiều (`reciprocal_fit`, khu vực/khoảng cách, loại trừ chặn/đã vuốt/đã match trong `MatchService`) và điểm xếp hạng tương thích từ nhánh `AI Matching Service` + `RecommendationCache` theo kiến trúc đồ án (Chương 1–2).

```plantuml
@startuml SD_UC21_GoiYTuongThichVaTuongTacVuot
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "DatingPage.jsx / DatingProfileCard.jsx" as UI
control "datingService" as ClientCtrl
control "MatchController / SwipeController" as Ctrl
control "MatchService / SwipeService" as Svc
control "AI Matching Service" as AI
entity "RecommendationCache" as RecCache
entity "DatingProfile" as DProfile
entity "DatingPreference" as DPref
entity "SwipeInteraction" as Swipe

activate User
' === Luồng 1: Lấy danh sách gợi ý tương thích ===
User -> UI : mở mục Khám phá Hẹn hò (/dating)
activate UI
UI -> ClientCtrl : getSuggestions(limit=10)
activate ClientCtrl
ClientCtrl -> Ctrl : GET /api/v1/dating/suggestions?limit=10
activate Ctrl
Ctrl -> Svc : getSuggestions(userId, limit)
activate Svc

Svc -> DProfile : requireActiveProfile(userId, include DatingPreference & User)
activate DProfile
DProfile --> Svc : myProfile & myPreferences
deactivate DProfile

Svc -> DPref : đọc điều kiện bắt buộc (min_age, max_age, preferred_gender, distance_km)
activate DPref
DPref --> Svc : filterRules
deactivate DPref

Svc -> DProfile : findAll(lọc ứng viên active, chưa vuốt/chưa chặn, thỏa tiêu chí hai chiều reciprocal_fit)
activate DProfile
DProfile --> Svc : candidates[]
deactivate DProfile

opt Người dùng đồng ý chia sẻ dữ liệu AI (AI Consent = true)
  Svc -> RecCache : findOne({user_id, type='DATING', expires_at > now})
  activate RecCache
  RecCache --> Svc : cachedScores / null
  deactivate RecCache
  opt Cache trống hoặc hết hạn
    Svc -> AI : computeMatchingScores(userId, candidates[])
    activate AI
    AI --> Svc : rankedScores + reasons[]
    deactivate AI
    Svc -> RecCache : upsert({user_id, recommendations, expires_at})
    activate RecCache
    RecCache --> Svc : saved
    deactivate RecCache
  end
end

Svc -> Svc : xếp hạng theo điểm tương thích, bạn chung & khoảng cách
Svc --> Ctrl : return suggestionCards[]
deactivate Svc
Ctrl --> ClientCtrl : 200 OK
deactivate Ctrl
ClientCtrl --> UI : hiển thị thẻ hồ sơ gợi ý (ảnh, tuổi, khoảng cách, sở thích chung)
deactivate ClientCtrl
UI --> User : xem hồ sơ gợi ý

' === Luồng 2: Tương tác vuốt (LEFT / RIGHT / SUPER) ===
User -> UI : nhấn Bỏ qua (LEFT) / Thích (RIGHT) / Thích nổi bật (SUPER)
UI -> ClientCtrl : swipe(targetUserId, direction)
activate ClientCtrl
ClientCtrl -> Ctrl : POST /api/v1/dating/swipe
activate Ctrl
Ctrl -> Svc : swipe(userId, targetUserId, direction)
activate Svc

opt direction == 'SUPER'
  Svc -> Swipe : getSuperLikeQuota(userId, today)
  activate Swipe
  Swipe --> Svc : remainingQuota
  deactivate Swipe
end

alt Hết lượt Thích nổi bật (SUPER) trong ngày
  Svc --> Ctrl : throw ApiError(429 Too Many Requests)
  Ctrl --> ClientCtrl : 429 error
  ClientCtrl --> UI : khóa nút SUPER & hiển thị giờ reset 00:00
  UI --> User : thông báo đã hết lượt Thích nổi bật hôm nay
else Hợp lệ
  Svc -> Swipe : create({swiper_id: userId, swiped_id: targetUserId, direction})
  activate Swipe
  Swipe --> Svc : savedSwipe
  deactivate Swipe
  Svc --> Ctrl : return {direction, is_match: false} (nếu đối phương chưa thích lại)
  Ctrl --> ClientCtrl : 200 OK
  ClientCtrl --> UI : chuyển sang thẻ hồ sơ tiếp theo
  UI --> User : hiển thị hồ sơ kế tiếp
end

deactivate Svc
deactivate Ctrl
deactivate ClientCtrl
deactivate UI
deactivate User
@enduml
```

---

## UC22: Quản lý tương hợp và trò chuyện hẹn hò

> **API:** `POST /api/v1/dating/swipe` (nhánh đối phương đã thích trước → Auto-Match), `GET /api/v1/dating/matches`, `POST /api/v1/dating/matches/:matchId/conversation`, `DELETE /api/v1/dating/matches/:matchId`

```plantuml
@startuml SD_UC22_QuanLyTuongHopVaTroChuyenHenHo
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng A" as UserA
boundary "DatingPage.jsx" as UI
control "datingService" as ClientCtrl
control "SwipeController / MatchController" as Ctrl
control "SwipeService / MatchService" as Svc
entity "SwipeInteraction" as Swipe
entity "DatingMatch" as Match
entity "Conversation" as Conv
entity "Message" as Msg
control "NotificationService" as NotifSvc
control "Socket.IO" as Socket
actor "Người dùng B" as UserB

activate UserA
alt Luồng 1: Hai phía cùng thích → Tự động ghép đôi (Auto-Match) & tạo phòng chat hẹn hò
  UserA -> UI : nhấn Thích (RIGHT / SUPER) đối với Người dùng B
  activate UI
  UI -> ClientCtrl : swipe(userB_id, 'RIGHT')
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/dating/swipe
  activate Ctrl
  Ctrl -> Svc : swipe(userA_id, userB_id, 'RIGHT')
  activate Svc
  Svc -> Swipe : create(A -> B, 'RIGHT') [trong withDatingPair lock]
  activate Swipe
  Swipe --> Svc : savedSwipe
  deactivate Swipe
  Svc -> Swipe : findOne(swiper_id=B, swiped_id=A, direction IN ['RIGHT','SUPER'])
  activate Swipe
  Swipe --> Svc : reciprocalSwipe (Tồn tại!)
  deactivate Swipe

  Svc -> Match : create({user_id_1, user_id_2, is_active: true})
  activate Match
  Match --> Svc : newMatch
  deactivate Match

  Svc -> Conv : getOrCreateDirectLocked(A, B, {dating_match_id: newMatch.match_id})
  activate Conv
  Conv --> Svc : conversationId
  deactivate Conv

  Svc -> Msg : create({conversation_id, type='SYSTEM', content='Hai bạn đã tương hợp!'})
  activate Msg
  Msg --> Svc : systemMsg
  deactivate Msg

  Svc ->> Socket : notifyConversation(conversationId)
  activate Socket
  deactivate Socket

  Svc ->> NotifSvc : notify(cả A và B, type='DATING_MATCH', {match_id, conversation_id})
  activate NotifSvc
  NotifSvc ->> Socket : emit('notification:new') tới room user:A & user:B
  activate Socket
  Socket -->> UserB : thông báo "Tương hợp mới!" realtime
  deactivate Socket
  deactivate NotifSvc

  Svc --> Ctrl : return {is_match: true, match: {match_id, matched_user, conversation_id}}
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : mở hộp thoại chúc mừng Tương hợp & nút Nhắn tin ngay
  deactivate ClientCtrl
  UI --> UserA : hiển thị kết quả Tương hợp thành công
  deactivate UI

else Luồng 2: Hủy tương hợp (Unmatch — giữ lịch sử chat, khóa gửi tin nhắn hai phía)
  UserA -> UI : chọn "Hủy tương hợp" với Người dùng B & xác nhận
  activate UI
  UI -> ClientCtrl : unmatch(matchId)
  activate ClientCtrl
  ClientCtrl -> Ctrl : DELETE /api/v1/dating/matches/:matchId
  activate Ctrl
  Ctrl -> Svc : unmatch(userA_id, matchId)
  activate Svc
  Svc -> Match : findOne({match_id}, LOCK.UPDATE) & update({is_active: false})
  activate Match
  Match --> Svc : unmatchedRecord
  deactivate Match
  Svc -> Conv : findOne({dating_match_id: matchId})
  activate Conv
  Conv --> Svc : linkedConversation
  deactivate Conv
  Svc ->> Socket : notifyUsers([A, B], conversationId, 'dating') -> chuyển chat sang chỉ đọc
  activate Socket
  Socket -->> UserB : cập nhật danh sách match & khóa khung nhập tin nhắn
  deactivate Socket
  Svc --> Ctrl : return {match_id, is_active: false}
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : xóa thẻ match & chuyển chat thành chỉ đọc
  deactivate ClientCtrl
  UI --> UserA : thông báo đã hủy tương hợp
  deactivate UI
end
deactivate UserA
@enduml
```

---

## UC23: Báo cáo vi phạm và gửi khiếu nại

> **Cơ sở dữ liệu đã thiết kế:** `ai_data.report_categories`, `ai_data.user_reports`, `ai_data.appeal_requests`  
> *Ghi chú:* Thiết kế chi tiết theo mục 2.2.1 & 2.2.2 trong báo cáo đồ án và 3 Sequelize models đã có sẵn trong `server/modules/ai_data/models/`.

```plantuml
@startuml SD_UC23_BaoCaoViPhamVaKhieuNai
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "ReportDialog.jsx / AppealForm.jsx" as UI
control "reportService (Client)" as ClientCtrl
control "ReportController" as Ctrl
control "ReportService" as Svc
entity "ReportCategory" as Category
entity "UserReport" as Report
entity "AppealRequest" as Appeal
control "NotificationService" as NotifSvc

activate User
alt Luồng 1: Gửi báo cáo vi phạm (bài viết / bình luận / tài khoản)
  User -> UI : nhấn "Báo cáo vi phạm", chọn lý do & nhập mô tả
  activate UI
  UI -> ClientCtrl : getCategories() & createReport(payload)
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/reports
  activate Ctrl
  Ctrl -> Svc : createReport(reporterId, {reported_id, content_type, content_id, category_id, description})
  activate Svc
  Svc -> Category : findByPk(category_id)
  activate Category
  Category --> Svc : validCategory
  deactivate Category
  Svc -> Report : create({reporter_id, reported_id, content_type, content_id, category_id, description, status='PENDING'})
  activate Report
  Report --> Svc : savedReport
  deactivate Report
  Svc ->> NotifSvc : thông báo hệ thống cho hàng đợi kiểm duyệt Admin
  activate NotifSvc
  deactivate NotifSvc
  Svc --> Ctrl : return savedReport
  deactivate Svc
  Ctrl --> ClientCtrl : 201 Created
  deactivate Ctrl
  ClientCtrl --> UI : đóng hộp thoại báo cáo
  deactivate ClientCtrl
  UI --> User : hiển thị "Đã ghi nhận báo cáo vi phạm"
  deactivate UI

else Luồng 2: Gửi yêu cầu khiếu nại quyết định xử lý
  User -> UI : mở thông báo xử lý vi phạm & nhập lý do khiếu nại
  activate UI
  UI -> ClientCtrl : submitAppeal(reportId, reason)
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/appeals
  activate Ctrl
  Ctrl -> Svc : createAppeal(userId, reportId, reason)
  activate Svc
  Svc -> Report : findByPk(reportId)
  activate Report
  Report --> Svc : report
  deactivate Report
  Svc -> Appeal : create({user_id: userId, report_id: reportId, reason, status='PENDING'})
  activate Appeal
  Appeal --> Svc : savedAppeal
  deactivate Appeal
  Svc --> Ctrl : return savedAppeal
  deactivate Svc
  Ctrl --> ClientCtrl : 201 Created
  deactivate Ctrl
  ClientCtrl --> UI : cập nhật trạng thái "Đang chờ Admin xem xét"
  deactivate ClientCtrl
  UI --> User : hiển thị xác nhận đã gửi khiếu nại
  deactivate UI
end
deactivate User
@enduml
```

---

## UC24: Quản trị tài khoản và kiểm duyệt nội dung (Admin)

> **Cơ sở dữ liệu đã thiết kế:** `account.admin_profiles`, `account.accounts`, `content.posts`, `ai_data.user_reports`, `ai_data.ai_censorship_logs`, `ai_data.trust_scores`, `ai_data.trust_score_logs`, `ai_data.appeal_requests`  
> *Ghi chú:* Thiết kế chi tiết theo mục 2.2.1 (b) & 2.3.1 (b) trong báo cáo đồ án và hệ thống phân quyền role `ADMIN` đã có sẵn ở tầng xác thực/CSDL.

```plantuml
@startuml SD_UC24_QuanTriVaKiemDuyetAdmin
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Quản trị viên (Admin)" as Admin
boundary "AdminDashboard.jsx" as UI
control "adminService (Client)" as ClientCtrl
control "AdminController" as Ctrl
control "AdminService" as Svc
entity "AdminProfile" as AdminProf
entity "UserReport" as Report
entity "AiCensorshipLog" as CensorLog
entity "Post" as Post
entity "Account" as Account
entity "TrustScore" as Trust
entity "TrustScoreLog" as TrustLog
entity "AppealRequest" as Appeal
control "NotificationService" as NotifSvc
actor "Người dùng bị xử lý" as TargetUser

activate Admin
' === Bước 1: Xem danh sách báo cáo & log AI kiểm duyệt ===
Admin -> UI : mở danh sách Báo cáo chờ duyệt & Log AI cảnh báo
activate UI
UI -> ClientCtrl : getModerationQueue(status='PENDING')
activate ClientCtrl
ClientCtrl -> Ctrl : GET /api/v1/admin/moderation/queue (JWT role=ADMIN)
activate Ctrl
Ctrl -> Svc : getQueue(adminAccountId)
activate Svc
Svc -> AdminProf : findOne({account_id}) [kiểm tra quyền MANAGE_REPORTS / MANAGE_CONTENT]
activate AdminProf
AdminProf --> Svc : adminProfile
deactivate AdminProf
Svc -> Report : findAll({status: 'PENDING'}, include ReportCategory)
activate Report
Report --> Svc : pendingReports[]
deactivate Report
Svc -> CensorLog : findAll({result: ['FLAGGED', 'BLOCKED']})
activate CensorLog
CensorLog --> Svc : aiLogs[]
deactivate CensorLog
Svc --> Ctrl : return {reports, aiLogs}
deactivate Svc
Ctrl --> ClientCtrl : 200 OK
deactivate Ctrl
ClientCtrl --> UI : hiển thị chi tiết báo cáo, điểm tin cậy & bằng chứng AI
deactivate ClientCtrl
UI --> Admin : xem xét nội dung & chọn biện pháp xử lý

' === Bước 2: Ra quyết định xử lý vi phạm ===
Admin -> UI : chọn hành động (Bỏ qua / Ẩn xóa nội dung / Khóa tài khoản / Duyệt khiếu nại)
UI -> ClientCtrl : resolveReport(reportId, action, note)
activate ClientCtrl
ClientCtrl -> Ctrl : PUT /api/v1/admin/reports/:reportId/resolve
activate Ctrl
Ctrl -> Svc : resolveReport(adminId, reportId, {action, note})
activate Svc

alt Báo cáo không vi phạm (DISMISSED)
  Svc -> Report : update({status: 'DISMISSED'})
  activate Report
  Report --> Svc : updated
  deactivate Report
else Xác nhận vi phạm (RESOLVED)
  opt Gỡ nội dung vi phạm
    Svc -> Post : update({is_deleted: true}, where post_id)
    activate Post
    Post --> Svc : deletedPost
    deactivate Post
  end

  Svc -> Trust : giảm điểm tin cậy & cập nhật level (HIGH/MEDIUM/LOW/BANNED)
  activate Trust
  Trust --> Svc : updatedTrust
  deactivate Trust

  Svc -> TrustLog : create({user_id, delta: -penalty, reason: note})
  activate TrustLog
  TrustLog --> Svc : savedLog
  deactivate TrustLog

  opt Vi phạm nghiêm trọng / Khóa tài khoản
    Svc -> Account : update({is_active: false}, where account_id)
    activate Account
    Account --> Svc : lockedAccount
    deactivate Account
  end

  Svc -> Report : update({status: 'RESOLVED'})
  activate Report
  Report --> Svc : updatedReport
  deactivate Report

  opt Xử lý khiếu nại đi kèm (nếu có)
    Svc -> Appeal : update({status: 'APPROVED'|'REJECTED', reviewed_by: adminId})
    activate Appeal
    Appeal --> Svc : updatedAppeal
    deactivate Appeal
  end

  Svc ->> NotifSvc : notify(TargetUser, type='SYSTEM', thông báo kết quả xử lý)
  activate NotifSvc
  NotifSvc -->> TargetUser : gửi thông báo kết quả kiểm duyệt
  deactivate NotifSvc
end

Svc --> Ctrl : return resolutionSummary
deactivate Svc
Ctrl --> ClientCtrl : 200 OK
deactivate Ctrl
ClientCtrl --> UI : cập nhật trạng thái báo cáo đã xử lý
deactivate ClientCtrl
UI --> Admin : hiển thị thông báo hoàn tất xử lý
deactivate UI
deactivate Admin
@enduml
```

---

## Hướng dẫn vẽ lại trên Visual Paradigm cho giống 100% ảnh `Thiết kế biểu đồ tuần tự.png`

1. **Tạo mới sơ đồ cho từng Use Case:** `Diagram -> New -> Sequence Diagram`, đặt tên theo đúng mã `SD_UC01_...` đến `SD_UC24_...`.
2. **Đổi hình dạng Lifeline sang chuẩn BCE (Boundary – Control – Entity):**
   - Kéo `Lifeline` vào sơ đồ → chuột phải lên Lifeline → `Stereotypes -> Edit Stereotypes` → chọn `boundary` (cho file `.jsx`), `control` (cho `Service`, `Controller`, `ApiGateway`, `Redis`, `Socket.IO`), hoặc `entity` (cho các Model như `Account`, `User`, `Post`, `Message`, `DatingMatch`).
   - Hoặc chọn trực tiếp biểu tượng `Actor`, `Boundary Lifeline`, `Control Lifeline`, `Entity Lifeline` trên thanh Palette của Visual Paradigm!
3. **Bật đánh số tự động giống template (`1:`, `2:`, `3:`...):**
   - Chuột phải lên nền sơ đồ → `Presentation Options -> Sequence Number -> Show Sequence Numbers (Single Level)`.
4. **Định dạng màu sắc chuẩn template:**
   - Lifeline header & thanh kích hoạt (Activation bar): xanh dương nhạt `#9BC2E6`, viền xanh đậm `#1F4E79`.
   - Mũi tên gọi hàm: nét liền đầu mũi tên đặc; mũi tên `return` / `display`: nét đứt đầu mũi tên mở; các nhánh điều kiện rẽ nhánh (`alt` / `else` / `opt`): dùng `Combined Fragment` có sẵn trên thanh công cụ Visual Paradigm.
5. **Mẹo đồng bộ với bảng `Kịch bản chuẩn và ngoại lệ` (ảnh template `Kịch bản chuẩn và ngoại lệ (cho từng chức năng).png`):**
   - Mỗi nhánh `alt / else` trong 24 biểu đồ tuần tự trên tương ứng trực tiếp với mục **Flow** (luồng chuẩn) và mục **Exception** (luồng ngoại lệ) khi bạn viết đặc tả Use Case trong báo cáo Word!
# 5. Thiết kế biểu đồ tuần tự (Cho từng Use Case trong hệ thống — Đúng 12 Use Case)

> **Tài liệu phục vụ mục 2.4.5 — Báo cáo Đồ án tốt nghiệp**  
> **Ánh xạ chính xác 1-1 với 12 Use Case** trong sơ đồ Use Case tổng quan đã chốt và **28 lớp thực thể** ở mục 2.4.2 – 2.4.4.  
> **Đối chiếu template:** `Thiết kế biểu đồ tuần tự.png` (Visual Paradigm — mô hình **BCE: Actor – Boundary – Control – Entity**, đánh số tự động `1:`, `2:`, …, màu xanh dương nhạt `#9BC2E6`, có self-call và mũi tên trả về nét đứt `return` / `display`).

---

## Danh mục 12 Biểu đồ Tuần tự

1. [UC01: Đăng kí tài khoản](#uc01-đăng-kí-tài-khoản)
2. [UC02: Đăng nhập hệ thống](#uc02-đăng-nhập-hệ-thống)
3. [UC03: Xem thông báo](#uc03-xem-thông-báo)
4. [UC04: Quản lý bạn bè](#uc04-quản-lý-bạn-bè)
5. [UC05: Tương tác với bài viết](#uc05-tương-tác-với-bài-viết)
6. [UC06: Quản lý bình luận](#uc06-quản-lý-bình-luận)
7. [UC07: Chỉnh sửa thông tin cá nhân](#uc07-chỉnh-sửa-thông-tin-cá-nhân)
8. [UC08: Tương tác với câu chuyện (story)](#uc08-tương-tác-với-câu-chuyện-story)
9. [UC09: Nhắn tin, gọi điện](#uc09-nhắn-tin-gọi-điện)
10. [UC10: Chức năng hẹn hò](#uc10-chức-năng-hẹn-hò)
11. [UC11: Đăng nhập quản trị viên](#uc11-đăng-nhập-quản-trị-viên)
12. [UC12: Quản lý cho quản trị viên](#uc12-quản-lý-cho-quản-trị-viên)

---

## UC01: Đăng kí tài khoản

```plantuml
@startuml SD_UC01_DangKiTaiKhoan
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "RegisterPage.jsx" as UI
control "ClientController" as ClientCtrl
control "AuthController" as Ctrl
control "AuthService" as Svc
entity "Account" as Account
entity "User" as UserEntity
entity "UserProfile" as Profile

activate User
User -> UI : nhập username, email, password, full_name & nhấn Đăng kí
activate UI
UI -> ClientCtrl : register(formData)
activate ClientCtrl
ClientCtrl -> ClientCtrl : validateInput()
ClientCtrl -> Ctrl : POST /api/v1/auth/register
activate Ctrl
Ctrl -> Ctrl : register()
Ctrl -> Svc : register(data)
activate Svc

Svc -> Account : findOne(username / email)
activate Account
Account --> Svc : existingAccount
deactivate Account

alt Username hoặc Email đã tồn tại
  Svc --> Ctrl : throw Error(409 Conflict)
  Ctrl --> ClientCtrl : 409 error
  ClientCtrl --> UI : return error
  UI --> User : hiển thị thông báo tài khoản đã tồn tại
else Hợp lệ
  Svc -> Svc : hashPassword(password)
  Svc -> Account : create({username, email, password_hash, role='USER'})
  activate Account
  Account --> Svc : account
  deactivate Account

  Svc -> UserEntity : create({account_id, full_name})
  activate UserEntity
  UserEntity --> Svc : user
  deactivate UserEntity

  Svc -> Profile : create({user_id, privacy_level='PUBLIC'})
  activate Profile
  Profile --> Svc : profile
  deactivate Profile

  Svc --> Ctrl : return {account_id, username, email}
  Ctrl --> ClientCtrl : 201 Created
  ClientCtrl --> UI : return success
  UI --> User : hiển thị đăng kí thành công & chuyển trang Đăng nhập
end

deactivate Svc
deactivate Ctrl
deactivate ClientCtrl
deactivate UI
deactivate User
@enduml
```

---

## UC02: Đăng nhập hệ thống

```plantuml
@startuml SD_UC02_DangNhapHeThong
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "LoginPage.jsx" as UI
control "ClientController" as ClientCtrl
control "AuthController" as Ctrl
control "AuthService" as Svc
control "Redis" as Redis
entity "Account" as Account
entity "User" as UserEntity
entity "RefreshToken" as Token

activate User
User -> UI : nhập email, password & nhấn Đăng nhập
activate UI
UI -> ClientCtrl : login(email, password)
activate ClientCtrl
ClientCtrl -> Ctrl : POST /api/v1/auth/login
activate Ctrl
Ctrl -> Ctrl : login()
Ctrl -> Svc : login(email, password)
activate Svc

Svc -> Redis : checkRateLimit(ip)
activate Redis
Redis --> Svc : allowed
deactivate Redis

Svc -> Account : findOne({email, role='USER'})
activate Account
Account --> Svc : account
deactivate Account

Svc -> Svc : verifyPassword & checkActive()

alt Sai thông tin hoặc tài khoản bị khóa
  Svc --> Ctrl : throw Error(401 / 403)
  Ctrl --> ClientCtrl : error response
  ClientCtrl --> UI : return error
  UI --> User : hiển thị thông báo lỗi đăng nhập
else Hợp lệ
  Svc -> UserEntity : findOne({account_id})
  activate UserEntity
  UserEntity --> Svc : user
  deactivate UserEntity

  Svc -> Svc : generateAccessToken() & generateRefreshToken()
  Svc -> Token : create({account_id, token_hash, device_info, expires_at})
  activate Token
  Token --> Svc : savedToken
  deactivate Token

  Svc --> Ctrl : return {user, access_token} + Cookie refreshToken
  Ctrl --> ClientCtrl : 200 OK
  ClientCtrl --> UI : lưu phiên & kết nối Socket.IO
  UI --> User : chuyển đến trang chủ (/feed)
end

deactivate Svc
deactivate Ctrl
deactivate ClientCtrl
deactivate UI
deactivate User
@enduml
```

---

## UC03: Xem thông báo

```plantuml
@startuml SD_UC03_XemThongBao
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "NotificationsPage.jsx" as UI
control "ClientController" as ClientCtrl
control "NotificationController" as Ctrl
control "NotificationService" as Svc
control "Redis" as Redis
entity "Notification" as Notif

activate User
User -> UI : mở danh sách thông báo
activate UI
UI -> ClientCtrl : getNotifications(page)
activate ClientCtrl
ClientCtrl -> Ctrl : GET /api/v1/notifications
activate Ctrl
Ctrl -> Svc : getNotifications(userId) & getUnreadCount(userId)
activate Svc

Svc -> Redis : get("cache:unread:{userId}")
activate Redis
Redis --> Svc : cachedCount / null
deactivate Redis

Svc -> Notif : findAndCountAll({recipient_id: userId}, order created_at DESC)
activate Notif
Notif --> Svc : notifications[]
deactivate Notif

Svc --> Ctrl : return {items, unread_count}
deactivate Svc
Ctrl --> ClientCtrl : 200 OK
deactivate Ctrl
ClientCtrl --> UI : return notifications[]
deactivate ClientCtrl
UI --> User : hiển thị danh sách thông báo (chưa đọc / đã đọc)

User -> UI : nhấn vào 1 thông báo để xem chi tiết
UI -> ClientCtrl : markAsRead(notificationId)
activate ClientCtrl
ClientCtrl -> Ctrl : PUT /api/v1/notifications/:id/read
activate Ctrl
Ctrl -> Svc : markAsRead(userId, notificationId)
activate Svc
Svc -> Notif : update({is_read: true})
activate Notif
Notif --> Svc : updated
deactivate Notif
Svc -> Redis : del("cache:unread:{userId}")
activate Redis
Redis --> Svc : deleted
deactivate Redis
Svc --> Ctrl : return success
deactivate Svc
Ctrl --> ClientCtrl : 200 OK
deactivate Ctrl
ClientCtrl --> UI : cập nhật badge & điều hướng tới đích (bài viết / chat / bạn bè)
deactivate ClientCtrl
UI --> User : hiển thị nội dung đích
deactivate UI
deactivate User
@enduml
```

---

## UC04: Quản lý bạn bè

```plantuml
@startuml SD_UC04_QuanLyBanBe
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "FriendsPage.jsx" as UI
control "ClientController" as ClientCtrl
control "FriendController" as Ctrl
control "FriendService" as Svc
entity "UserBlock" as Block
entity "FriendRequest" as Req
entity "Friendship" as Friend
entity "Notification" as Notif

activate User
alt Gửi lời mời kết bạn
  User -> UI : nhấn "Kết bạn" với người dùng đích
  activate UI
  UI -> ClientCtrl : sendRequest(receiverId)
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/friends/requests
  activate Ctrl
  Ctrl -> Svc : sendRequest(senderId, receiverId)
  activate Svc
  Svc -> Block : checkBlockedEither(senderId, receiverId)
  activate Block
  Block --> Svc : false
  deactivate Block
  Svc -> Req : create({sender_id, receiver_id, status='PENDING'})
  activate Req
  Req --> Svc : friendRequest
  deactivate Req
  Svc -> Notif : create({recipient_id: receiverId, type='FRIEND_REQUEST'})
  activate Notif
  Notif --> Svc : notif
  deactivate Notif
  Svc --> Ctrl : return friendRequest
  deactivate Svc
  Ctrl --> ClientCtrl : 201 Created
  deactivate Ctrl
  ClientCtrl --> UI : cập nhật nút "Đã gửi lời mời"
  deactivate ClientCtrl
  UI --> User : hiển thị trạng thái đã gửi lời mời
  deactivate UI

else Chấp nhận lời mời kết bạn
  User -> UI : nhấn "Chấp nhận" lời mời
  activate UI
  UI -> ClientCtrl : acceptRequest(requestId)
  activate ClientCtrl
  ClientCtrl -> Ctrl : PUT /api/v1/friends/requests/:requestId/accept
  activate Ctrl
  Ctrl -> Svc : acceptRequest(requestId, userId)
  activate Svc
  Svc -> Req : update({status: 'ACCEPTED'})
  activate Req
  Req --> Svc : updatedReq
  deactivate Req
  Svc -> Friend : create({user_id_1, user_id_2})
  activate Friend
  Friend --> Svc : friendship
  deactivate Friend
  Svc -> Notif : create({recipient_id: senderId, type='FRIEND_ACCEPT'})
  activate Notif
  Notif --> Svc : notif
  deactivate Notif
  Svc --> Ctrl : return friendship
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : cập nhật danh sách bạn bè
  deactivate ClientCtrl
  UI --> User : hiển thị trạng thái "Bạn bè"
  deactivate UI

else Chặn hoặc Hủy kết bạn
  User -> UI : chọn "Hủy kết bạn" hoặc "Chặn người dùng"
  activate UI
  UI -> ClientCtrl : unfriend / blockUser(targetId)
  activate ClientCtrl
  ClientCtrl -> Ctrl : DELETE /api/v1/friends/:id hoặc POST /friends/block
  activate Ctrl
  Ctrl -> Svc : unfriend / blockUser()
  activate Svc
  Svc -> Friend : destroy(quan hệ bạn bè)
  activate Friend
  Friend --> Svc : deleted
  deactivate Friend
  opt Chọn chặn người dùng
    Svc -> Block : create({blocker_id, blocked_id})
    activate Block
    Block --> Svc : blockRecord
    deactivate Block
  end
  Svc --> Ctrl : return success
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : cập nhật danh sách bạn bè / chặn
  deactivate ClientCtrl
  UI --> User : hiển thị kết quả thao tác
  deactivate UI
end
deactivate User
@enduml
```

---

## UC05: Tương tác với bài viết

```plantuml
@startuml SD_UC05_TuongTacVoiBaiViet
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "FeedPage.jsx / PostCard.jsx" as UI
control "ClientController" as ClientCtrl
control "PostController" as Ctrl
control "PostService" as Svc
entity "Post" as Post
entity "PostMedia" as Media
entity "PostReaction" as Reaction
entity "Notification" as Notif
control "Socket.IO" as Socket

activate User
alt Đăng bài viết mới (kèm ảnh/video)
  User -> UI : nhập nội dung, chọn ảnh/video, quyền riêng tư & nhấn Đăng
  activate UI
  UI -> ClientCtrl : createPost(formData)
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/posts
  activate Ctrl
  Ctrl -> Svc : createPost(userId, content, visibility, files)
  activate Svc
  Svc -> Post : create({user_id, content, visibility})
  activate Post
  Post --> Svc : post
  deactivate Post
  opt Có ảnh/video đính kèm
    Svc -> Media : bulkCreate({post_id, url, type, order_index})
    activate Media
    Media --> Svc : mediaList[]
    deactivate Media
  end
  Svc --> Ctrl : return createdPost
  deactivate Svc
  Ctrl --> ClientCtrl : 201 Created
  deactivate Ctrl
  ClientCtrl --> UI : chèn bài viết lên đầu bảng tin
  deactivate ClientCtrl
  UI --> User : hiển thị bài viết mới
  deactivate UI

else Thả / Đổi / Gỡ cảm xúc bài viết (6 loại cảm xúc)
  User -> UI : chọn biểu tượng cảm xúc (LIKE/LOVE/HAHA/WOW/SAD/ANGRY)
  activate UI
  UI -> ClientCtrl : toggleReaction(postId, type)
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/posts/:postId/reactions
  activate Ctrl
  Ctrl -> Svc : toggleReaction(postId, userId, type)
  activate Svc
  Svc -> Post : findOne({post_id, is_deleted: false}) & canViewPost()
  activate Post
  Post --> Svc : post
  deactivate Post
  Svc -> Reaction : create / update(type) / destroy
  activate Reaction
  Reaction --> Svc : reactionSummary
  deactivate Reaction
  Svc -> Socket : emit("post_reactions_updated", {post_id})
  activate Socket
  Socket --> Svc : broadcasted
  deactivate Socket
  opt Tạo cảm xúc mới
    Svc -> Notif : create({recipient_id: post.user_id, type='POST_LIKE'})
    activate Notif
    Notif --> Svc : notif
    deactivate Notif
  end
  Svc --> Ctrl : return {my_reaction, reactions_count}
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : cập nhật nút cảm xúc & tổng lượt tương tác
  deactivate ClientCtrl
  UI --> User : hiển thị trạng thái cảm xúc mới
  deactivate UI
end
deactivate User
@enduml
```

---

## UC06: Quản lý bình luận

```plantuml
@startuml SD_UC06_QuanLyBinhLuan
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "CommentsSection.jsx" as UI
control "ClientController" as ClientCtrl
control "CommentController" as Ctrl
control "CommentService" as Svc
entity "Post" as Post
entity "Comment" as Comment
entity "Notification" as Notif

activate User
alt Thêm bình luận hoặc trả lời bình luận
  User -> UI : nhập nội dung bình luận & nhấn Gửi
  activate UI
  UI -> ClientCtrl : createComment(postId, content, parentCommentId)
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/posts/:postId/comments
  activate Ctrl
  Ctrl -> Svc : createComment(postId, userId, payload)
  activate Svc
  Svc -> Post : findOne({post_id, is_deleted: false}) & canViewPost()
  activate Post
  Post --> Svc : post
  deactivate Post
  Svc -> Comment : create({post_id, user_id, parent_comment_id, content})
  activate Comment
  Comment --> Svc : comment
  deactivate Comment
  Svc -> Notif : create({recipient_id: post.user_id, type='POST_COMMENT'})
  activate Notif
  Notif --> Svc : notif
  deactivate Notif
  Svc --> Ctrl : return createdComment
  deactivate Svc
  Ctrl --> ClientCtrl : 201 Created
  deactivate Ctrl
  ClientCtrl --> UI : thêm bình luận vào danh sách
  deactivate ClientCtrl
  UI --> User : hiển thị bình luận mới
  deactivate UI

else Sửa hoặc Xóa bình luận
  User -> UI : chọn Sửa hoặc Xóa bình luận của mình
  activate UI
  UI -> ClientCtrl : updateComment / deleteComment(commentId)
  activate ClientCtrl
  ClientCtrl -> Ctrl : PUT / DELETE /api/v1/comments/:commentId
  activate Ctrl
  Ctrl -> Svc : updateComment / deleteComment(commentId, userId)
  activate Svc
  Svc -> Comment : findByPk(commentId) & kiểm tra quyền sở hữu
  activate Comment
  Comment --> Svc : comment
  deactivate Comment
  Svc -> Comment : update({content}) hoặc update({is_deleted: true})
  activate Comment
  Comment --> Svc : updatedComment
  deactivate Comment
  Svc --> Ctrl : return result
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : cập nhật / gỡ bình luận trên giao diện
  deactivate ClientCtrl
  UI --> User : hiển thị danh sách bình luận đã cập nhật
  deactivate UI
end
deactivate User
@enduml
```

---

## UC07: Chỉnh sửa thông tin cá nhân

```plantuml
@startuml SD_UC07_ChinhSuaThongTinCaNhan
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "MyProfilePage.jsx" as UI
control "ClientController" as ClientCtrl
control "AccountController" as Ctrl
control "AccountService" as Svc
control "FileStorage" as Storage
entity "User" as UserEntity
entity "UserProfile" as Profile

activate User
User -> UI : chỉnh sửa họ tên, bio, học vấn, công việc, sở thích, quyền riêng tư / ảnh đại diện
activate UI
UI -> ClientCtrl : updatePersonalInfo(data, avatarFile)
activate ClientCtrl
ClientCtrl -> Ctrl : PUT /api/v1/account/me & /me/profile & /me/avatar
activate Ctrl
Ctrl -> Ctrl : validate(accountValidator)
Ctrl -> Svc : updateUser / updateProfile / updateAvatar
activate Svc

opt Có thay đổi ảnh đại diện / ảnh bìa
  Svc -> Storage : saveImage(avatarFile)
  activate Storage
  Storage --> Svc : newImageUrl
  deactivate Storage
end

Svc -> UserEntity : update({full_name, date_of_birth, gender, bio, location, avatar_url})
activate UserEntity
UserEntity --> Svc : updatedUser
deactivate UserEntity

Svc -> Profile : update({phone_number, education, work, interests, privacy_level})
activate Profile
Profile --> Svc : updatedProfile
deactivate Profile

Svc --> Ctrl : return {user, profile}
deactivate Svc
Ctrl --> ClientCtrl : 200 OK
deactivate Ctrl
ClientCtrl --> UI : cập nhật dữ liệu trang cá nhân
deactivate ClientCtrl
UI --> User : hiển thị hồ sơ cá nhân mới
deactivate UI
deactivate User
@enduml
```

---

## UC08: Tương tác với câu chuyện (story)

```plantuml
@startuml SD_UC08_TuongTacVoiStory
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng" as User
boundary "StoryView.jsx" as UI
control "ClientController" as ClientCtrl
control "StoryController" as Ctrl
control "StoryService" as Svc
control "FileStorage" as Storage
entity "Story" as Story
entity "StoryViewer" as Viewer

activate User
alt Đăng Story mới (hết hạn sau 24 giờ)
  User -> UI : chọn ảnh/video, nhập caption & nhấn Đăng Story
  activate UI
  UI -> ClientCtrl : createStory(file, caption)
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/stories
  activate Ctrl
  Ctrl -> Svc : createStory(userId, file, caption)
  activate Svc
  Svc -> Storage : saveFile(file, "stories")
  activate Storage
  Storage --> Svc : {media_url, media_type}
  deactivate Storage
  Svc -> Story : create({user_id, media_url, media_type, caption, expires_at: now + 24h})
  activate Story
  Story --> Svc : story
  deactivate Story
  Svc --> Ctrl : return story
  deactivate Svc
  Ctrl --> ClientCtrl : 201 Created
  deactivate Ctrl
  ClientCtrl --> UI : cập nhật thanh Story
  deactivate ClientCtrl
  UI --> User : hiển thị Story vừa đăng
  deactivate UI

else Xem Story của bạn bè
  User -> UI : nhấn mở Story của bạn bè
  activate UI
  UI -> ClientCtrl : viewStory(storyId)
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/stories/:storyId/view
  activate Ctrl
  Ctrl -> Svc : markViewed(storyId, userId)
  activate Svc
  Svc -> Story : findOne({story_id, expires_at > now})
  activate Story
  Story --> Svc : story
  deactivate Story
  Svc -> Viewer : findOrCreate({story_id, viewer_id: userId, viewed_at: now})
  activate Viewer
  Viewer --> Svc : viewRecord
  deactivate Viewer
  Svc --> Ctrl : return {viewed: true}
  deactivate Svc
  Ctrl --> ClientCtrl : 200 OK
  deactivate Ctrl
  ClientCtrl --> UI : đánh dấu Story đã xem
  deactivate ClientCtrl
  UI --> User : phát nội dung ảnh/video Story
  deactivate UI
end
deactivate User
@enduml
```

---

## UC09: Nhắn tin, gọi điện

```plantuml
@startuml SD_UC09_NhanTinGoiDien
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người gửi / Gọi" as UserA
boundary "MessagesPage.jsx / VideoCallModal.jsx" as UI
control "ClientController" as ClientCtrl
control "ConversationController / CallController" as Ctrl
control "MessageService / CallService" as Svc
entity "Conversation" as Conv
entity "Message" as Msg
entity "MessageAttachment" as Attach
entity "CallLog" as CallLog
control "Socket.IO (Signaling)" as Socket
actor "Người nhận" as UserB

activate UserA
alt Luồng 1: Gửi tin nhắn thời gian thực (Text / Ảnh / Tệp)
  UserA -> UI : nhập tin nhắn hoặc chọn tệp & nhấn Gửi
  activate UI
  UI -> ClientCtrl : sendMessage(conversationId, content, files)
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/conversations/:id/messages
  activate Ctrl
  Ctrl -> Svc : send(conversationId, senderId, content, files)
  activate Svc
  Svc -> Conv : checkMemberAccess(conversationId, senderId)
  activate Conv
  Conv --> Svc : conversation
  deactivate Conv
  Svc -> Msg : create({conversation_id, sender_id, content, type})
  activate Msg
  Msg --> Svc : message
  deactivate Msg
  opt Có tệp đính kèm
    Svc -> Attach : bulkCreate({message_id, url, file_name, mime_type})
    activate Attach
    Attach --> Svc : attachments[]
    deactivate Attach
  end
  Svc -> Socket : emit("new_message", message) tới room conversation
  activate Socket
  Socket -->> UserB : nhận tin nhắn mới realtime
  deactivate Socket
  Svc --> Ctrl : return message
  deactivate Svc
  Ctrl --> ClientCtrl : 201 Created
  deactivate Ctrl
  ClientCtrl --> UI : hiển thị tin nhắn đã gửi
  deactivate ClientCtrl
  UI --> UserA : cập nhật khung trò chuyện
  deactivate UI

else Luồng 2: Gọi âm thanh / Gọi video (WebRTC)
  UserA -> UI : nhấn nút Gọi thoại / Gọi video
  activate UI
  UI -> ClientCtrl : startCall(conversationId, type='AUDIO'|'VIDEO')
  activate ClientCtrl
  ClientCtrl -> Ctrl : POST /api/v1/conversations/:id/calls
  activate Ctrl
  Ctrl -> Svc : createCall(conversationId, callerId, type)
  activate Svc
  Svc -> CallLog : create({conversation_id, caller_id, type, status='MISSED'})
  activate CallLog
  CallLog --> Svc : callLog
  deactivate CallLog
  Svc -> Socket : emit("incoming_call", {call_id, type, caller})
  activate Socket
  Socket -->> UserB : đổ chuông cuộc gọi đến
  UserB -> Socket : emit("call_answer" & WebRTC SDP/ICE)
  activate UserB
  Socket -->> ClientCtrl : chuyển tiếp tín hiệu WebRTC P2P
  deactivate Socket
  Svc --> Ctrl : return callLog
  deactivate Svc
  Ctrl --> ClientCtrl : 201 Created
  deactivate Ctrl
  note over ClientCtrl, UserB : Kết nối âm thanh/video trực tiếp (WebRTC) → Khi kết thúc cập nhật CallLog(status='ENDED', duration_seconds)
  ClientCtrl --> UI : kết thúc cuộc gọi & lưu lịch sử
  deactivate ClientCtrl
  UI --> UserA : hiển thị thời lượng cuộc gọi
  deactivate UserB
  deactivate UI
end
deactivate UserA
@enduml
```

---

## UC10: Chức năng hẹn hò

```plantuml
@startuml SD_UC10_ChucNangHenHo
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Người dùng A" as UserA
boundary "DatingPage.jsx" as UI
control "ClientController" as ClientCtrl
control "DatingController" as Ctrl
control "MatchService / SwipeService" as Svc
control "AI Matching Service" as AI
entity "DatingProfile" as DProfile
entity "DatingPreference" as DPref
entity "SwipeInteraction" as Swipe
entity "DatingMatch" as Match
entity "Conversation" as Conv
entity "Notification" as Notif

activate UserA
' === Bước 1: Tải danh sách gợi ý tương thích ===
UserA -> UI : mở phân hệ Hẹn hò (/dating)
activate UI
UI -> ClientCtrl : getSuggestions()
activate ClientCtrl
ClientCtrl -> Ctrl : GET /api/v1/dating/suggestions
activate Ctrl
Ctrl -> Svc : getSuggestions(userId)
activate Svc
Svc -> DProfile : findOne({user_id, is_active: true})
activate DProfile
DProfile --> Svc : myProfile
deactivate DProfile
Svc -> DPref : findOne({dating_profile_id})
activate DPref
DPref --> Svc : preferences (tuổi, giới tính, khoảng cách)
deactivate DPref
Svc -> DProfile : findCandidates(thỏa tiêu chí hai chiều & chưa vuốt)
activate DProfile
DProfile --> Svc : candidates[]
deactivate DProfile
Svc -> AI : rankCompatibility(userId, candidates[])
activate AI
AI --> Svc : rankedCandidates[]
deactivate AI
Svc --> Ctrl : return rankedCandidates[]
deactivate Svc
Ctrl --> ClientCtrl : 200 OK
deactivate Ctrl
ClientCtrl --> UI : hiển thị thẻ hồ sơ gợi ý
deactivate ClientCtrl
UI --> UserA : xem hồ sơ gợi ý

' === Bước 2: Tương tác vuốt & Tự động ghép đôi ===
UserA -> UI : nhấn Bỏ qua (LEFT) / Thích (RIGHT) / Thích nổi bật (SUPER)
UI -> ClientCtrl : swipe(targetUserId, direction)
activate ClientCtrl
ClientCtrl -> Ctrl : POST /api/v1/dating/swipe
activate Ctrl
Ctrl -> Svc : swipe(userA_id, targetUserId, direction)
activate Svc
Svc -> Swipe : create({swiper_id: userA_id, swiped_id: targetUserId, direction})
activate Swipe
Swipe --> Svc : savedSwipe
deactivate Swipe

opt direction là RIGHT hoặc SUPER
  Svc -> Swipe : findOne({swiper_id: targetUserId, swiped_id: userA_id, direction IN ['RIGHT','SUPER']})
  activate Swipe
  Swipe --> Svc : reciprocalSwipe
  deactivate Swipe

  alt Đối phương cũng đã thích lại (Tương hợp thành công)
    Svc -> Match : create({user_id_1, user_id_2, is_active: true})
    activate Match
    Match --> Svc : datingMatch
    deactivate Match
    Svc -> Conv : create({type='DIRECT', dating_match_id: datingMatch.match_id})
    activate Conv
    Conv --> Svc : datingConversation
    deactivate Conv
    Svc -> Notif : create(thông báo DATING_MATCH cho cả 2 người)
    activate Notif
    Notif --> Svc : notifications
    deactivate Notif
  end
end

Svc --> Ctrl : return {direction, is_match, match}
deactivate Svc
Ctrl --> ClientCtrl : 200 OK
deactivate Ctrl
ClientCtrl --> UI : mở hộp thoại Tương hợp (nếu match) hoặc chuyển hồ sơ tiếp theo
deactivate ClientCtrl
UI --> UserA : hiển thị kết quả tương tác
deactivate UI
deactivate UserA
@enduml
```

---

## UC11: Đăng nhập quản trị viên

```plantuml
@startuml SD_UC11_DangNhapQuanTriVien
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Quản trị viên (Admin)" as Admin
boundary "AdminLoginPage.jsx" as UI
control "ClientController" as ClientCtrl
control "AuthController" as Ctrl
control "AuthService" as Svc
entity "Account" as Account
entity "AdminProfile" as AdminProf
entity "RefreshToken" as Token

activate Admin
Admin -> UI : nhập email, password quản trị & nhấn Đăng nhập
activate UI
UI -> ClientCtrl : adminLogin(email, password)
activate ClientCtrl
ClientCtrl -> Ctrl : POST /api/v1/auth/login
activate Ctrl
Ctrl -> Ctrl : login()
Ctrl -> Svc : login(email, password)
activate Svc

Svc -> Account : findOne({email})
activate Account
Account --> Svc : account
deactivate Account

Svc -> Svc : verifyPassword() & check(account.role == 'ADMIN' && is_active)

alt Không đúng mật khẩu hoặc không phải quyền ADMIN
  Svc --> Ctrl : throw Error(401 / 403 Forbidden)
  Ctrl --> ClientCtrl : error response
  ClientCtrl --> UI : return error
  UI --> Admin : hiển thị thông báo không có quyền truy cập quản trị
else Hợp lệ (role = ADMIN)
  Svc -> AdminProf : findOne({account_id})
  activate AdminProf
  AdminProf --> Svc : adminProfile (department, permissions[])
  deactivate AdminProf

  Svc -> Svc : generateAccessToken(role='ADMIN') & generateRefreshToken()
  Svc -> Token : create({account_id, token_hash, expires_at})
  activate Token
  Token --> Svc : savedToken
  deactivate Token

  Svc --> Ctrl : return {account, adminProfile, access_token}
  Ctrl --> ClientCtrl : 200 OK
  ClientCtrl --> UI : lưu phiên quản trị
  UI --> Admin : chuyển hướng vào trang Quản trị (AdminDashboard)
end

deactivate Svc
deactivate Ctrl
deactivate ClientCtrl
deactivate UI
deactivate Admin
@enduml
```

---

## UC12: Quản lý cho quản trị viên

```plantuml
@startuml SD_UC12_QuanLyChoQuanTriVien
autonumber
skinparam shadowing false
skinparam sequenceArrowThickness 1.2
skinparam sequenceLifeLineBorderColor #1F4E79
skinparam sequenceLifeLineBackgroundColor #9BC2E6
skinparam actorBackgroundColor #9BC2E6
skinparam actorBorderColor #1F4E79
skinparam boundaryBackgroundColor #9BC2E6
skinparam boundaryBorderColor #1F4E79
skinparam controlBackgroundColor #9BC2E6
skinparam controlBorderColor #1F4E79
skinparam entityBackgroundColor #9BC2E6
skinparam entityBorderColor #1F4E79
skinparam sequenceArrowColor #1F4E79

actor "Quản trị viên (Admin)" as Admin
boundary "AdminDashboard.jsx" as UI
control "ClientController" as ClientCtrl
control "AdminController" as Ctrl
control "AdminService" as Svc
entity "UserReport" as Report
entity "AiCensorshipLog" as CensorLog
entity "Post" as Post
entity "TrustScore" as Trust
entity "Account" as Account
entity "Notification" as Notif

activate Admin
' === Bước 1: Xem danh sách báo cáo & log AI kiểm duyệt ===
Admin -> UI : mở màn hình Kiểm duyệt & Quản lý tài khoản
activate UI
UI -> ClientCtrl : getModerationQueue()
activate ClientCtrl
ClientCtrl -> Ctrl : GET /api/v1/admin/moderation (JWT role=ADMIN)
activate Ctrl
Ctrl -> Svc : getModerationQueue()
activate Svc
Svc -> Report : findAll({status: 'PENDING'})
activate Report
Report --> Svc : reports[]
deactivate Report
Svc -> CensorLog : findAll({result: ['FLAGGED', 'BLOCKED']})
activate CensorLog
CensorLog --> Svc : aiLogs[]
deactivate CensorLog
Svc --> Ctrl : return {reports, aiLogs}
deactivate Svc
Ctrl --> ClientCtrl : 200 OK
deactivate Ctrl
ClientCtrl --> UI : hiển thị danh sách báo cáo & nội dung AI cảnh báo
deactivate ClientCtrl
UI --> Admin : xem xét bằng chứng vi phạm

' === Bước 2: Ra quyết định xử lý ===
Admin -> UI : chọn hành động (Bỏ qua / Ẩn xóa bài viết / Trừ Trust Score / Khóa tài khoản)
UI -> ClientCtrl : resolveViolation(reportId, action)
activate ClientCtrl
ClientCtrl -> Ctrl : PUT /api/v1/admin/reports/:reportId/resolve
activate Ctrl
Ctrl -> Svc : resolveViolation(reportId, action)
activate Svc

alt Không vi phạm (DISMISSED)
  Svc -> Report : update({status: 'DISMISSED'})
  activate Report
  Report --> Svc : updated
  deactivate Report
else Xác nhận vi phạm (RESOLVED)
  opt Ẩn / Xóa nội dung vi phạm
    Svc -> Post : update({is_deleted: true})
    activate Post
    Post --> Svc : deletedPost
    deactivate Post
  end
  Svc -> Trust : giảm score & cập nhật level (HIGH/MEDIUM/LOW/BANNED)
  activate Trust
  Trust --> Svc : updatedTrust
  deactivate Trust
  opt Vi phạm nghiêm trọng → Khóa tài khoản
    Svc -> Account : update({is_active: false})
    activate Account
    Account --> Svc : lockedAccount
    deactivate Account
  end
  Svc -> Report : update({status: 'RESOLVED'})
  activate Report
  Report --> Svc : resolvedReport
  deactivate Report
  Svc -> Notif : create({recipient_id: reportedUserId, type='SYSTEM', thông báo kết quả xử lý})
  activate Notif
  Notif --> Svc : notif
  deactivate Notif
end

Svc --> Ctrl : return result
deactivate Svc
Ctrl --> ClientCtrl : 200 OK
deactivate Ctrl
ClientCtrl --> UI : cập nhật trạng thái hàng đợi
deactivate ClientCtrl
UI --> Admin : hiển thị thông báo đã xử lý thành công
deactivate UI
deactivate Admin
@enduml
```

