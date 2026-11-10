// Opt-in local HTTP/DB integration; removes only this run's unique fixtures.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = process.env.SAVED_TEST_API || 'http://localhost:5173/api';
  const target = new URL(baseUrl);
  assert.ok(target.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(target.hostname)
    && ['3000', '5173'].includes(target.port) && target.pathname === '/api', 'Local backend only.');
  const { sequelize, models } = localBackend();
  const { Op } = serverRequire('sequelize');
  const bcrypt = serverRequire('bcryptjs');
  const PostService = serverRequire('./modules/content/services/post.service');
  const { createAuthSession } = await import('../src/features/auth/session.js');
  const { createSavedService, createSavedPostsService } = await import('../src/features/saved/savedService.js');
  const { createSavedStore } = await import('../src/features/saved/savedStore.js');
  const { createFeedStore } = await import('../src/features/feed/feedStore.js');
  const fixtures = [], sessions = [], marker = randomUUID(), password = `Saved-${marker}!`;
  async function identity(label) {
    const accountId = randomUUID(), userId = randomUUID(), email = `saved-${label}-${marker}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, email, username: `${label}-${marker}`, password_hash: await bcrypt.hash(password, 4), role: 'USER', is_active: true, is_email_verified: true }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: `Saved test ${label}` }, { transaction });
    });
    fixtures.push({ accountId, userId, email });
    let cookie = '', signedOut = true;
    const session = createAuthSession({ baseUrl,
      signedOut: { get: () => signedOut, set: value => { signedOut = value; } },
      fetchImpl: async (url, options) => {
        const headers = new Headers(options.headers); if (cookie) headers.set('Cookie', cookie);
        const response = await fetch(url, { ...options, headers });
        for (const value of response.headers.getSetCookie()) if (value.startsWith('refreshToken=')) cookie = value.split(';')[0];
        return response;
      },
    });
    sessions.push(session); await session.restore(); await session.login({ email, password });
    return { userId, session, saved: createSavedService(session), posts: createSavedPostsService(session),
      api: (path, options = {}) => session.request(`/v1/${path}`, { ...options, auth: true }) };
  }
  const create = async (owner, visibility = 'PUBLIC') => owner.posts.createPost({ content: `Saved fixture ${marker}`, visibility, files: [] });
  try {
    const owner = await identity('owner'), viewer = await identity('viewer'), stranger = await identity('other');
    const a = await create(owner), b = await create(owner), c = await create(owner), friends = await create(owner, 'FRIENDS'), privatePost = await create(owner, 'PRIVATE');
    const where = { user_id: viewer.userId, post_id: a.post_id };
    await Promise.all(Array.from({ length: 6 }, () => viewer.saved.set(a.post_id, true)));
    assert.equal(await models.SavedPost.count({ where }), 1);
    const savedAt = (await models.SavedPost.findOne({ where })).createdAt.getTime();
    await viewer.saved.set(a.post_id, true);
    assert.equal((await models.SavedPost.findOne({ where })).createdAt.getTime(), savedAt);
    assert.equal(await viewer.saved.check(a.post_id), true);
    assert.equal(await owner.saved.check(a.post_id), false);
    assert.equal((await stranger.posts.getFeed()).posts.length, 0);
    await Promise.all(Array.from({ length: 4 }, () => viewer.saved.set(a.post_id, false)));
    assert.equal(await models.SavedPost.count({ where }), 0);
    assert.equal(await viewer.saved.check(a.post_id), false);
    await assert.rejects(viewer.saved.set(privatePost.post_id, true), { status: 404 });
    await assert.rejects(viewer.saved.set(friends.post_id, true), { status: 404 });
    await assert.rejects(viewer.saved.set(randomUUID(), true), { status: 404 });
    await owner.saved.set(privatePost.post_id, true);
    assert.equal((await owner.posts.getFeed()).posts[0].post_id, privatePost.post_id);
    console.log('PASS: authenticated idempotent concurrent PUT/DELETE, stable saved timestamp, account isolation and visibility checks.');

    // Model legacy duplicate rows deliberately; paging must count distinct posts.
    const timestamp = new Date('2026-01-01T00:00:00Z');
    for (const post of [a, a, b, c]) await models.SavedPost.create({ user_id: viewer.userId, post_id: post.post_id, createdAt: timestamp, updatedAt: timestamp });
    const expected = [a.post_id, b.post_id, c.post_id].sort().reverse();
    const found = [];
    for (let page = 1; page <= 3; page++) {
      const list = await viewer.api('posts/saved', { query: { page, limit: 1 } });
      assert.equal(list.meta.total_items, 3); assert.equal(list.meta.total_pages, 3);
      assert.equal(list.meta.has_next, page < 3); assert.equal(list.data.length, 1);
      assert.equal(list.data[0].is_saved, true); assert.ok(list.data[0].saved_at);
      found.push(list.data[0].post_id);
    }
    assert.deepEqual(found, expected);
    await viewer.saved.set(a.post_id, true);
    assert.equal(await models.SavedPost.count({ where }), 1);
    assert.equal((await models.SavedPost.findOne({ where })).createdAt.getTime(), timestamp.getTime());
    await viewer.api(`posts/${a.post_id}/save`, { method: 'POST' });
    assert.equal(await models.SavedPost.count({ where }), 0);
    await viewer.api(`posts/${a.post_id}/save`, { method: 'POST' });
    assert.equal(await models.SavedPost.count({ where }), 1);
    console.log('PASS: legacy duplicate deduplication before total/pagination, deterministic tie order and backward-compatible toggle.');

    await models.Post.update({ visibility: 'PRIVATE' }, { where: { post_id: a.post_id } });
    assert.ok(!(await viewer.posts.getFeed()).posts.some(post => post.post_id === a.post_id));
    await assert.rejects(viewer.saved.check(a.post_id), { status: 404 });
    await viewer.saved.set(a.post_id, false); assert.equal(await models.SavedPost.count({ where }), 0);
    await models.Friendship.create({ user_id_1: owner.userId, user_id_2: viewer.userId });
    await viewer.saved.set(friends.post_id, true);
    assert.ok((await viewer.posts.getFeed()).posts.some(post => post.post_id === friends.post_id));
    await models.Friendship.destroy({ where: { user_id_1: owner.userId, user_id_2: viewer.userId } });
    assert.ok(!(await viewer.posts.getFeed()).posts.some(post => post.post_id === friends.post_id));
    for (const [blocker, blocked] of [[owner, viewer], [viewer, owner]]) {
      const block = await models.UserBlock.create({ blocker_id: blocker.userId, blocked_id: blocked.userId });
      assert.equal((await viewer.posts.getFeed()).posts.length, 0);
      await assert.rejects(viewer.saved.set(b.post_id, true), { status: 404 });
      await models.UserBlock.destroy({ where: { block_id: block.block_id } });
    }
    await owner.posts.deletePost(b.post_id);
    assert.ok(!(await viewer.posts.getFeed()).posts.some(post => post.post_id === b.post_id));
    await viewer.saved.set(b.post_id, false);
    console.log('PASS: private transition, unfriend, both block directions and soft deletion are hidden; inaccessible saved rows remain removable.');

    const memory = createSavedStore(viewer.saved);
    const collection = createFeedStore(viewer.posts, 1, { savedStore: memory, savedOnly: true, clearOnRefresh: true });
    try {
      await collection.start(); assert.equal(collection.getSnapshot().posts[0].post_id, c.post_id);
      await memory.set(c.post_id, false);
      assert.equal(collection.getSnapshot().posts.length, 0);
      assert.equal(collection.getSnapshot().savedChanged, true);
      await collection.refresh(); assert.equal(collection.getSnapshot().savedChanged, false);
      assert.equal(collection.getSnapshot().posts.length, 0);
    } finally { collection.dispose(); memory.dispose(); }
    models.SavedPost.addHook('beforeCreate', 'saved-test-failure', row => {
      if (row.user_id === viewer.userId) throw new Error('fixture rollback');
    });
    try { await assert.rejects(PostService.setSaved(c.post_id, viewer.userId, true), /fixture rollback/); }
    finally { models.SavedPost.removeHook('beforeCreate', 'saved-test-failure'); }
    assert.equal(await models.SavedPost.count({ where: { user_id: viewer.userId, post_id: c.post_id } }), 0);
    await viewer.saved.set(c.post_id, true);
    const response = await fetch(`${baseUrl}/v1/posts/saved`);
    assert.equal(response.status, 401);
    console.log('PASS: actual frontend service/shared store/collection round trip, rollback atomicity and unauthenticated access denied.');
  } finally {
    try {
      for (const session of sessions) await session.logout();
      const ids = fixtures.map(item => item.userId);
      if (ids.length) {
        await models.SavedPost.destroy({ where: { user_id: { [Op.in]: ids } } });
        await models.Friendship.destroy({ where: { [Op.or]: [{ user_id_1: { [Op.in]: ids } }, { user_id_2: { [Op.in]: ids } }] } });
        await models.UserBlock.destroy({ where: { [Op.or]: [{ blocker_id: { [Op.in]: ids } }, { blocked_id: { [Op.in]: ids } }] } });
        await models.Post.destroy({ where: { user_id: { [Op.in]: ids } } });
        await models.UserNotificationSetting.destroy({ where: { user_id: { [Op.in]: ids } } });
        for (const item of fixtures) assert.equal(await models.Account.destroy({ where: { account_id: item.accountId, email: item.email } }), 1);
        assert.equal(await models.User.count({ where: { user_id: { [Op.in]: ids } } }), 0);
        assert.equal(await models.SavedPost.count({ where: { user_id: { [Op.in]: ids } } }), 0);
      }
      console.log('CLEANUP: only this run’s accounts, tokens, saved rows, posts, relationships, blocks and settings removed.');
    } finally { await sequelize.close(); }
  }
}
main().catch(error => { console.error('Saved posts integration failed:', error.message); process.exitCode = 1; });
