const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = 'http://127.0.0.1:5173/api';
  const { sequelize, models } = localBackend(), { Op } = serverRequire('sequelize');
  const bcrypt = serverRequire('bcryptjs');
  const { createAuthSession } = await import('../src/features/auth/session.js');
  const { createNotificationService, notificationDestination } = await import('../src/features/notifications/notificationService.js');
  const { createNotificationStore } = await import('../src/features/notifications/notificationStore.js');
  const fixtures = [], sessions = [], stores = [], password = `Notification-${randomUUID()}!`;
  async function client(label) {
    const accountId = randomUUID(), userId = randomUUID(), email = `notification-${accountId}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, username: accountId, email, password_hash: await bcrypt.hash(password, 4), role: 'USER', is_active: true, is_email_verified: true }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: `Notification ${label}` }, { transaction });
      await models.UserProfile.create({ user_id: userId, privacy_level: 'PUBLIC' }, { transaction });
    });
    fixtures.push({ accountId, userId, email });
    let cookie = '', signedOut = true;
    const session = createAuthSession({ baseUrl, signedOut: { get: () => signedOut, set: value => { signedOut = value; } },
      fetchImpl: async (url, options) => {
        const headers = new Headers(options.headers); if (cookie) headers.set('Cookie', cookie);
        const response = await fetch(url, { ...options, headers });
        for (const value of response.headers.getSetCookie()) if (value.startsWith('refreshToken=')) cookie = value.split(';')[0];
        return response;
      },
    });
    sessions.push(session); await session.restore(); await session.login({ email, password });
    return { session, userId, service: createNotificationService(session, userId) };
  }
  try {
    const a = await client('recipient'), b = await client('sender');
    const post = await models.Post.create({ user_id: b.userId, content: 'Notification destination fixture', visibility: 'PUBLIC' });
    const types = ['FRIEND_REQUEST', 'FRIEND_ACCEPT', 'POST_LIKE', 'POST_COMMENT', 'COMMENT_LIKE', 'SYSTEM'];
    const rows = [];
    for (let i = 0; i < 15; i++) rows.push(await models.Notification.create({ recipient_id: a.userId, sender_id: b.userId,
      type: types[i % types.length], title: `Notification fixture ${i}`, body: i % 2 ? null : 'Nội dung thử',
      data: { post_id: post.post_id }, is_read: i === 0 }));
    const other = await models.Notification.create({ recipient_id: b.userId, sender_id: a.userId, type: 'SYSTEM', title: 'Other recipient', is_read: false });
    assert.equal((await fetch(`${baseUrl}/v1/notifications`)).status, 401);
    assert.equal(await a.service.count(), 14); assert.equal(await b.service.count(), 1);
    const first = await a.service.list(), second = await a.service.list({ page: 2 });
    assert.equal(first.items.length, 12); assert.equal(second.items.length, 3);
    assert.equal(first.hasNext, true); assert.equal(second.hasNext, false);
    assert.equal(new Set([...first.items, ...second.items].map(item => item.notification_id)).size, 15);
    assert.ok([...first.items, ...second.items].every(item => item.recipient_id === a.userId));
    const unread = await a.service.list({ tab: 'unread', limit: 50 });
    assert.equal(unread.items.length, 14); assert.ok(unread.items.every(item => !item.is_read));
    for (const item of first.items) {
      const destination = notificationDestination(item, a.userId);
      if (item.type === 'FRIEND_REQUEST') assert.equal(destination, '/friends?tab=received');
      else if (item.type === 'FRIEND_ACCEPT') assert.equal(destination, `/users/${b.userId}`);
      else if (item.type === 'SYSTEM') assert.equal(destination, null);
      else assert.equal(destination, `/posts/${post.post_id}`);
    }
    console.log('PASS: guest rejection, recipient isolation, count, unread filter, pagination and local destination mapping.');
    await assert.rejects(a.service.mark(other.notification_id), { status: 404 });
    const ownId = unread.items[0].notification_id;
    await a.service.mark(ownId); await a.service.mark(ownId);
    assert.equal(await a.service.count(), 13); assert.equal(await b.service.count(), 1);
    await Promise.all([a.service.mark(unread.items[1].notification_id), a.service.mark(unread.items[1].notification_id)]);
    assert.equal(await a.service.count(), 12);
    const store = createNotificationStore(a.service); stores.push(store);
    await store.start(); assert.equal(store.getSnapshot().unreadCount, 12);
    await store.load('unread'); await store.mark();
    assert.equal(store.getSnapshot().unreadCount, 0); assert.deepEqual(store.getSnapshot().items, []);
    await store.load('all'); await store.more();
    assert.equal(store.getSnapshot().items.length, 15); assert.ok(store.getSnapshot().items.every(item => item.is_read));
    assert.equal(await b.service.count(), 1);
    await a.service.mark(null); assert.equal(await a.service.count(), 0);
    console.log('PASS: foreign read denied, repeated/concurrent mark idempotent, real frontend store mark-all reload and other recipient untouched.');
    await b.session.request(`/v1/posts/${post.post_id}`, { auth: true });
    await models.Post.update({ visibility: 'PRIVATE' }, { where: { post_id: post.post_id } });
    await assert.rejects(a.session.request(`/v1/posts/${post.post_id}`, { auth: true }), { status: 404 });
    console.log('PASS: notification destination still enforces current post visibility.');
  } finally {
    try {
      stores.forEach(store => store.dispose());
      for (const session of sessions) await session.logout();
      const ids = fixtures.map(row => row.userId), inIds = { [Op.in]: ids };
      await models.Notification.destroy({ where: { recipient_id: inIds } });
      await models.Post.destroy({ where: { user_id: inIds } });
      for (const row of fixtures) {
        assert.equal(await models.Account.destroy({ where: { account_id: row.accountId, email: row.email } }), 1);
        assert.equal(await models.User.count({ where: { user_id: row.userId } }), 0);
      }
      assert.equal(await models.Notification.count({ where: { recipient_id: inIds } }), 0);
      console.log('CLEANUP: only this run’s two accounts, users/profiles/tokens, notifications and post removed.');
    } finally { await sequelize.close(); }
  }
}
main().catch(error => { console.error('Notifications integration failed:', error.message); process.exitCode = 1; });
