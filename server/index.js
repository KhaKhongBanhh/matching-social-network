require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const http = require('http');
const multer = require('multer');

const { connectDB } = require('./utils/database');
const { UPLOAD_ROOT } = require('./utils/fileStorage');
const { models } = require('./utils/modelRegistry');
const { initSocket } = require('./sockets');

const app = express();
const server = http.createServer(app);
const port = process.env.PORT || 3000;

// ===== MIDDLEWARE =====
app.use(helmet());                          // Bảo mật HTTP headers
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,                       // Cho phép gửi cookies
}));
// User search may include an email address. Keep query values out of access logs.
const isAdminRequest = req => /^\/api\/v1\/(?:admin|reports|appeals|report-categories)(?:\/|\?|$)/i.test(req.originalUrl);
app.use(morgan('dev', { skip: isAdminRequest }));
app.use(morgan((_tokens, req, res) => `${req.method} ${req.originalUrl.split('?')[0]} ${res.statusCode}`,
  { skip: req => !isAdminRequest(req) }));
app.use(express.json({ limit: '10mb' }));  // Parse JSON body
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());                   // Parse cookies

// ===== STATIC FILES (media upload: post, story) =====
app.use('/uploads', (req, res, next) => {
  // Legacy chat files are available only through the authenticated attachment API.
  let requested;
  try { requested = require('node:path').posix.normalize(decodeURIComponent(req.path).replace(/\\/g, '/')); }
  catch { return res.sendStatus(404); }
  const folder = requested.split('/').filter(Boolean)[0]?.replace(/[. ]+$/, '').toLowerCase();
  if (folder === 'messages' || folder === 'dating' || folder === 'stories') {
    res.setHeader('Cache-Control', 'no-store');
    return res.sendStatus(404);
  }
  // Cho phép client khác origin (Vite dev server) hiển thị ảnh/video
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  if (/^\/posts\//i.test(requested)) {
    res.setHeader('Cache-Control', 'private, no-store');
    return models.PostMedia.findOne({
      where: { url: '/uploads' + requested }, attributes: ['media_id'],
      include: [{ model: models.Post, as: 'post', attributes: [], required: true }],
    }).then(media => media ? next() : res.sendStatus(404)).catch(next);
  }
  next();
}, express.static(UPLOAD_ROOT, { maxAge: '7d', index: false }));

// ===== ROUTES =====
const authRoutes = require('./modules/account/routes/auth.routes');
const accountRoutes = require('./modules/account/routes/account.routes');
const friendRoutes = require('./modules/friend/routes/friend.routes');
const postRoutes = require('./modules/content/routes/post.routes');
const commentRoutes = require('./modules/content/routes/comment.routes');
const storyRoutes = require('./modules/content/routes/story.routes');
const hashtagRoutes = require('./modules/content/routes/hashtag.routes');
const conversationRoutes = require('./modules/conversation/routes/conversation.routes');
const callRoutes = require('./modules/conversation/routes/call.routes');
const searchRoutes = require('./modules/search/routes/search.routes');
const notificationRoutes = require('./modules/notification/routes/notification.routes');
const datingRoutes = require('./modules/dating/routes/dating.routes');
const settingsRoutes = require('./modules/account/routes/settings.routes');
const aiConsentRoutes = require('./modules/ai_data/routes/aiConsent.routes');

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/account', accountRoutes);
app.use('/api/v1/friends', friendRoutes);
app.use('/api/v1/posts', postRoutes);
app.use('/api/v1/comments', commentRoutes);
app.use('/api/v1/stories', storyRoutes);
app.use('/api/v1/music', require('./modules/content/routes/music.routes'));
app.use('/api/v1/hashtags', hashtagRoutes);
app.use('/api/v1/conversations', conversationRoutes);
app.use('/api/v1/calls', callRoutes);
app.use('/api/v1/search', searchRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/dating', datingRoutes);
// ai-consent phải mount trước /settings để không bị settings router chặn
app.use('/api/v1/settings/ai-consent', aiConsentRoutes);
app.use('/api/v1/settings', settingsRoutes);
app.use('/api/v1/ai', require('./modules/ai_data/routes/aiGraphRag.routes'));
app.use('/api/v1/admin', require('./modules/admin/routes/admin.routes'));
app.use('/api/v1', require('./modules/reports/routes').userCases);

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
  // Lỗi upload từ Multer (quá số lượng file, quá dung lượng,...) -> 400
  if (err instanceof multer.MulterError) {
    const multerMessages = {
      LIMIT_FILE_SIZE: 'File vượt quá dung lượng cho phép (10MB)',
      LIMIT_FILE_COUNT: 'Vượt quá số lượng file cho phép',
      LIMIT_UNEXPECTED_FILE: `Field upload không hợp lệ: ${err.field}`,
    };
    err.statusCode = 400;
    err.message = multerMessages[err.code] || err.message;
  }

  const statusCode = err.statusCode || 500;
  res.status(statusCode).json({
    success: false,
    message: err.message || 'Internal Server Error',
    ...(err.errors && { errors: err.errors }),
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// ===== START SERVER =====
const startServer = async () => {
  await connectDB();

  // Khởi tạo Socket.IO
  const io = initSocket(server);

  server.listen(port, process.env.SERVER_HOST, () => {
    console.log(`🚀 Server running at http://localhost:${port}`);
    console.log(`📊 Models loaded: ${Object.keys(models).length}`);
  });
};

startServer();

module.exports = { app, server };
