const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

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

  // Middleware xác thực Socket connection bằng JWT access token
  io.use((socket, next) => {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Authentication required'));
    }
    try {
      const decoded = jwt.verify(token, process.env.JWT_ACCESS_SECRET);
      socket.userId = decoded.userId;
      socket.accountId = decoded.accountId;
      socket.role = decoded.role;
      return next();
    } catch (error) {
      return next(new Error(error.name === 'TokenExpiredError' ? 'Access token has expired' : 'Invalid access token'));
    }
  });

  io.on('connection', (socket) => {
    console.log(`🔌 User connected: ${socket.id} (user: ${socket.userId})`);

    // Join room theo userId để nhận notification cá nhân
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
    }

    socket.on('disconnect', () => {
      console.log(`❌ User disconnected: ${socket.id}`);
    });
  });

  // Đăng ký socket handlers cho message và call (Phase 5)
  const messageSocket = require('./message.socket');
  const callSocket = require('./call.socket');
  messageSocket(io);
  callSocket(io);

  // Đăng ký socket handlers cho notification (Phase 7)
  const notificationSocket = require('./notification.socket');
  notificationSocket(io);

  return io;
};

const getIO = () => {
  if (!io) throw new Error('Socket.IO not initialized');
  return io;
};

module.exports = { initSocket, getIO };
