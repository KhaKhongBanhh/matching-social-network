const { randomUUID } = require('node:crypto');
const { Op } = require('sequelize');
const { models } = require('../utils/modelRegistry');
const { withAccess } = require('../modules/conversation/helpers/conversationAccess');
const { isBlockedEither } = require('../modules/friend/helpers/friend.helper');
const TTL = 5000;

// One expiring lease per socket. User rooms avoid stale conversation-room joins.
module.exports = function attachTyping(io, socket) {
  const leaseId = randomUUID();
  let current = null, timer = null, lastStart = -Infinity, inFlight = false, closed = false, revision = 0;
  async function emit(id, typing, token) {
    try {
      await withAccess(id, socket.userId, async transaction => {
        const members = await models.ConversationMember.findAll({ where: { conversation_id: id,
          user_id: { [Op.ne]: socket.userId } }, attributes: ['user_id'], transaction, raw: true });
        for (const member of members) {
          const user = await models.User.findByPk(member.user_id, { attributes: ['account_id'], transaction });
          const active = user && await models.Account.count({ where: { account_id: user.account_id, is_active: true }, transaction });
          if (!active || await isBlockedEither(socket.userId, member.user_id, { transaction })) continue;
          if (token !== revision && (typing || current === id)) return;
          if (typing && (closed || current !== id || Date.now() >= socket.expiresAt)) return;
          io.to(`user:${member.user_id}`).emit(typing ? 'user_typing' : 'user_stop_typing', {
            conversation_id: id, user_id: socket.userId, lease_id: leaseId, expires_in_ms: TTL,
          });
        }
      });
    } catch { /* Authorization failures are silent; receivers expire stale leases. */ }
  }
  function stop() {
    clearTimeout(timer); timer = null;
    const id = current; current = null;
    if (id) void emit(id, false, ++revision);
  }
  socket.on('typing_start', async data => {
    if (closed || inFlight || typeof data?.conversation_id !== 'string' || !data.conversation_id || data.conversation_id.length > 50 || Date.now() >= socket.expiresAt) return;
    const now = Date.now();
    if (now - lastStart < 1000) return;
    lastStart = now; inFlight = true;
    if (current !== data.conversation_id) stop();
    current = data.conversation_id;
    clearTimeout(timer); timer = setTimeout(stop, TTL); timer.unref?.();
    try { await emit(current, true, ++revision); } finally { inFlight = false; }
  });
  socket.on('typing_stop', data => { if (data?.conversation_id === current) stop(); });
  socket.on('disconnect', () => { closed = true; stop(); });
};
