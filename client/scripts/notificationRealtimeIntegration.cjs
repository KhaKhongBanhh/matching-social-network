const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const { sequelize, models } = localBackend();
  const { Op } = serverRequire('sequelize'), bcrypt = serverRequire('bcryptjs'), express = serverRequire('express');
  const app = express(); app.use(express.json()); app.use(serverRequire('cookie-parser')());
  for (const [path, module] of [
    ['auth', 'account/routes/auth.routes'], ['account', 'account/routes/account.routes'],
    ['friends', 'friend/routes/friend.routes'], ['posts', 'content/routes/post.routes'],
    ['notifications', 'notification/routes/notification.routes'], ['conversations', 'conversation/routes/conversation.routes'],
  ]) app.use('/api/v1/' + path, serverRequire('./modules/' + module));
  app.use((error, req, res, next) => { void next; res.status(error.statusCode || 500).json({ success: false, message: error.message }); });
  const server = require('node:http').createServer(app);
  const ioServer = serverRequire('./sockets').initSocket(server);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const { createAuthSession } = await import('../src/features/auth/session.js');
  const { createMessageRealtime } = await import('../src/features/messages/messageRealtime.js');
  const { createNotificationService, notificationDestination } = await import('../src/features/notifications/notificationService.js');
  const { createNotificationStore } = await import('../src/features/notifications/notificationStore.js');
  const { io } = await import('socket.io-client');
  const NotificationService = serverRequire('./modules/notification/services/notification.service');
  const savedDelivery = NotificationService.logDelivery, jobs = [];
  const savedNotify = NotificationService.notify;
  NotificationService.logDelivery = () => {};
  NotificationService.notify = payload => { const work = NotificationService.create(payload); jobs.push(work); return work; };
  const fixtures = [], sessions = [], runtimes = [], sockets = [], stores = [], conversations = [];
  const password = 'NotificationLive123!';
  async function until(check, label) {
    const started = Date.now();
    while (!await check()) {
      if (Date.now() - started > 10000) throw new Error('Timeout: ' + label);
      await new Promise(resolve => setTimeout(resolve, 20));
    }
  }
  async function client(label) {
    const id = randomUUID(); fixtures.push(id);
    await models.Account.create({ account_id: id, username: 'nrt_' + id, email: 'nrt-' + id + '@example.test', password_hash: await bcrypt.hash(password, 4), is_active: true, is_email_verified: true });
    await models.User.create({ user_id: id, account_id: id, full_name: label });
    let cookie = '', signedOut = true;
    const session = createAuthSession({ baseUrl: origin + '/api', signedOut: { get: () => signedOut, set: value => { signedOut = value; } },
      fetchImpl: async (url, options) => {
        const headers = new Headers(options.headers); if (cookie) headers.set('Cookie', cookie);
        const response = await fetch(url, { ...options, headers });
        for (const value of response.headers.getSetCookie()) if (value.startsWith('refreshToken=')) cookie = value.split(';')[0];
        return response;
      } });
    sessions.push(session); await session.restore(); await session.login({ email: 'nrt-' + id + '@example.test', password });
    return { id, session, api: (path, options) => session.request('/v1/' + path, { ...options, auth: true }) };
  }
  async function live(client) {
    const store = createNotificationStore(createNotificationService(client.session, client.id)); stores.push(store);
    let socket;
    const runtime = createMessageRealtime(client.session, options => {
      socket = io(origin, { ...options, transports: ['websocket'] }); sockets.push(socket); return socket;
    });
    runtimes.push(runtime); runtime.listenNotifications(store.receive);
    await store.start(); runtime.start(); await until(() => runtime.getSnapshot().status === 'connected', 'socket ready');
    return { store, runtime, get socket() { return socket; } };
  }
  try {
    const recipient = await client('Recipient'), sender = await client('Sender'), outsider = await client('Outsider');
    const first = await live(recipient), second = await live(recipient), unrelated = await live(outsider);
    await first.store.load();
    const post = await models.Post.create({ user_id: recipient.id, content: 'Notification realtime fixture', visibility: 'PUBLIC' });
    await sender.api('friends/requests', { method: 'POST', body: { receiver_id: recipient.id } });
    await sender.api('posts/' + post.post_id + '/reactions', { method: 'POST', body: { type: 'LIKE' } });
    await sender.api('posts/' + post.post_id + '/comments', { method: 'POST', body: { content: 'Realtime fixture comment' } });
    const conversation = await models.Conversation.create({ type: 'DIRECT', created_by: recipient.id });
    conversations.push(conversation.conversation_id);
    await models.ConversationMember.bulkCreate([recipient.id, sender.id].map(id => ({ conversation_id: conversation.conversation_id, user_id: id })));
    await sender.api('conversations/' + conversation.conversation_id + '/messages', { method: 'POST', body: { content: 'Realtime fixture message', client_message_id: randomUUID() } });
    await Promise.all(jobs);
    await until(() => first.store.getSnapshot().unreadCount === 4 && second.store.getSnapshot().unreadCount === 4, 'live counts in two tabs');
    assert.equal(unrelated.store.getSnapshot().unreadCount, 0);
    assert.equal(first.store.getSnapshot().items.length, 0);
    assert.equal(first.store.getSnapshot().newAvailable, true);
    await first.store.load(); await second.store.load();
    assert.deepEqual(new Set(first.store.getSnapshot().items.map(row => row.type)), new Set(['FRIEND_REQUEST', 'POST_LIKE', 'POST_COMMENT', 'MESSAGE']));
    const messageNotice = first.store.getSnapshot().items.find(row => row.type === 'MESSAGE');
    assert.equal(messageNotice.data.conversation_id, conversation.conversation_id);
    assert.equal(notificationDestination(messageNotice, recipient.id), '/messages/' + conversation.conversation_id);
    const id = first.store.getSnapshot().items[0].notification_id;
    await recipient.api('notifications/' + id + '/read', { method: 'PUT' });
    await until(() => first.store.getSnapshot().unreadCount === 3 && second.store.getSnapshot().unreadCount === 3, 'REST read synchronizes both tabs');
    assert.equal(second.store.getSnapshot().items.find(row => row.notification_id === id).is_read, true);
    second.socket.emit('mark_all_notifications_read');
    await until(() => first.store.getSnapshot().unreadCount === 0 && second.store.getSnapshot().unreadCount === 0, 'legacy socket mark-all synchronizes REST readers');
    assert.ok(first.store.getSnapshot().items.every(row => row.is_read));
    assert.ok(second.store.getSnapshot().items.every(row => row.is_read));
    await recipient.api('notifications/settings', { method: 'PUT', body: { post_comments: false } });
    const before = await models.Notification.count({ where: { recipient_id: recipient.id } });
    await sender.api('posts/' + post.post_id + '/comments', { method: 'POST', body: { content: 'Muted realtime fixture' } });
    await Promise.all(jobs);
    assert.equal(await models.Notification.count({ where: { recipient_id: recipient.id } }), before);
    first.socket.disconnect();
    await until(() => first.runtime.getSnapshot().status === 'offline', 'offline');
    const offlineNotice = await NotificationService.create({ recipientId: recipient.id, senderId: sender.id, type: 'SYSTEM', title: 'Created offline' });
    await until(() => second.store.getSnapshot().unreadCount === 1, 'online sibling receives offline notice');
    first.runtime.reconnect();
    await until(() => first.runtime.getSnapshot().status === 'connected' && first.store.getSnapshot().unreadCount === 1, 'reconnect catches authoritative count');
    assert.ok(!first.store.getSnapshot().items.some(row => row.notification_id === offlineNotice.notification_id));
    await first.store.load();
    assert.equal(first.store.getSnapshot().items[0].notification_id, offlineNotice.notification_id);
    await recipient.api('notifications/read-all', { method: 'PUT' });
    await until(() => first.store.getSnapshot().unreadCount === 0 && second.store.getSnapshot().unreadCount === 0, 'REST mark-all sync');
    await recipient.session.logout(); await until(() => first.socket.disconnected && second.socket.disconnected, 'logout closes both runtimes');
    console.log('PASS: one shared runtime per tab, real friend/like/comment/message notifications, recipient isolation, REST and socket cross-tab reads, muted groups, offline/reconnect catch-up, stable list until reload and logout cleanup.');
  } finally {
    for (const runtime of runtimes) runtime.dispose();
    for (const socket of sockets) socket.disconnect();
    for (const store of stores) store.dispose();
    await Promise.allSettled(jobs);
    NotificationService.logDelivery = savedDelivery; NotificationService.notify = savedNotify;
    for (const session of sessions) await session.logout();
    const matching = { [Op.in]: fixtures };
    await models.Conversation.destroy({ where: { conversation_id: { [Op.in]: conversations } } });
    await models.Notification.destroy({ where: { recipient_id: matching } });
    await models.Post.destroy({ where: { user_id: matching } });
    await models.FriendRequest.destroy({ where: { [Op.or]: [{ sender_id: matching }, { receiver_id: matching }] } });
    await models.UserNotificationSetting.destroy({ where: { user_id: matching } });
    await models.RefreshToken.destroy({ where: { account_id: matching } });
    await models.Account.destroy({ where: { account_id: matching } });
    assert.equal(await models.User.count({ where: { user_id: matching } }), 0);
    await new Promise(resolve => ioServer.close(resolve)); server.close();
    await sequelize.close();
    console.log('CLEANUP: only three realtime fixtures, related content/chat/notification/settings/session rows removed. Delivery logs captured in-process.');
  }
}
main().catch(error => { console.error('Notification realtime integration failed:', error.message); process.exitCode = 1; });
