const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = process.env.FRIENDS_TEST_API || 'http://127.0.0.1:5173/api';
  const target = new URL(baseUrl);
  assert.ok(target.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(target.hostname)
    && ['3000', '5173'].includes(target.port) && target.pathname === '/api', 'Local API only.');
  const { sequelize, models } = localBackend(), { Op } = serverRequire('sequelize');
  const { createAuthSession } = await import('../src/features/auth/session.js');
  const bcrypt = serverRequire('bcryptjs'), fixtures = [], sessions = [];
  const password = `Friends-${randomUUID()}!`, marker = `Friends ${randomUUID().slice(0, 8)}`;
  async function identity(label) {
    const accountId = randomUUID(), userId = randomUUID(), email = `friends-${accountId}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, username: `${marker.replaceAll(' ', '_')}_${label}`, email,
        password_hash: await bcrypt.hash(password, 4), role: 'USER', is_active: true, is_email_verified: true }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: `${marker} ${label}` }, { transaction });
      await models.UserProfile.create({ user_id: userId, privacy_level: 'PRIVATE' }, { transaction });
      await models.UserNotificationSetting.create({ user_id: userId, friend_requests: false }, { transaction });
    });
    fixtures.push({ accountId, userId, email }); let cookie = '', signedOut = true;
    const session = createAuthSession({ baseUrl, signedOut: { get: () => signedOut, set: value => { signedOut = value; } },
      fetchImpl: async (url, options) => {
        const headers = new Headers(options.headers); if (cookie) headers.set('Cookie', cookie);
        const response = await fetch(url, { ...options, headers });
        for (const value of response.headers.getSetCookie()) if (value.startsWith('refreshToken=')) cookie = value.split(';')[0];
        return response;
      },
    });
    sessions.push(session); await session.restore(); await session.login({ email, password });
    const api = async (path, options = {}) => session.request(`/v1/${path}`, { auth: true, ...options });
    return { accountId, userId, email, session, api };
  }
  try {
    const [a, b, c] = [await identity('An'), await identity('Binh'), await identity('Chi')];
    const send = async (from = a, to = b, message = ' Chào bạn 🌿 ') => (await from.api('friends/requests', { method: 'POST', body: { receiver_id: to.userId, message } })).data;
    const act = async (who, id, action) => (await who.api(`friends/requests/${id}/${action}`, { method: 'PUT' })).data;
    const status = async (from = a, to = b) => (await from.api(`friends/status/${to.userId}`)).data;
    const race = async calls => {
      const results = await Promise.allSettled(calls);
      for (const item of results) if (item.status === 'rejected') assert.ok([400, 404, 409].includes(item.reason.status), item.reason.message);
      return results;
    };
    const pair = { [Op.or]: [{ sender_id: a.userId, receiver_id: b.userId }, { sender_id: b.userId, receiver_id: a.userId }] };
    const friendshipPair = { [Op.or]: [{ user_id_1: a.userId, user_id_2: b.userId }, { user_id_1: b.userId, user_id_2: a.userId }] };
    const clearPair = async () => {
      await models.Friendship.destroy({ where: friendshipPair });
      await models.FriendRequest.destroy({ where: pair });
      await models.UserBlock.destroy({ where: { [Op.or]: [{ blocker_id: a.userId, blocked_id: b.userId }, { blocker_id: b.userId, blocked_id: a.userId }] } });
    };
    assert.equal((await fetch(`${baseUrl}/v1/friends`)).status, 401);
    assert.equal((await status()).status, 'NONE'); assert.equal((await status(a, a)).status, 'SELF');
    await assert.rejects(send(a, a), { status: 400 });
    const request = await send(); assert.equal(request.message, 'Chào bạn 🌿');
    assert.equal((await status()).request_id, request.request_id); assert.equal((await status(b, a)).status, 'REQUEST_RECEIVED');
    await assert.rejects(send(), { status: 409 }); await assert.rejects(send(b, a), { status: 409 });
    for (const action of ['accept', 'reject', 'cancel']) await assert.rejects(act(c, request.request_id, action), { status: 403 });
    await assert.rejects(act(a, request.request_id, 'accept'), { status: 403 });
    await assert.rejects(act(b, request.request_id, 'cancel'), { status: 403 });
    const received = await b.api('friends/requests/received', { query: { page: 1, limit: 1 } });
    assert.equal(received.meta.total_items, 1); assert.equal(received.data[0].sender.user_id, a.userId);
    assert.equal((await a.api('friends/requests/sent')).data[0].receiver.user_id, b.userId);
    const post = await models.Post.create({ user_id: b.userId, content: 'Fixture friends-only post', visibility: 'FRIENDS' });
    await assert.rejects(a.api(`posts/${post.post_id}`), { status: 404 });
    const friendship = await act(b, request.request_id, 'accept');
    assert.equal((await status()).status, 'FRIENDS'); assert.equal((await a.api(`posts/${post.post_id}`)).data.post_id, post.post_id);
    await assert.rejects(act(b, request.request_id, 'reject'), { status: 400 });
    const friends = await a.api('friends', { query: { search: 'Binh', sort: 'name', limit: 1 } });
    assert.equal(friends.meta.total_items, 1); assert.equal(friends.data[0].friend.user_id, b.userId);
    await assert.rejects(c.api(`friends/${friendship.friendship_id}`, { method: 'DELETE' }), { status: 403 });
    await a.api(`friends/${friendship.friendship_id}`, { method: 'DELETE' });
    assert.equal((await status()).status, 'NONE'); await assert.rejects(a.api(`posts/${post.post_id}`), { status: 404 });
    await act(a, (await send()).request_id, 'cancel'); assert.equal((await status()).status, 'NONE');
    await act(b, (await send()).request_id, 'reject'); assert.equal((await status()).status, 'NONE');
    await send(a, c); await send(b, c);
    const p1 = await c.api('friends/requests/received', { query: { page: 1, limit: 1 } });
    const p2 = await c.api('friends/requests/received', { query: { page: 2, limit: 1 } });
    assert.equal(p1.meta.total_items, 2); assert.notEqual(p1.data[0].request_id, p2.data[0].request_id);
    const search = await a.api('search/users', { query: { q: marker, limit: 50 } });
    assert.deepEqual(new Set(search.data.map(user => user.user_id)), new Set([b.userId, c.userId]));
    for (const query of [{ page: 0 }, { limit: 51 }, { sort: 'bad' }]) await assert.rejects(a.api('friends', { query }), { status: 400 });
    for (const message of [42, {}, '🌿'.repeat(501)]) await assert.rejects(send(a, b, message), { status: 400 });
    console.log('PASS: full friend lifecycle, search/pagination, sender/receiver/outsider permissions and FRIENDS-only post access before/after membership.');

    for (let i = 0; i < 3; i++) {
      await clearPair();
      const sent = await race([send(), send(), send(b, a), send(b, a)]);
      assert.equal(sent.filter(item => item.status === 'fulfilled').length, 1);
      assert.equal(await models.FriendRequest.count({ where: { ...pair, status: 'PENDING' } }), 1);
      await clearPair(); const pending = await send();
      const transitioned = await race([act(b, pending.request_id, 'accept'), act(b, pending.request_id, 'reject'), act(a, pending.request_id, 'cancel')]);
      assert.equal(transitioned.filter(item => item.status === 'fulfilled').length, 1);
      const row = await models.FriendRequest.findByPk(pending.request_id);
      assert.equal(await models.Friendship.count({ where: friendshipPair }), row.status === 'ACCEPTED' ? 1 : 0);
      await clearPair(); const next = await send();
      const accepted = await race([act(b, next.request_id, 'accept'), act(b, next.request_id, 'accept')]);
      assert.equal(accepted.filter(item => item.status === 'fulfilled').length, 1);
      assert.equal(await models.Friendship.count({ where: friendshipPair }), 1);
      await clearPair(); const toBlock = await send();
      await race([act(b, toBlock.request_id, 'accept'), b.api('friends/block', { method: 'POST', body: { blocked_id: a.userId } })]);
      assert.equal(await models.Friendship.count({ where: friendshipPair }), 0);
      assert.equal(await models.FriendRequest.count({ where: { ...pair, status: 'PENDING' } }), 0);
      await assert.rejects(send(), { status: 400 }); await assert.rejects(status(), { status: 404 });
      assert.equal((await status(b, a)).status, 'BLOCKED');
      assert.equal((await a.api('search/users', { query: { q: marker } })).data.some(user => user.user_id === b.userId), false);
    }
    console.log('PASS: 3 rounds of same/opposite sends, accept/reject/cancel, double accept and accept/block races; search hides blocked users.');
    for (let i = 0; i < 3; i++) {
      await clearPair();
      const block = () => b.api('friends/block', { method: 'POST', body: { blocked_id: a.userId } });
      await race([send(), block(), block()]);
      assert.equal(await models.UserBlock.count({ where: { blocker_id: b.userId, blocked_id: a.userId } }), 1);
      assert.equal(await models.FriendRequest.count({ where: { ...pair, status: 'PENDING' } }), 0);
      await b.api(`friends/block/${a.userId}`, { method: 'DELETE' });
      const friendship = await act(b, (await send()).request_id, 'accept');
      await race([a.api(`friends/${friendship.friendship_id}`, { method: 'DELETE' }), block()]);
      assert.equal(await models.Friendship.count({ where: friendshipPair }), 0);
    }
    await clearPair();
    await models.Account.update({ is_active: false }, { where: { account_id: b.accountId } });
    try {
      await assert.rejects(send(), { status: 404 }); await assert.rejects(status(), { status: 404 });
      assert.equal((await a.api('search/users', { query: { q: marker } })).data.some(user => user.user_id === b.userId), false);
    } finally { await models.Account.update({ is_active: true }, { where: { account_id: b.accountId } }); }
    const inactiveSenderRequest = await send();
    await models.Account.update({ is_active: false }, { where: { account_id: a.accountId } });
    try { await assert.rejects(act(b, inactiveSenderRequest.request_id, 'accept'), { status: 404 }); }
    finally { await models.Account.update({ is_active: true }, { where: { account_id: a.accountId } }); }
    console.log('PASS: 3 send/double-block and unfriend/block races, unblock lifecycle and inactive targets hidden.');

    const Service = serverRequire('./modules/friend/services/friend.service');
    const Notification = serverRequire('./modules/notification/services/notification.service');
    const notify = Notification.notify; let notifications = 0;
    Notification.notify = () => { notifications++; };
    try {
      await clearPair();
      const fail = () => { throw new Error('forced friend rollback'); };
      models.FriendRequest.addHook('afterCreate', 'friends-rollback', fail);
      try { await assert.rejects(Service.sendRequest(a.userId, b.userId, null), /forced friend rollback/); }
      finally { models.FriendRequest.removeHook('afterCreate', 'friends-rollback'); }
      assert.equal(await models.FriendRequest.count({ where: pair }), 0); assert.equal(notifications, 0);
      const pending = await Service.sendRequest(a.userId, b.userId); notifications = 0;
      models.Friendship.addHook('afterCreate', 'friends-rollback', fail);
      try { await assert.rejects(Service.acceptRequest(pending.request_id, b.userId), /forced friend rollback/); }
      finally { models.Friendship.removeHook('afterCreate', 'friends-rollback'); }
      assert.equal((await models.FriendRequest.findByPk(pending.request_id)).status, 'PENDING');
      assert.equal(await models.Friendship.count({ where: friendshipPair }), 0); assert.equal(notifications, 0);
      await Service.acceptRequest(pending.request_id, b.userId); assert.equal(notifications, 1);
    } finally { Notification.notify = notify; }
    console.log('PASS: forced send/accept rollback keeps request/friendship atomic; notifications invoked only after successful commit.');
    await clearPair();
    const { createFriendsService } = await import('../src/features/friends/friendsService.js');
    const { createFriendsStore } = await import('../src/features/friends/friendsStore.js');
    const { createFriendsMemory } = await import('../src/features/friends/friendsMemory.js');
    const frontA = createFriendsService(a.session, a.userId), frontB = createFriendsService(b.session, b.userId);
    const found = await frontA.list('search', { query: marker });
    assert.ok(found.items.some(item => item.user.user_id === b.userId));
    const sent = await frontA.mutate('send', b.userId, await frontA.status(b.userId));
    assert.equal(sent.status, 'REQUEST_SENT');
    assert.equal((await frontB.list('received')).items.some(item => item.user.user_id === a.userId), true);
    await frontB.mutate('accept', a.userId, await frontB.status(a.userId));
    assert.equal((await frontA.list('friends')).items[0].user.user_id, b.userId);
    await frontA.mutate('unfriend', b.userId, await frontA.status(b.userId));
    const memory = createFriendsMemory().forUser(a.userId), store = createFriendsStore(frontA, memory);
    try {
      await store.start(); await store.act('send', { user_id: b.userId, full_name: `${marker} Binh` }, { status: 'NONE' });
      await store.selectTab('sent'); await store.refresh();
      assert.equal(store.getSnapshot().views.sent.items.some(item => item.user.user_id === b.userId), true);
      assert.deepEqual(memory.getSnapshot(), {});
      await store.act('cancel', { user_id: b.userId, full_name: `${marker} Binh` }, store.getSnapshot().relations[b.userId]);
      assert.equal((await frontA.status(b.userId)).status, 'NONE');
    } finally { store.dispose(); }
    console.log('PASS: frontend service/store execute real search/send/received/accept/friends/unfriend/cancel and publish confirmed state.');
    const peer = { user_id: b.userId, full_name: `${marker} Binh` };
    for (const initial of ['NONE', 'FRIENDS', 'REQUEST_SENT', 'REQUEST_RECEIVED']) {
      await clearPair();
      if (initial === 'FRIENDS') await act(b, (await send()).request_id, 'accept');
      if (initial === 'REQUEST_SENT') await send();
      if (initial === 'REQUEST_RECEIVED') await send(b, a);
      const blocks = createFriendsStore(frontA, createFriendsMemory().forUser(a.userId), 'blocked');
      try {
        await blocks.start();
        const blocked = await blocks.act('block', peer, await frontA.status(b.userId));
        assert.equal(blocked.status, 'BLOCKED');
        assert.equal(await models.Friendship.count({ where: friendshipPair }), 0);
        assert.equal(await models.FriendRequest.count({ where: { ...pair, status: 'PENDING' } }), 0);
        assert.equal((await frontA.list('blocked', { limit: 1 })).items[0].relationship.block_id, blocked.block_id);
        assert.equal((await a.api('friends/blocked', { query: { user_id: c.userId } })).meta.total_items, 0);
        await assert.rejects(a.api(`account/users/${b.userId}`), { status: 404 });
        await assert.rejects(a.api(`posts/${post.post_id}`), { status: 404 });
        assert.ok(!(await frontA.list('search', { query: marker })).items.some(item => item.user.user_id === b.userId));
        await assert.rejects(frontA.mutate('unblock', b.userId, { status: 'BLOCKED', block_id: randomUUID() }), { status: 409 });
        assert.equal((await frontA.status(b.userId, { action: 'unblock' })).block_id, blocked.block_id);
        assert.equal((await blocks.act('unblock', peer, blocked)).status, 'NONE');
        assert.equal((await frontA.list('blocked')).meta.total_items, 0);
        assert.equal((await frontA.list('friends')).meta.total_items, 0);
      } finally { blocks.dispose(); }
    }
    const old = await frontA.mutate('block', b.userId, { status: 'NONE' });
    await frontA.mutate('unblock', b.userId, old);
    const replacement = await frontA.mutate('block', b.userId, { status: 'NONE' });
    await assert.rejects(frontA.mutate('unblock', b.userId, old), { status: 409 });
    assert.equal((await frontA.status(b.userId, { action: 'unblock' })).block_id, replacement.block_id);
    const reverse = (await b.api('friends/block', { method: 'POST', body: { blocked_id: a.userId } })).data;
    assert.equal((await frontA.mutate('unblock', b.userId, replacement)).status, 'UNAVAILABLE');
    await models.Account.update({ is_active: false }, { where: { account_id: a.accountId } });
    try {
      const own = await frontB.status(a.userId, { action: 'unblock' });
      assert.equal(own.block_id, reverse.block_id);
      assert.equal((await frontB.mutate('unblock', a.userId, own)).status, 'UNAVAILABLE');
    } finally {
      await models.Account.update({ is_active: true }, { where: { account_id: a.accountId } });
    }
    assert.equal((await frontA.status(b.userId)).status, 'NONE');
    console.log('PASS: block from four relationships, own-block filtering, stale block IDs, two-way blocks and inactive-target unblock through frontend service/store.');
  } finally {
    try {
      for (const session of sessions) await session.logout();
      const ids = fixtures.map(item => item.userId);
      await models.FriendRequest.destroy({ where: { [Op.or]: [{ sender_id: { [Op.in]: ids } }, { receiver_id: { [Op.in]: ids } }] } });
      await models.Friendship.destroy({ where: { [Op.or]: [{ user_id_1: { [Op.in]: ids } }, { user_id_2: { [Op.in]: ids } }] } });
      await models.UserBlock.destroy({ where: { [Op.or]: [{ blocker_id: { [Op.in]: ids } }, { blocked_id: { [Op.in]: ids } }] } });
      await models.Post.destroy({ where: { user_id: { [Op.in]: ids } } });
      await models.SearchLog.destroy({ where: { user_id: { [Op.in]: ids } } });
      await models.UserNotificationSetting.destroy({ where: { user_id: { [Op.in]: ids } } });
      for (const fixture of fixtures) {
        assert.equal(await models.Account.destroy({ where: { account_id: fixture.accountId, email: fixture.email } }), 1);
        assert.equal(await models.User.count({ where: { user_id: fixture.userId } }), 0);
      }
      console.log('CLEANUP: only unique local fixture users, sessions, requests, friendships, blocks, posts/search/settings removed.');
    } finally { await sequelize.close(); }
  }
}
main().catch(error => { console.error('Friends integration failed:', error.message); process.exitCode = 1; });
