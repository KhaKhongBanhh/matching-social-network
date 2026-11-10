const { getAccessiblePost } = require('../modules/content/helpers/content.helper');
const { postReactionRoom } = require('../modules/content/helpers/postReactionEvents');

const validId = value => typeof value === 'string' && /^[\p{L}\p{N}_-]{1,50}$/u.test(value);
const MAX_WATCHES = 128;
const MAX_PENDING = 8;

module.exports = io => {
  io.on('connection', socket => {
    const watches = new Map(); let pending = 0;
    socket.data.reactionViewerId = socket.userId;
    socket.data.reactionWatches = watches;
    socket.on('post_reactions_watch', async (data, acknowledge) => {
      const ack = value => { if (typeof acknowledge === 'function') acknowledge(value); };
      const postId = data?.post_id, watchId = data?.watch_id;
      if (!validId(postId) || !validId(watchId)) { ack({ error: 'INVALID' }); return; }
      if ((!watches.has(postId) && watches.size >= MAX_WATCHES) || pending >= MAX_PENDING || watches.get(postId)?.pending) {
        ack({ error: 'BUSY' }); return;
      }
      const job = { watchId, pending: true }; watches.set(postId, job); pending++;
      try {
        await getAccessiblePost(postId, socket.userId);
        if (!socket.connected || watches.get(postId) !== job) return;
        await socket.join(postReactionRoom(postId));
        if (watches.get(postId) !== job) {
          if (!watches.has(postId)) await socket.leave(postReactionRoom(postId));
          return;
        }
        ack({ post_id: postId, watch_id: watchId, available: true });
      } catch (error) {
        if (watches.get(postId) !== job) return;
        watches.delete(postId); await socket.leave(postReactionRoom(postId));
        ack([403, 404].includes(error.statusCode)
          ? { post_id: postId, watch_id: watchId, available: false } : { error: 'TEMPORARY' });
      } finally { pending--; job.pending = false; }
    });
    socket.on('post_reactions_unwatch', data => {
      const job = watches.get(data?.post_id);
      if (!job || job.watchId !== data?.watch_id) return;
      watches.delete(data.post_id); socket.leave(postReactionRoom(data.post_id));
    });
    socket.on('disconnect', () => watches.clear());
  });
};
