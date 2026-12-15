const jwt = require('jsonwebtoken');
const { currentIdentity } = require('../modules/account/services/accessPolicy');
const { models } = require('../utils/modelRegistry');

function verifySocketToken(token) {
  if (typeof token !== 'string' || !token || token.length > 4096) throw new Error('Invalid token');
  const claims = jwt.verify(token, process.env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
  if (![claims.accountId, claims.userId].every(value => typeof value === 'string' && value.length > 0 && value.length <= 50)
    || !Number.isSafeInteger(claims.exp) || claims.token_use === 'refresh') throw new Error('Invalid claims');
  return claims;
}
async function authenticateSocket(socket, next) {
  try {
    const claims = verifySocketToken(socket.handshake.auth?.token);
    const user = await models.User.findOne({ where: { user_id: claims.userId, account_id: claims.accountId }, attributes: ['user_id'] });
    const account = await currentIdentity(claims);
    if (account?.role !== 'USER' || !user || claims.exp * 1000 <= Date.now()) throw new Error('Invalid identity');
    socket.userId = user.user_id; socket.accountId = account.accountId; socket.role = account.role;
    socket.expiresAt = claims.exp * 1000;
    next();
  } catch (error) {
    const denied = new Error('Không thể xác thực kết nối.');
    denied.data = { code: error.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'AUTH_INVALID' };
    next(denied);
  }
}
function enforceSocketLifetime(socket) {
  let timer;
  function expire() {
    const remaining = socket.expiresAt - Date.now();
    if (remaining > 0) { timer = setTimeout(expire, Math.min(remaining, 2147483647)); timer.unref?.(); return; }
    socket.emit('session_expired'); socket.disconnect(true);
  }
  expire();
  socket.use((packet, next) => {
    if (Date.now() >= socket.expiresAt) { expire(); return; }
    next();
  });
  socket.on('disconnect', () => clearTimeout(timer));
}
module.exports = { verifySocketToken, authenticateSocket, enforceSocketLifetime };
