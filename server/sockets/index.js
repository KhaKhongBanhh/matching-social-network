const { Server } = require('socket.io');
const { authenticateSocket, enforceSocketLifetime } = require('./socketAuth');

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
  io.use(authenticateSocket);

  io.on('connection', (socket) => {
    enforceSocketLifetime(socket);
    socket.join(`account:${socket.accountId}`);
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
  require('./postReaction.socket')(io);

  return io;
};

const getIO = () => {
  if (!io) throw new Error('Socket.IO not initialized');
  return io;
};

function disconnectAccount(accountId) {
  io?.in(`account:${accountId}`).disconnectSockets(true);
}

module.exports = { initSocket, getIO, disconnectAccount };
