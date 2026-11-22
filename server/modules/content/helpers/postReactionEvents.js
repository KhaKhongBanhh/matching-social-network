const { models } = require('../../../utils/modelRegistry');
const { canViewPost } = require('./content.helper');

const postReactionRoom = id => `post-reactions:${id}`;

// Only a hint is transmitted. Each recipient reads counts and their own choice
// through authenticated HTTP; no names, counts or actor-specific state in events.
async function publishPostReactionChange(postId, kind = 'reactions') {
  let io;
  try { io = require('../../../sockets').getIO(); } catch { return; }
  try {
    const sockets = await io.in(postReactionRoom(postId)).fetchSockets();
    if (!sockets.length) return;
    const post = await models.Post.findByPk(postId);
    const permissions = new Map();
    await Promise.all(sockets.map(async socket => {
      const userId = socket.data.reactionViewerId;
      if (!permissions.has(userId)) permissions.set(userId, userId ? canViewPost(post, userId) : Promise.resolve(false));
      const allowed = await permissions.get(userId);
      if (!allowed) {
        socket.data.reactionWatches?.delete?.(postId);
        await socket.leave(postReactionRoom(postId));
      }
      socket.emit('post_reactions_changed', { post_id: postId, kind: allowed ? kind : 'unavailable' });
    }));
  } catch { /* A missed hint is reconciled after reconnect/focus. Never fail a committed write. */ }
}

module.exports = { postReactionRoom, publishPostReactionChange };
