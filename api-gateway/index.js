require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { createProxyMiddleware } = require('http-proxy-middleware');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 8000;
const TARGET_SERVER = process.env.TARGET_SERVER || 'http://localhost:3000';
const JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || 'your_access_secret_key_here_change_in_production';

// ===== 1. SECURITY & TRACING MIDDLEWARE =====
app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_URL || '*',
  credentials: true,
}));

// Generate unique X-Request-Id for tracing
app.use((req, res, next) => {
  const requestId = req.headers['x-request-id'] || crypto.randomUUID();
  req.id = requestId;
  res.setHeader('X-Request-Id', requestId);
  next();
});

// Custom Morgan Tokens for distinct API Gateway observability
morgan.token('req-id', (req) => (req.id ? req.id.slice(0, 8) : '--------'));
morgan.token('user-badge', (req) => {
  if (req.user && (req.user.userId || req.user.accountId)) {
    return `[User:${req.user.userId || req.user.accountId}]`;
  }
  return '[Guest]';
});
morgan.token('real-ip', (req) => {
  return req.headers['x-forwarded-for'] || req.socket.remoteAddress || '-';
});

app.use(
  morgan('🛡️ [API-GW] [:date[iso]] [:req-id] :user-badge :method :url :status :response-time ms (Client: :real-ip)')
);

// ===== 2. RATE LIMITING (CHỐNG DDOS & SPAM) =====
// Rate limit chung cho toàn bộ API
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 phút
  max: 300, // tối đa 300 requests / 15 phút
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'API Gateway: Quá nhiều request từ IP của bạn. Vui lòng thử lại sau ít phút.',
    code: 'RATE_LIMIT_EXCEEDED',
  },
});
app.use('/api', generalLimiter);

// Rate limit nghiêm ngặt cho Auth (chống brute force login / register)
const authLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 phút
  max: 10, // tối đa 10 lần / phút
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'API Gateway: Quá nhiều thao tác đăng nhập/đăng ký. Vui lòng đợi 1 phút.',
    code: 'AUTH_RATE_LIMIT_EXCEEDED',
  },
});
app.use('/api/v1/auth/login', authLimiter);
app.use('/api/v1/auth/register', authLimiter);
app.use('/api/v1/auth/forgot-password', authLimiter);

// ===== 3. HEALTH CHECK =====
app.get('/api-gateway/health', (req, res) => {
  res.json({
    status: 'UP',
    service: 'API Gateway',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    targetServer: TARGET_SERVER,
  });
});

// ===== 4. CENTRALIZED AUTH & TOKEN INSPECTION =====
const verifyTokenMiddleware = (req, res, next) => {
  // Toàn bộ các route auth và health check là public
  const isAuthRoute = req.path.startsWith('/api/v1/auth/');
  const isHealthCheck = req.path === '/api-gateway/health' || req.path === '/api/health';
  const isPublic = isAuthRoute || isHealthCheck;

  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;

  if (token) {
    try {
      const decoded = jwt.verify(token, JWT_ACCESS_SECRET);
      req.user = decoded;
      req.headers['x-user-id'] = decoded.userId || '';
      req.headers['x-account-id'] = decoded.accountId || '';
      req.headers['x-user-role'] = decoded.role || '';
    } catch (err) {
      if (!isPublic) {
        return res.status(401).json({
          success: false,
          message: 'API Gateway: Token không hợp lệ hoặc đã hết hạn.',
          code: 'UNAUTHORIZED',
        });
      }
    }
  }

  next();
};

app.use(verifyTokenMiddleware);

// ===== 5. REVERSE PROXY DISPATCHER =====
const proxyOptions = {
  target: TARGET_SERVER,
  changeOrigin: true,
  ws: false, // WebSocket được Nginx chuyển thẳng sang Backend
  pathRewrite: {
    '^/': '/api/', // Khôi phục tiền tố /api bị Express app.use('/api') bóc tách
  },
  on: {
    proxyReq: (proxyReq, req) => {
      // Đính kèm ID truy vết và thông tin User đã giải mã sang Backend
      if (req.id) {
        proxyReq.setHeader('x-request-id', req.id);
      }
      if (req.user) {
        if (req.user.userId) proxyReq.setHeader('x-user-id', req.user.userId);
        if (req.user.accountId) proxyReq.setHeader('x-account-id', req.user.accountId);
        if (req.user.role) proxyReq.setHeader('x-user-role', req.user.role);
      }
    },
    error: (err, req, res) => {
      console.error(`[API Gateway Error] Failed to proxy to ${TARGET_SERVER}:`, err.message);
      if (!res.headersSent) {
        res.status(502).json({
          success: false,
          message: 'API Gateway: Bad Gateway. Không thể kết nối tới Core Backend Service.',
          error: err.message,
        });
      }
    },
  },
};

// Dispatch toàn bộ /api sang Core Backend
app.use('/api', createProxyMiddleware(proxyOptions));

// ===== 6. 404 & ERROR HANDLING =====
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `API Gateway: Route ${req.originalUrl} not found`,
    code: 'ROUTE_NOT_FOUND',
  });
});

app.use((err, req, res, next) => {
  console.error('[API Gateway Unhandled Error]:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'API Gateway Internal Server Error',
  });
});

app.listen(PORT, () => {
  console.log(`🛡️  API Gateway running on port ${PORT}`);
  console.log(`🔗 Proxying /api traffic to: ${TARGET_SERVER}`);
});

module.exports = app;

