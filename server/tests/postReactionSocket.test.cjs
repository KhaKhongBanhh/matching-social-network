const test = require('node:test');
const assert = require('node:assert/strict');
const helper = require('../modules/content/helpers/content.helper');
const original = helper.getAccessiblePost;
let authorize;
helper.getAccessiblePost = (...args) => authorize(...args);
const register = require('../sockets/postReaction.socket');
helper.getAccessiblePost = original;
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
function fixture() {
  const handlers = {}, rooms = new Set(), replies = [], calls = [];
  const socket = { connected: true, userId: 'authenticated-viewer', data: {}, on: (name, fn) => { handlers[name] = fn; },
    join: async name => rooms.add(name), leave: async name => rooms.delete(name) };
  authorize = async (postId, userId) => { calls.push([postId, userId]); };
  register({ on: (_name, fn) => fn(socket) });
  return { socket, rooms, replies, calls, handlers,
    watch: (id = 'p', nonce = 'n', extra = {}) => handlers.post_reactions_watch({ post_id: id, watch_id: nonce, ...extra }, value => replies.push(value)),
    stop: (id = 'p', nonce = 'n') => handlers.post_reactions_unwatch({ post_id: id, watch_id: nonce }) };
}

test('watch validates IDs and uses only authenticated socket identity', async () => {
  const f = fixture();
  for (const id of [null, '../post', '', 'p'.repeat(51)]) await f.watch(id);
  assert.equal(f.calls.length, 0); assert.ok(f.replies.every(r => r.error === 'INVALID'));
  await f.watch('p', 'n', { user_id: 'forged-owner' });
  assert.deepEqual(f.calls, [['p', 'authenticated-viewer']]);
  assert.deepEqual(f.replies.at(-1), { post_id: 'p', watch_id: 'n', available: true });
  assert.ok(f.rooms.has('post-reactions:p'));
});

test('permission failure evicts an existing watch; unexpected failure is retryable', async () => {
  for (const statusCode of [403, 404, 500]) {
    const f = fixture(); await f.watch();
    authorize = async () => { throw Object.assign(new Error('denied'), { statusCode }); };
    await f.watch(); assert.equal(f.rooms.size, 0); assert.equal(f.socket.data.reactionWatches.size, 0);
    assert.deepEqual(f.replies.at(-1), statusCode === 500 ? { error: 'TEMPORARY' } : { post_id: 'p', watch_id: 'n', available: false });
  }
});

test('unwatch during authorization cannot join later or acknowledge stale success', async () => {
  const f = fixture(), pending = deferred(); authorize = () => pending.promise;
  const read = f.watch(); f.stop(); pending.resolve(); await read;
  assert.equal(f.rooms.size, 0); assert.equal(f.replies.length, 0); assert.equal(f.socket.data.reactionWatches.size, 0);
});

test('an old release cannot cancel a replacement nonce; matching release removes the room', async () => {
  const f = fixture(); await f.watch('p', 'old'); await f.watch('p', 'new'); f.stop('p', 'old');
  assert.equal(f.socket.data.reactionWatches.get('p').watchId, 'new'); assert.equal(f.rooms.size, 1);
  f.stop('p', 'new'); assert.equal(f.rooms.size, 0);
});

test('at most eight permission lookups and 128 live post watches per socket', async () => {
  const f = fixture(), pending = deferred(); authorize = () => pending.promise;
  const reads = Array.from({ length: 8 }, (_, i) => f.watch('p' + i));
  await f.watch('extra'); await f.watch('p0'); assert.ok(f.replies.every(r => r.error === 'BUSY'));
  pending.resolve(); await Promise.all(reads);
  authorize = async () => {};
  for (let i = 8; i < 128; i++) await f.watch('p' + i);
  await f.watch('over-limit'); assert.equal(f.replies.at(-1).error, 'BUSY'); assert.equal(f.socket.data.reactionWatches.size, 128);
  await f.watch('p0', 'replacement'); assert.equal(f.replies.at(-1).available, true);
});

test('disconnect clears watches and late authorizations cannot recreate rooms', async () => {
  const f = fixture(), pending = deferred(); authorize = () => pending.promise;
  const read = f.watch(); f.socket.connected = false; f.handlers.disconnect(); pending.resolve(); await read;
  assert.equal(f.rooms.size, 0); assert.equal(f.socket.data.reactionWatches.size, 0); assert.equal(f.replies.length, 0);
});
