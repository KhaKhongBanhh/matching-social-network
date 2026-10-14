# 🔧 PHASE 1: SETUP PROJECT FOUNDATION

> Thiết lập nền tảng dự án backend - Express App, Sequelize Models, Socket.IO, Utilities

---

## 📌 TỔNG QUAN

Phase này xây dựng nền tảng cho toàn bộ backend, bao gồm:
- Cấu hình Express App với đầy đủ middleware
- Tạo tất cả Sequelize Models tương ứng với 9 database schemas
- Thiết lập Socket.IO server
- Tạo các utility functions dùng chung

---

## 📦 BƯỚC 1.1: CẤU HÌNH EXPRESS APP

### Mục tiêu
Thiết lập Express application với đầy đủ middleware cơ bản, global error handler, và cấu trúc routing.

### Các bước thực hiện

#### 1.1.1. Cài đặt các package bổ sung cần thiết

```bash
npm install bcryptjs jsonwebtoken nodemailer cookie-parser
npm install --save-dev dotenv
```

| Package | Mục đích |
|---|---|
| `bcryptjs` | Hash password |
| `jsonwebtoken` | Tạo/verify JWT token |
| `nodemailer` | Gửi email (OTP, verify) |
| `cookie-parser` | Parse cookies (refresh token) |

#### 1.1.2. Cấu trúc file `index.js` (Entry point)

Cập nhật file `server/index.js` với nội dung sau:

```javascript
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const http = require('http');

const app = express();
const server = http.createServer(app);
const port = process.env.PORT || 3000;

// ===== MIDDLEWARE =====
app.use(helmet());                          // Bảo mật HTTP headers
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,                       // Cho phép gửi cookies
}));
app.use(morgan('dev'));                     // Logging HTTP requests
app.use(express.json({ limit: '10mb' }));  // Parse JSON body
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());                   // Parse cookies

// ===== ROUTES =====
// Sẽ import routes từ các modules ở đây
// app.use('/api/v1/auth', authRoutes);
// app.use('/api/v1/account', accountRoutes);
// ...

// ===== HEALTH CHECK =====
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// ===== 404 HANDLER =====
app.use((req, res, next) => {
  const error = new Error(`Route ${req.originalUrl} not found`);
  error.statusCode = 404;
  next(error);
});

// ===== GLOBAL ERROR HANDLER =====
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// ===== START SERVER =====
server.listen(port, () => {
  console.log(`🚀 Server running at http://localhost:${port}`);
});

module.exports = { app, server };
```

#### 1.1.3. Cập nhật file `.env`

Thêm các biến môi trường cần thiết:

```env
# Server
PORT=3000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# JWT
JWT_ACCESS_SECRET=your_access_secret_key_here
JWT_REFRESH_SECRET=your_refresh_secret_key_here
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Email (Nodemailer)
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USER=your_email@gmail.com
MAIL_PASS=your_app_password
MAIL_FROM=Matching Social Network <noreply@msn.com>

# (Giữ nguyên các biến DB đã có)
```

---

## 📦 BƯỚC 1.2: TẠO UTILITY FUNCTIONS

### Mục tiêu
Tạo các hàm tiện ích dùng chung cho toàn bộ project.

### Các bước thực hiện

#### 1.2.1. Tạo file `server/utils/ApiResponse.js`

Chuẩn hóa format response trả về cho client:

```javascript
class ApiResponse {
  /**
   * Response thành công
   * @param {object} res - Express response object
   * @param {number} statusCode - HTTP status code (200, 201,...)
   * @param {string} message - Thông báo
   * @param {object} data - Dữ liệu trả về
   * @param {object} meta - Metadata (pagination info,...)
   */
  static success(res, statusCode = 200, message = 'Success', data = null, meta = null) {
    const response = { success: true, message };
    if (data !== null) response.data = data;
    if (meta !== null) response.meta = meta;
    return res.status(statusCode).json(response);
  }

  /**
   * Response lỗi
   */
  static error(res, statusCode = 500, message = 'Internal Server Error', errors = null) {
    const response = { success: false, message };
    if (errors !== null) response.errors = errors;
    return res.status(statusCode).json(response);
  }
}

module.exports = ApiResponse;
```

#### 1.2.2. Tạo file `server/utils/ApiError.js`

Custom Error class với status code:

```javascript
class ApiError extends Error {
  constructor(statusCode, message, errors = null) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message, errors = null) {
    return new ApiError(400, message, errors);
  }

  static unauthorized(message = 'Unauthorized') {
    return new ApiError(401, message);
  }

  static forbidden(message = 'Forbidden') {
    return new ApiError(403, message);
  }

  static notFound(message = 'Not Found') {
    return new ApiError(404, message);
  }

  static conflict(message = 'Conflict') {
    return new ApiError(409, message);
  }

  static internal(message = 'Internal Server Error') {
    return new ApiError(500, message);
  }
}

module.exports = ApiError;
```

#### 1.2.3. Tạo file `server/utils/asyncHandler.js`

Wrapper để tự động catch async errors:

```javascript
/**
 * Wrapper cho async controller functions
 * Tự động catch errors và chuyển đến global error handler
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
```

#### 1.2.4. Tạo file `server/utils/pagination.js`

Hỗ trợ lazy fetching (cursor-based & offset pagination):

```javascript
/**
 * Tạo pagination metadata cho response
 * @param {number} page - Trang hiện tại
 * @param {number} limit - Số items mỗi trang
 * @param {number} total - Tổng số items
 */
const getPaginationMeta = (page, limit, total) => {
  const totalPages = Math.ceil(total / limit);
  return {
    current_page: page,
    per_page: limit,
    total_items: total,
    total_pages: totalPages,
    has_next: page < totalPages,
    has_prev: page > 1,
  };
};

/**
 * Parse query params cho pagination
 * @param {object} query - req.query
 * @param {number} defaultLimit - Giới hạn mặc định
 * @param {number} maxLimit - Giới hạn tối đa
 */
const parsePagination = (query, defaultLimit = 20, maxLimit = 50) => {
  let page = parseInt(query.page) || 1;
  let limit = parseInt(query.limit) || defaultLimit;

  if (page < 1) page = 1;
  if (limit < 1) limit = defaultLimit;
  if (limit > maxLimit) limit = maxLimit;

  const offset = (page - 1) * limit;
  return { page, limit, offset };
};

/**
 * Cursor-based pagination (dùng cho message, feed)
 * @param {object} query - req.query
 * @param {number} defaultLimit - Giới hạn mặc định
 */
const parseCursorPagination = (query, defaultLimit = 20) => {
  const cursor = query.cursor || null; // ID hoặc timestamp của item cuối cùng
  let limit = parseInt(query.limit) || defaultLimit;
  if (limit > 50) limit = 50;
  return { cursor, limit };
};

module.exports = { getPaginationMeta, parsePagination, parseCursorPagination };
```

#### 1.2.5. Tạo file `server/utils/emailService.js`

Service gửi email:

```javascript
const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST,
  port: process.env.MAIL_PORT,
  secure: false,
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS,
  },
});

/**
 * Gửi email
 * @param {string} to - Email người nhận
 * @param {string} subject - Tiêu đề
 * @param {string} html - Nội dung HTML
 */
const sendEmail = async (to, subject, html) => {
  const mailOptions = {
    from: process.env.MAIL_FROM,
    to,
    subject,
    html,
  };
  return transporter.sendMail(mailOptions);
};

/**
 * Gửi email xác thực
 */
const sendVerificationEmail = async (to, token) => {
  const verifyUrl = `${process.env.CLIENT_URL}/verify-email?token=${token}`;
  const html = `
    <h1>Xác thực email</h1>
    <p>Nhấn vào link dưới đây để xác thực tài khoản:</p>
    <a href="${verifyUrl}">${verifyUrl}</a>
    <p>Link này sẽ hết hạn sau 24 giờ.</p>
  `;
  return sendEmail(to, 'Xác thực tài khoản - Matching Social Network', html);
};

/**
 * Gửi OTP reset password
 */
const sendPasswordResetEmail = async (to, otp) => {
  const html = `
    <h1>Đặt lại mật khẩu</h1>
    <p>Mã OTP của bạn: <strong>${otp}</strong></p>
    <p>Mã này sẽ hết hạn sau 15 phút.</p>
  `;
  return sendEmail(to, 'Đặt lại mật khẩu - Matching Social Network', html);
};

module.exports = { sendEmail, sendVerificationEmail, sendPasswordResetEmail };
```

---

## 📦 BƯỚC 1.3: TẠO SEQUELIZE MODELS

### Mục tiêu
Tạo Sequelize models cho tất cả 54 bảng trong 9 schemas. Mỗi module có thư mục `models/` riêng.

### Nguyên tắc chung khi tạo Model

1. **Mỗi bảng = 1 file model** đặt trong `modules/<module_name>/models/`
2. **Tên file**: `<TableName>.model.js` (PascalCase)
3. **Schema mapping**: Sử dụng option `schema` trong model definition
4. **Timestamps**: Sử dụng `underscored: true` và `timestamps: true` với `createdAt: 'created_at'`, `updatedAt: 'updated_at'`
5. **Associations**: Định nghĩa trong method `associate()` static

### Cấu trúc cho mỗi module

```
modules/
├── account/
│   ├── config/           (đã có sẵn)
│   └── models/
│       ├── Account.model.js
│       ├── User.model.js
│       ├── UserProfile.model.js
│       ├── UserVerification.model.js
│       ├── AdminProfile.model.js
│       └── index.js      (export tất cả models)
├── auth/
│   ├── config/
│   └── models/
│       ├── RefreshToken.model.js
│       ├── OauthProvider.model.js
│       └── index.js
├── friend/
│   ├── config/
│   └── models/
│       ├── FriendRequest.model.js
│       ├── Friendship.model.js
│       ├── UserBlock.model.js
│       └── index.js
├── content/
│   ├── config/
│   └── models/
│       ├── Post.model.js
│       ├── PostMedia.model.js
│       ├── PostReaction.model.js
│       ├── Comment.model.js
│       ├── CommentLike.model.js
│       ├── Hashtag.model.js
│       ├── PostHashtag.model.js
│       ├── SavedPost.model.js
│       ├── Story.model.js
│       ├── StoryViewer.model.js
│       ├── PostShare.model.js
│       └── index.js
├── dating/
│   ├── config/
│   └── models/
│       ├── DatingProfile.model.js
│       ├── DatingMedia.model.js
│       ├── DatingPreference.model.js
│       ├── SwipeInteraction.model.js
│       ├── DatingMatch.model.js
│       └── index.js
├── conversation/
│   ├── config/
│   └── models/
│       ├── Conversation.model.js
│       ├── ConversationMember.model.js
│       ├── Message.model.js
│       ├── MessageReadReceipt.model.js
│       ├── MessageAttachment.model.js
│       ├── CallLog.model.js
│       ├── CallParticipant.model.js
│       └── index.js
├── notification/
│   ├── config/
│   └── models/
│       ├── Notification.model.js
│       ├── UserNotificationSetting.model.js
│       ├── UserDeviceToken.model.js
│       ├── NotificationDeliveryLog.model.js
│       └── index.js
├── advertisement/
│   ├── config/
│   └── models/
│       ├── Advertisement.model.js
│       ├── AdvertisementTargeting.model.js
│       ├── AdvertisementStat.model.js
│       ├── AdvertisementImpression.model.js
│       └── index.js
└── ai_data/
    ├── config/
    └── models/
        ├── AiDataset.model.js
        ├── AiModelVersion.model.js
        ├── AiTrainingRun.model.js
        ├── AiCensorshipLog.model.js
        ├── SentimentAnalysisLog.model.js
        ├── RecommendationCache.model.js
        ├── RecommendationLog.model.js
        ├── UserBehaviorLog.model.js
        ├── SearchLog.model.js
        ├── TrustScore.model.js
        ├── TrustScoreLog.model.js
        ├── ReportCategory.model.js
        ├── UserReport.model.js
        ├── AppealRequest.model.js
        └── index.js
```

### Ví dụ tạo Model (Account)

```javascript
// server/modules/account/models/Account.model.js
const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Account = sequelize.define('Account', {
    account_id: {
      type: DataTypes.STRING(50),
      primaryKey: true,
      defaultValue: sequelize.literal("gen_random_uuid()::text"),
    },
    username: {
      type: DataTypes.STRING(50),
      unique: true,
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING(255),
      unique: true,
      allowNull: false,
    },
    password_hash: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    role: {
      type: DataTypes.ENUM('USER', 'ADMIN'),
      defaultValue: 'USER',
      allowNull: false,
    },
    is_email_verified: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
  }, {
    tableName: 'accounts',
    schema: 'account',
    timestamps: true,
    underscored: true,  // created_at, updated_at
  });

  Account.associate = (models) => {
    Account.hasOne(models.User, { foreignKey: 'account_id', as: 'user' });
    Account.hasOne(models.AdminProfile, { foreignKey: 'account_id', as: 'adminProfile' });
    Account.hasMany(models.UserVerification, { foreignKey: 'account_id', as: 'verifications' });
    Account.hasMany(models.RefreshToken, { foreignKey: 'account_id', as: 'refreshTokens' });
    Account.hasMany(models.OauthProvider, { foreignKey: 'account_id', as: 'oauthProviders' });
  };

  return Account;
};
```

### Tạo Database Connection Manager

```javascript
// server/utils/database.js
const { Sequelize } = require('sequelize');
require('dotenv').config();

// Tạo một Sequelize instance duy nhất cho toàn bộ database
const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.ACCOUNT_DB_USER,  // Hoặc một user chung
  process.env.ACCOUNT_DB_PASS,
  {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    dialect: 'postgres',
    logging: process.env.NODE_ENV === 'development' ? console.log : false,
    pool: {
      max: 20,
      min: 5,
      acquire: 30000,
      idle: 10000,
    },
    define: {
      timestamps: true,
      underscored: true,
    },
  }
);

// Test connection
const connectDB = async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ Database connected successfully');
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    process.exit(1);
  }
};

module.exports = { sequelize, connectDB };
```

### Tạo Model Registry (Load tất cả models)

```javascript
// server/utils/modelRegistry.js
const { sequelize } = require('./database');
const path = require('path');
const fs = require('fs');

const models = {};

// Danh sách tất cả modules
const moduleNames = [
  'account', 'auth', 'friend', 'content',
  'dating', 'conversation', 'notification',
  'advertisement', 'ai_data',
];

// Load tất cả model files từ mỗi module
moduleNames.forEach((moduleName) => {
  const modelsDir = path.join(__dirname, '..', 'modules', moduleName, 'models');

  if (fs.existsSync(modelsDir)) {
    fs.readdirSync(modelsDir)
      .filter((file) => file.endsWith('.model.js'))
      .forEach((file) => {
        const model = require(path.join(modelsDir, file))(sequelize);
        models[model.name] = model;
      });
  }
});

// Thiết lập associations
Object.values(models).forEach((model) => {
  if (model.associate) {
    model.associate(models);
  }
});

module.exports = { sequelize, models };
```

---

## 📦 BƯỚC 1.4: THIẾT LẬP SOCKET.IO SERVER

### Mục tiêu
Cấu hình Socket.IO server để hỗ trợ realtime features (message, notification).

### Các bước thực hiện

#### 1.4.1. Tạo file `server/sockets/index.js`

```javascript
const { Server } = require('socket.io');

let io;

const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingTimeout: 60000,
  });

  // Middleware xác thực Socket connection
  io.use((socket, next) => {
    // TODO: Verify JWT token từ socket.handshake.auth.token
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Authentication required'));
    }
    // Verify token và gắn user info vào socket
    // socket.userId = decoded.userId;
    next();
  });

  io.on('connection', (socket) => {
    console.log(`🔌 User connected: ${socket.id}`);

    // Join room theo userId để nhận notification cá nhân
    // socket.join(`user:${socket.userId}`);

    socket.on('disconnect', () => {
      console.log(`❌ User disconnected: ${socket.id}`);
    });
  });

  return io;
};

const getIO = () => {
  if (!io) throw new Error('Socket.IO not initialized');
  return io;
};

module.exports = { initSocket, getIO };
```

#### 1.4.2. Tích hợp Socket.IO vào `index.js`

Thêm vào file `server/index.js`:

```javascript
const { initSocket } = require('./sockets');

// Sau khi tạo server
const io = initSocket(server);
```

---

## 📦 BƯỚC 1.5: TẠO MIDDLEWARE CƠ BẢN

### Mục tiêu
Tạo các middleware dùng chung: auth, validation, upload.

### Các bước thực hiện

#### 1.5.1. Tạo file `server/middlewares/auth.middleware.js`

```javascript
const jwt = require('jsonwebtoken');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Middleware xác thực JWT access token
 * Gắn req.user = { accountId, userId, role }
 */
const authenticate = asyncHandler(async (req, res, next) => {
  // 1. Lấy token từ header Authorization: Bearer <token>
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw ApiError.unauthorized('Access token is required');
  }

  const token = authHeader.split(' ')[1];

  // 2. Verify token
  try {
    const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
    req.user = {
      accountId: decoded.accountId,
      userId: decoded.userId,
      role: decoded.role,
    };
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw ApiError.unauthorized('Access token has expired');
    }
    throw ApiError.unauthorized('Invalid access token');
  }
});

/**
 * Middleware kiểm tra role
 * @param  {...string} roles - Danh sách roles được phép
 */
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw ApiError.forbidden('You do not have permission to access this resource');
    }
    next();
  };
};

module.exports = { authenticate, authorize };
```

#### 1.5.2. Tạo file `server/middlewares/validate.middleware.js`

```javascript
const { validationResult } = require('express-validator');
const ApiError = require('../utils/ApiError');

/**
 * Middleware xử lý kết quả validation từ express-validator
 * Đặt sau các validation rules trong route
 */
const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map((err) => ({
      field: err.path,
      message: err.msg,
    }));
    throw ApiError.badRequest('Validation failed', errorMessages);
  }
  next();
};

module.exports = validate;
```

#### 1.5.3. Tạo file `server/middlewares/upload.middleware.js`

```javascript
const multer = require('multer');
const path = require('path');
const ApiError = require('../utils/ApiError');

// Cấu hình lưu file tạm (hoặc dùng memory storage nếu upload cloud)
const storage = multer.memoryStorage();

// Bộ lọc file
const fileFilter = (req, file, cb) => {
  const allowedImageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  const allowedVideoTypes = ['video/mp4', 'video/mpeg', 'video/quicktime'];
  const allowedTypes = [...allowedImageTypes, ...allowedVideoTypes];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new ApiError(400, 'File type not allowed'), false);
  }
};

// Upload config
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
    files: 10,                   // Tối đa 10 files
  },
});

module.exports = upload;
```

---

## ✅ CHECKLIST PHASE 1

Khi hoàn thành Phase 1, đảm bảo:

- [ ] Express app chạy được với `npm start`
- [ ] Tất cả middleware cơ bản đã được cấu hình (helmet, cors, morgan, cookie-parser)
- [ ] Global error handler hoạt động
- [ ] Health check endpoint `GET /api/health` trả về `{ status: 'OK' }`
- [ ] Tất cả utility files đã tạo: ApiResponse, ApiError, asyncHandler, pagination, emailService
- [ ] Database connection thành công (sequelize.authenticate())
- [ ] Tất cả Sequelize models đã tạo cho 9 schemas (54 bảng)
- [ ] Model associations đã được thiết lập
- [ ] Socket.IO server đã khởi tạo
- [ ] Auth middleware (JWT) đã tạo
- [ ] Validation middleware đã tạo
- [ ] Upload middleware (Multer) đã tạo

---

## 📂 CẤU TRÚC THƯ MỤC SAU KHI HOÀN THÀNH PHASE 1

```
server/
├── config/
│   └── database.json
├── database/
│   ├── migrations/       (đã có - 9 files)
│   └── mock_data/        (đã có)
├── middlewares/
│   ├── auth.middleware.js
│   ├── validate.middleware.js
│   └── upload.middleware.js
├── modules/
│   ├── account/
│   │   ├── config/
│   │   └── models/       (5 model files)
│   ├── auth/
│   │   ├── config/
│   │   └── models/       (2 model files)
│   ├── friend/
│   │   ├── config/
│   │   └── models/       (3 model files)
│   ├── content/
│   │   ├── config/
│   │   └── models/       (11 model files)
│   ├── dating/
│   │   ├── config/
│   │   └── models/       (5 model files)
│   ├── conversation/
│   │   ├── config/
│   │   └── models/       (7 model files)
│   ├── notification/
│   │   ├── config/
│   │   └── models/       (4 model files)
│   ├── advertisement/
│   │   ├── config/
│   │   └── models/       (4 model files)
│   └── ai_data/
│       ├── config/
│       └── models/       (14 model files)
├── sockets/
│   └── index.js
├── utils/
│   ├── ApiResponse.js
│   ├── ApiError.js
│   ├── asyncHandler.js
│   ├── pagination.js
│   ├── emailService.js
│   ├── database.js
│   └── modelRegistry.js
├── .env
├── .sequelizerc
├── index.js
└── package.json
```
