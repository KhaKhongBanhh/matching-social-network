// Opt-in local HTTP/DB check. Creates unique QA identities/posts and cleans only them.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = process.env.REACTION_PEOPLE_TEST_API || 'http://localhost:5173/api';
  const target = new URL(baseUrl);
  assert.ok(target.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(target.hostname)
    && ['3000', '5173'].includes(target.port) && target.pathname === '/api', 'Local API only.');
  const { sequelize, models } = localBackend();
  const { Op } = serverRequire('sequelize');
  const bcrypt = serverRequire('bcryptjs');
  const { createAuthSession } = await import('../src/features/auth/session.js');
  const { createPostService } = await import('../src/features/feed/postService.js');
  const { createProfilePostsService } = await import('../src/features/feed/profilePostsService.js');
  const { createPostDetailService } = await import('../src/features/feed/postDetailService.js');
  const { createSavedService, createSavedPostsService } = await import('../src/features/saved/savedService.js');
  const { createReactionPeopleService } = await import('../src/features/reactions/reactionPeopleService.js');
  const { createReactionPeopleStore } = await import('../src/features/reactions/reactionPeopleStore.js');
  const types = ['LIKE', 'LOVE', 'HAHA', 'WOW', 'SAD', 'ANGRY'];
  const fixtures = [], sessions = [], stores = [], marker = randomUUID(), password = `People-${marker}!`;
  const hash = await bcrypt.hash(password, 4);
  async function identity(label, login = false) {
    const accountId = randomUUID(), userId = randomUUID(), email = `people-${label}-${marker}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, email, username: `${label}-${marker}`, password_hash: hash,
        role: 'USER', is_active: true, is_email_verified: true }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: `People QA ${label}` }, { transaction });
    });
    fixtures.push({ accountId, userId, email });
    if (!login) return { userId };
    let cookie = '', signedOut = true;
    const reactionHeaders = [];
    const session = createAuthSession({ baseUrl, signedOut: { get: () => signedOut, set: value => { signedOut = value; } },
      fetchImpl: async (url, options) => {
        const headers = new Headers(options.headers); if (cookie) headers.set('Cookie', cookie);
        const response = await fetch(url, { ...options, headers });
        if (new URL(url).pathname.endsWith('/reactions')) reactionHeaders.push(response.headers.get('cache-control'));
        for (const value of response.headers.getSetCookie()) if (value.startsWith('refreshToken=')) cookie = value.split(';')[0];
        return response;
      },
    });
    sessions.push(session); await session.restore(); await session.login({ email, password });
    return { userId, session, reactionHeaders, posts: createPostService(session), people: createReactionPeopleService(session) };
  }
  const storeFor = (viewer, postId) => { const store = createReactionPeopleStore(viewer.people, postId, 2); stores.push(store); return store; };
  try {
    const owner = await identity('owner', true), viewer = await identity('viewer', true);
    const reactors = [viewer];
    for (const type of types.slice(1)) reactors.push(await identity(type.toLowerCase()));
    const post = await owner.posts.createPost({ content: `People fixture ${marker}`, visibility: 'PUBLIC', files: [] });
    const friends = await owner.posts.createPost({ content: `Friends fixture ${marker}`, visibility: 'FRIENDS', files: [] });
    const privatePost = await owner.posts.createPost({ content: `Private fixture ${marker}`, visibility: 'PRIVATE', files: [] });
    const time = new Date('2026-01-01T00:00:00Z');
    const seeded = [];
    for (const [index, actor] of reactors.entries()) seeded.push(await models.PostReaction.create({ reaction_id: randomUUID(), post_id: post.post_id,
      user_id: actor.userId, type: types[index], createdAt: time, updatedAt: time }));
    const expected = seeded.map(item => item.reaction_id).sort().reverse();
    const ids = [];
    for (let page = 1; page <= 3; page++) {
      const value = await viewer.people.getReactions(post.post_id, { page, limit: 2 });
      assert.equal(value.total, 6); assert.equal(value.counts.total, 6); assert.equal(value.hasNext, page < 3);
      assert.equal(value.reactions.length, 2); ids.push(...value.reactions.map(item => item.reaction_id));
    }
    assert.deepEqual(ids, expected, 'Equal timestamps must use reaction_id as a stable tie-breaker');
    for (const [index, type] of types.entries()) {
      const value = await viewer.people.getReactions(post.post_id, { type });
      assert.equal(value.total, 1); assert.equal(value.counts[type], 1); assert.equal(value.reactions[0].type, type);
      assert.equal(value.reactions[0].user.user_id, reactors[index].userId);
      assert.deepEqual(Object.keys(value.reactions[0].user).sort(), ['avatar_url', 'full_name', 'user_id']);
    }
    const response = await viewer.session.request(`/v1/posts/${post.post_id}/reactions`, { auth: true, query: { limit: 2 } });
    assert.equal(response.meta.total_pages, 3);
    assert.equal(viewer.reactionHeaders.at(-1), 'private, no-store');
    assert.equal((await fetch(`${baseUrl}/v1/posts/${post.post_id}/reactions`)).status, 401);
    await assert.rejects(viewer.session.request(`/v1/posts/${post.post_id}/reactions`, { auth: true, query: { type: 'INVALID' } }), { status: 400 });
    console.log('PASS: all six filters, actual user/DB rows, stable timestamp-tied pagination, private no-store and auth/validation.');

    await createSavedService(viewer.session).set(post.post_id, true);
    for (const collection of [viewer.posts, createProfilePostsService(viewer.session, owner.userId), createPostDetailService(viewer.session, post.post_id), createSavedPostsService(viewer.session)]) {
      const card = (await collection.getFeed()).posts.find(item => item.post_id === post.post_id);
      assert.ok(card); assert.equal(card.reactions_count.total, 6);
      assert.equal((await viewer.people.getReactions(card.post_id)).total, 6);
    }
    const store = storeFor(viewer, post.post_id);
    await store.start(); const pending = store.loadMore(); assert.equal(store.loadMore(), pending); await pending; await store.loadMore();
    assert.equal(store.getSnapshot().reactions.length, 6); assert.equal(new Set(store.getSnapshot().reactions.map(item => item.user.user_id)).size, 6);
    await viewer.posts.toggleReaction(post.post_id, 'LOVE');
    await store.selectType('LOVE'); assert.equal(store.getSnapshot().total, 2); assert.equal(store.getSnapshot().counts.LIKE, 0);
    assert.ok(store.getSnapshot().reactions.some(item => item.user.user_id === viewer.userId && item.type === 'LOVE'));
    await viewer.posts.toggleReaction(post.post_id, 'LOVE'); await store.refresh();
    assert.equal(store.getSnapshot().total, 1); assert.equal(store.getSnapshot().counts.total, 5);
    await store.selectType('LIKE'); assert.equal(store.getSnapshot().status, 'ready'); assert.deepEqual(store.getSnapshot().reactions, []);
    await store.selectType(null); assert.equal(store.getSnapshot().total, 5);
    console.log('PASS: shared feed/profile/detail/saved entry data, real store load-more/dedup, change/remove/refresh and empty filters.');

    await assert.rejects(viewer.people.getReactions(friends.post_id), { status: 404 });
    await assert.rejects(viewer.people.getReactions(privatePost.post_id), { status: 404 });
    assert.equal((await owner.people.getReactions(privatePost.post_id)).counts.total, 0);
    const friendship = await models.Friendship.create({ user_id_1: owner.userId, user_id_2: viewer.userId });
    assert.equal((await viewer.people.getReactions(friends.post_id)).total, 0);
    await models.Post.update({ visibility: 'FRIENDS' }, { where: { post_id: post.post_id } });
    const friendStore = storeFor(viewer, post.post_id); await friendStore.start(); assert.equal(friendStore.getSnapshot().reactions.length, 2);
    await friendship.destroy(); await friendStore.loadMore();
    assert.equal(friendStore.getSnapshot().status, 'unavailable'); assert.deepEqual(friendStore.getSnapshot().reactions, []);
    await models.Post.update({ visibility: 'PUBLIC' }, { where: { post_id: post.post_id } });
    for (const [blocker, blocked] of [[owner, viewer], [viewer, owner]]) {
      const checked = storeFor(viewer, post.post_id); await checked.start();
      const block = await models.UserBlock.create({ blocker_id: blocker.userId, blocked_id: blocked.userId });
      await checked.refresh(); assert.equal(checked.getSnapshot().status, 'unavailable'); assert.equal(checked.getSnapshot().counts, null);
      assert.deepEqual(checked.getSnapshot().reactions, []); await block.destroy();
    }
    const changed = storeFor(viewer, post.post_id); await changed.start();
    await models.Post.update({ visibility: 'PRIVATE' }, { where: { post_id: post.post_id } }); await changed.loadMore();
    assert.equal(changed.getSnapshot().status, 'unavailable'); assert.equal(changed.getSnapshot().reactions.length, 0);
    await models.Post.update({ visibility: 'PUBLIC' }, { where: { post_id: post.post_id } }); await changed.refresh();
    await owner.posts.deletePost(post.post_id); await changed.loadMore();
    assert.equal(changed.getSnapshot().status, 'unavailable'); assert.equal(changed.getSnapshot().reactions.length, 0);
    await assert.rejects(owner.people.getReactions(post.post_id), { status: 404 });
    await assert.rejects(viewer.people.getReactions(randomUUID()), { status: 404 });
    console.log('PASS: PUBLIC/FRIENDS/PRIVATE, unfriend, blocks both directions, privacy change and soft-delete revoke names/counts.');
  } finally {
    try {
      stores.forEach(store => store.dispose());
      for (const session of sessions) await session.logout();
      if (fixtures.length) {
        const userIds = fixtures.map(item => item.userId);
        const noticeWhere = { [Op.or]: [{ recipient_id: { [Op.in]: userIds } }, { sender_id: { [Op.in]: userIds } }] };
        const notices = await models.Notification.findAll({ where: noticeWhere, attributes: ['notification_id'], raw: true });
        if (notices.length) await models.NotificationDeliveryLog.destroy({ where: { notification_id: { [Op.in]: notices.map(item => item.notification_id) } } });
        await models.Notification.destroy({ where: noticeWhere });
        await models.Post.destroy({ where: { user_id: { [Op.in]: userIds } } });
        await models.Friendship.destroy({ where: { [Op.or]: [{ user_id_1: { [Op.in]: userIds } }, { user_id_2: { [Op.in]: userIds } }] } });
        await models.UserBlock.destroy({ where: { [Op.or]: [{ blocker_id: { [Op.in]: userIds } }, { blocked_id: { [Op.in]: userIds } }] } });
        for (const fixture of fixtures) assert.equal(await models.Account.destroy({ where: { account_id: fixture.accountId, email: fixture.email } }), 1);
        assert.equal(await models.Post.count({ where: { user_id: { [Op.in]: userIds } } }), 0);
        assert.equal(await models.User.count({ where: { user_id: { [Op.in]: userIds } } }), 0);
        assert.equal(await models.Notification.count({ where: noticeWhere }), 0);
        console.log('CLEANUP: exact QA accounts/posts/reactions/saves/relationships/blocks/notifications removed.');
      }
    } finally { await sequelize.close(); }
  }
}
main().catch(error => { console.error('Reaction people integration failed:', error.message); process.exitCode = 1; });
