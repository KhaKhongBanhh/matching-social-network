require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const http = require('http');

const { connectDB } = require('./utils/database');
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
app.use(morgan('dev'));                     // Logging HTTP requests
app.use(express.json({ limit: '10mb' }));  // Parse JSON body
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());                   // Parse cookies

// ===== ROUTES =====
const authRoutes = require('./modules/account/routes/auth.routes');
const accountRoutes = require('./modules/account/routes/account.routes');

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/account', accountRoutes);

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
    ...(err.errors && { errors: err.errors }),
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// ===== START SERVER =====
const startServer = async () => {
  await connectDB();

  // Khởi tạo Socket.IO
  const io = initSocket(server);

  server.listen(port, () => {
    console.log(`🚀 Server running at http://localhost:${port}`);
    console.log(`📊 Models loaded: ${Object.keys(models).length}`);
  });
};

startServer();

module.exports = { app, server };