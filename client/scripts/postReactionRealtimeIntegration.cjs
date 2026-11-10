// Opt-in, isolated local HTTP + Socket.IO + DB integration. Never seeds existing users.
const assert = require('node:assert/strict');
const { randomUUID, createHash } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const { sequelize, models } = localBackend();
  const { Op } = serverRequire('sequelize'), bcrypt = serverRequire('bcryptjs'), express = serverRequire('express');
  const snapshotNames = ['Account','User','UserProfile','DatingProfile','DatingPreference','DatingMedia','SwipeInteraction','DatingMatch','Post','PostMedia','PostReaction','Comment','CommentLike','SavedPost','PostShare','Notification','NotificationDeliveryLog','Friendship','UserBlock','Conversation','ConversationMember','Message','MessageReadReceipt','MessageAttachment'];
  async function snapshot() {
    const state = {};
    for (const name of snapshotNames) {
      const rows = await models[name].findAll({ raw: true });
      state[name] = { count: rows.length, hash: createHash('sha256').update(JSON.stringify(rows.map(row => JSON.stringify(row)).sort())).digest('hex') };
    }
    return state;
  }
  const before = await snapshot();
  const app = express(); app.use(express.json()); app.use(serverRequire('cookie-parser')());
  for (const [path, module] of [['auth','account/routes/auth.routes'],['account','account/routes/account.routes'],['friends','friend/routes/friend.routes'],['posts','content/routes/post.routes']]) app.use('/api/v1/' + path, serverRequire('./modules/' + module));
  app.use((error, req, res, next) => { void next; res.status(error.statusCode || 500).json({ success: false, message: error.message }); });
  const server = require('node:http').createServer(app), ioServer = serverRequire('./sockets').initSocket(server);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const { createAuthSession } = await import('../src/features/auth/session.js');
  const { createMessageRealtime } = await import('../src/features/messages/messageRealtime.js');
  const { createPostService } = await import('../src/features/feed/postService.js');
  const { createFeedStore } = await import('../src/features/feed/feedStore.js');
  const { createReactionPeopleService } = await import('../src/features/reactions/reactionPeopleService.js');
  const { createReactionPeopleStore } = await import('../src/features/reactions/reactionPeopleStore.js');
  const { io } = await import('socket.io-client');
  const NotificationService = serverRequire('./modules/notification/services/notification.service');
  const savedDelivery = NotificationService.logDelivery, savedNotify = NotificationService.notify, jobs = [];
  NotificationService.logDelivery = () => {};
  NotificationService.notify = payload => { const work = NotificationService.create(payload); jobs.push(work); return work; };
  const fixtures = [], sessions = [], runtimes = [], sockets = [], stores = [], releases = [];
  const password = 'Realtime-' + randomUUID() + '!', hash = await bcrypt.hash(password, 4);
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  async function until(check, label) {
    const start = Date.now();
    while (!await check()) { if (Date.now() - start > 12000) throw new Error('Timeout: ' + label); await sleep(20); }
  }
  async function client(label) {
    const id = randomUUID(); fixtures.push(id);
    await models.Account.create({ account_id: id, username: 'prt_' + id, email: 'prt-' + id + '@example.test', password_hash: hash, is_active: true, is_email_verified: true });
    await models.User.create({ user_id: id, account_id: id, full_name: label });
    let cookie = '', signedOut = true;
    const session = createAuthSession({ baseUrl: origin + '/api', signedOut: { get: () => signedOut, set: v => { signedOut = v; } }, fetchImpl: async (url, options) => {
      const headers = new Headers(options.headers); if (cookie) headers.set('Cookie', cookie);
      const response = await fetch(url, { ...options, headers });
      for (const value of response.headers.getSetCookie()) if (value.startsWith('refreshToken=')) cookie = value.split(';')[0];
      return response;
    } });
    sessions.push(session); await session.restore(); await session.login({ email: 'prt-' + id + '@example.test', password });
    return { id, session, posts: createPostService(session), api: (path, options) => session.request('/v1/' + path, { ...options, auth: true }) };
  }
  async function live(client, id, withList = false) {
    let socket;
    const events = [], store = createFeedStore({ ...client.posts, getFeed: async () => ({ posts: [await client.posts.getPost(id)], hasNext: false, cursor: null }) }); stores.push(store);
    await store.start();
    const runtime = createMessageRealtime(client.session, options => { socket = io(origin, { ...options, transports: ['websocket'] }); sockets.push(socket); return socket; }); runtimes.push(runtime);
    releases.push(runtime.watchPost(id, event => { events.push(event); store.syncReactions(id, event); }));
    let list;
    if (withList) {
      list = createReactionPeopleStore(createReactionPeopleService(client.session), id, 1); stores.push(list); await list.start();
      releases.push(runtime.watchPost(id, event => list.synchronize(event)));
    }
    runtime.start(); await until(() => runtime.getSnapshot().status === 'connected' && events.length, 'watch accepted');
    return { store, runtime, list, events, socket, card: () => store.getSnapshot().posts[0] };
  }
  const watch = (socket, postId, watchId = randomUUID()) => new Promise((resolve, reject) => socket.timeout(4000).emit('post_reactions_watch', { post_id: postId, watch_id: watchId }, (err, result) => err ? reject(err) : resolve(result)));
  try {
    const owner = await client('Realtime Owner'), actor = await client('Realtime Actor'), other = await client('Realtime Other');
    const post = await owner.posts.createPost({ content: 'Realtime integration isolated fixture', visibility: 'PUBLIC', files: [] });
    const first = await live(owner, post.post_id, true), sibling = await live(owner, post.post_id), outsider = await live(other, post.post_id);
    const raw = []; first.socket.on('post_reactions_changed', e => raw.push(e));
    for (const type of ['LIKE', 'LOVE', 'HAHA', 'WOW', 'SAD', 'ANGRY']) {
      await actor.posts.toggleReaction(post.post_id, type);
      await until(() => [first, sibling, outsider].every(v => v.card()?.reactions_count[type] === 1) && first.list.getSnapshot().reactions[0]?.type === type, 'all six change ' + type);
      assert.ok([first, sibling, outsider].every(v => v.card().my_reaction === null), 'Actor reaction must never become viewer selection');
    }
    await actor.posts.toggleReaction(post.post_id, 'ANGRY');
    await until(() => first.card().reactions_count.total === 0 && first.list.getSnapshot().total === 0, 'toggle removal');
    await first.store.toggleReaction(post.post_id, 'LOVE');
    await until(() => sibling.card().my_reaction === 'LOVE' && outsider.card().reactions_count.LOVE === 1 && first.list.getSnapshot().total === 1, 'same user across tabs');
    assert.equal(outsider.card().my_reaction, null);
    await actor.posts.toggleReaction(post.post_id, 'LIKE');
    await until(() => first.list.getSnapshot().total === 2 && !first.list.getSnapshot().synchronizing, 'two list pages available');
    await first.list.loadMore(); assert.equal(first.list.getSnapshot().page, 2);
    await actor.posts.toggleReaction(post.post_id, 'HAHA');
    await until(() => first.list.getSnapshot().reactions.some(r => r.user.user_id === actor.id && r.type === 'HAHA') && !first.list.getSnapshot().synchronizing, 'loaded page rows update');
    assert.equal(first.list.getSnapshot().page, 2); assert.equal(first.list.getSnapshot().reactions.length, 2);
    await first.list.selectType('LOVE'); assert.equal(first.list.getSnapshot().total, 1);
    await first.store.toggleReaction(post.post_id, 'SAD');
    await until(() => first.list.getSnapshot().type === 'LOVE' && first.list.getSnapshot().total === 0 && sibling.card().my_reaction === 'SAD', 'filter stays selected while emptied');
    await actor.api(`posts/${post.post_id}/reactions`, { method: 'DELETE' });
    await until(() => outsider.card().reactions_count.total === 1, 'explicit DELETE removal');
    assert.ok(raw.length >= 10); assert.ok(raw.every(e => Object.keys(e).sort().join(',') === 'kind,post_id'));
    console.log('PASS: six add/change/remove, shared runtime watch, same-user tabs, own choice isolation, live loaded list pages/empty filter, metadata-only events.');

    sibling.socket.disconnect(); await until(() => sibling.runtime.getSnapshot().status === 'offline', 'offline');
    await actor.posts.toggleReaction(post.post_id, 'WOW'); await until(() => first.card().reactions_count.WOW === 1, 'online observer');
    assert.equal(sibling.card().reactions_count.WOW || 0, 0); sibling.runtime.reconnect();
    await until(() => sibling.card().reactions_count.WOW === 1 && sibling.card().my_reaction === 'SAD', 'reconnect authoritative catch-up');
    assert.equal((await watch(first.socket, '../invalid')).error, 'INVALID');
    const privatePost = await owner.posts.createPost({ content: 'Private RT fixture', visibility: 'PRIVATE', files: [] });
    assert.equal((await watch(outsider.socket, privatePost.post_id)).available, false);
    const friends = await models.Friendship.create({ user_id_1: owner.id, user_id_2: actor.id });
    const friendsPost = await owner.posts.createPost({ content: 'Friends RT fixture', visibility: 'FRIENDS', files: [] });
    const friendView = await live(actor, friendsPost.post_id, true);
    await owner.api(`friends/${friends.friendship_id}`, { method: 'DELETE' });
    await until(() => friendView.store.getSnapshot().posts.length === 0 && friendView.list.getSnapshot().status === 'unavailable', 'unfriend revokes open list/card');
    await first.list.selectType(null);
    await owner.posts.updatePost(post.post_id, { content: post.content, visibility: 'PRIVATE', existingMedia: [], removedIds: [], files: [] });
    await until(() => outsider.store.getSnapshot().posts.length === 0, 'visibility revoke');
    assert.ok(first.card());
    const receivedAfterRevoke = outsider.events.length;
    await first.store.toggleReaction(post.post_id, 'LOVE'); await sleep(150);
    assert.equal(outsider.events.length, receivedAfterRevoke, 'Revoked room receives no later hints');
    await owner.posts.updatePost(post.post_id, { content: post.content, visibility: 'PUBLIC', existingMedia: [], removedIds: [], files: [] });
    const blockedView = await live(actor, post.post_id, true);
    await owner.api('friends/block', { method: 'POST', body: { blocked_id: actor.id } });
    await until(() => blockedView.store.getSnapshot().posts.length === 0 && blockedView.list.getSnapshot().status === 'unavailable', 'block revokes card/list');
    await owner.posts.deletePost(post.post_id);
    await until(() => first.store.getSnapshot().posts.length === 0 && first.list.getSnapshot().status === 'unavailable' && sibling.store.getSnapshot().posts.length === 0, 'delete revokes owner sessions');
    console.log('PASS: offline/reconnect catch-up, invalid/private watch denied, unfriend/block/visibility/delete revoke both cards and open lists, revoked rooms silent.');

    const rollbackPost = await owner.posts.createPost({ content: 'Rollback fixture', visibility: 'PUBLIC', files: [] });
    const rollback = await live(other, rollbackPost.post_id); let events = 0;
    rollback.socket.on('post_reactions_changed', () => events++);
    models.PostReaction.addHook('beforeCreate', 'realtime-fixture-failure', reaction => { if (reaction.post_id === rollbackPost.post_id) throw new Error('Injected rollback'); });
    try { await assert.rejects(other.posts.toggleReaction(rollbackPost.post_id, 'LIKE'), { status: 500 }); }
    finally { models.PostReaction.removeHook('beforeCreate', 'realtime-fixture-failure'); }
    await sleep(150); assert.equal(events, 0); assert.equal(await models.PostReaction.count({ where: { post_id: rollbackPost.post_id } }), 0);
    const tokenCount = await models.RefreshToken.count({ where: { account_id: owner.id } }); assert.ok(tokenCount > 0);
    await owner.session.logout(); await until(() => first.socket.disconnected && sibling.socket.disconnected, 'logout disposes shared connections');
    console.log('PASS: rolled-back write emits no event; logout disconnects all account runtimes.');
  } finally {
    releases.forEach(stop => stop()); runtimes.forEach(runtime => runtime.dispose()); sockets.forEach(socket => socket.disconnect()); stores.forEach(store => store.dispose());
    await Promise.allSettled(jobs); NotificationService.logDelivery = savedDelivery; NotificationService.notify = savedNotify;
    for (const session of sessions) await session.logout();
    const matching = { [Op.in]: fixtures };
    await models.Notification.destroy({ where: { recipient_id: matching } });
    await models.Post.destroy({ where: { user_id: matching } });
    await models.Friendship.destroy({ where: { [Op.or]: [{ user_id_1: matching }, { user_id_2: matching }] } });
    await models.UserBlock.destroy({ where: { [Op.or]: [{ blocker_id: matching }, { blocked_id: matching }] } });
    await models.UserNotificationSetting.destroy({ where: { user_id: matching } });
    await models.RefreshToken.destroy({ where: { account_id: matching } });
    await models.Account.destroy({ where: { account_id: matching } });
    assert.deepEqual(await snapshot(), before, '24 existing business-table counts and hashes unchanged');
    await new Promise(resolve => ioServer.close(resolve)); server.close(); await sequelize.close();
    console.log('CLEANUP PASS: 24 business-table counts/hashes match baseline; all isolated QA data removed.');
  }
}
main().catch(error => { console.error('Reaction realtime integration failed:', error.message); process.exitCode = 1; });
