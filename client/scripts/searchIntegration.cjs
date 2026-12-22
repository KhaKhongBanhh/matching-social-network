const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = 'http://127.0.0.1:5173/api';
  const { sequelize, models } = localBackend(), { Op } = serverRequire('sequelize');
  const bcrypt = serverRequire('bcryptjs'), { createAuthSession } = await import('../src/features/auth/session.js');
  const marker = `search-${randomUUID()}`, fixtures = [], sessions = [], password = `Search-${randomUUID()}!`;
  async function client(label) {
    const accountId = randomUUID(), userId = randomUUID(), email = `search-${accountId}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, username: `${label}-${marker}`, email, password_hash: await bcrypt.hash(password, 4), role: 'USER', is_active: true, is_email_verified: true }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: `${marker} ${label}`, bio: 'PRIVATE_BIO_SEARCH_SENTINEL' }, { transaction });
      await models.UserProfile.create({ user_id: userId, privacy_level: 'PRIVATE' }, { transaction });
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
    const api = (path, options = {}) => session.request(`/v1/${path}`, { auth: true, ...options });
    return { session, api, accountId, userId };
  }
  try {
    const a = await client('A'), b = await client('B'), c = await client('C');
    const search = (who, type, q = marker, page = 1, limit = 50) => who.api(`search/${type}`, { query: { q, page, limit } });
    const { createSearchService, createSearchPostsService } = await import('../src/features/search/searchService.js');
    const suggestions = createSearchService(a.session, a.userId);
    const suggest = query => suggestions.suggestPeople(query);
    assert.equal((await fetch(`${baseUrl}/v1/search/users?q=test`)).status, 401);
    assert.equal((await fetch(`${baseUrl}/v1/search/users?q=test&suggest=1`)).status, 401);
    const suggested = await suggest(marker);
    assert.deepEqual(suggested.map(row => row.user_id), [b.userId, c.userId]);
    assert.deepEqual((await suggest(`  b-${marker.toUpperCase()}  `)).map(row => row.user_id), [b.userId]);
    const raw = await a.api('search/users', { query: { q: marker, suggest: '1' } });
    assert.equal(raw.meta, undefined);
    assert.deepEqual(Object.keys(raw.data[0]).sort(), ['avatar_url', 'full_name', 'user_id', 'username']);
    assert.deepEqual((await a.api('search/users', { query: { q: 'a', suggest: '1' } })).data, []);
    assert.equal(await models.SearchLog.count({ where: { user_id: a.userId } }), 0);
    const people = await search(a, 'users');
    assert.deepEqual(new Set(people.data.map(x => x.user_id)), new Set([b.userId, c.userId]));
    for (const field of ['bio', 'email', 'phone_number']) assert.ok(!JSON.stringify(people.data).includes(`"${field}"`));
    assert.ok(!JSON.stringify(people.data).includes('PRIVATE_BIO_SEARCH_SENTINEL'));
    const one = await search(a, 'users', marker, 1, 1), two = await search(a, 'users', marker, 2, 1);
    assert.notEqual(one.data[0].user_id, two.data[0].user_id);
    assert.equal((await search(a, 'users', `B-${marker}`)).data[0].user_id, b.userId);
    await models.Account.update({ is_active: false }, { where: { account_id: c.accountId } });
    assert.deepEqual((await search(a, 'users')).data.map(x => x.user_id), [b.userId]);
    assert.deepEqual((await suggest(marker)).map(row => row.user_id), [b.userId]);
    await models.Account.update({ is_active: true }, { where: { account_id: c.accountId } });
    console.log('PASS: guest, user name/username, pagination, self/inactive exclusion and no private bio/contact fields.');
    const created = [];
    for (const visibility of ['PUBLIC', 'FRIENDS', 'PRIVATE']) created.push(await models.Post.create({ user_id: b.userId, content: `${marker} ${visibility} literal_%`, visibility, createdAt: new Date('2026-01-01T00:00:00Z') }));
    const own = await models.Post.create({ user_id: a.userId, content: marker, visibility: 'PRIVATE', createdAt: new Date('2026-01-01T00:00:00Z') });
    await models.Post.create({ user_id: b.userId, content: marker, visibility: 'PUBLIC', is_deleted: true });
    assert.deepEqual(new Set((await search(a, 'posts')).data.map(p => p.post_id)), new Set([created[0].post_id, own.post_id]));
    const friendship = await models.Friendship.create({ user_id_1: a.userId, user_id_2: b.userId });
    const expected = [created[0].post_id, created[1].post_id, own.post_id].sort().reverse();
    const actual = [];
    for (let page = 1; page <= 3; page++) actual.push((await search(a, 'posts', marker, page, 1)).data[0].post_id);
    assert.deepEqual(actual, expected);
    assert.equal((await search(a, 'posts', `${marker} PUBLIC literal_%`)).data.length, 1);
    assert.equal((await search(a, 'posts', `${marker} PUBLIC literal_X`)).data.length, 0);
    await friendship.destroy();
    assert.equal((await search(a, 'posts')).data.length, 2);
    for (const [blocker, blocked] of [[a, b], [b, a]]) {
      const block = await models.UserBlock.create({ blocker_id: blocker.userId, blocked_id: blocked.userId });
      assert.ok(!(await search(a, 'users')).data.some(u => u.user_id === b.userId));
      assert.deepEqual((await suggest(marker)).map(row => row.user_id), [c.userId]);
      assert.deepEqual((await search(a, 'posts')).data.map(p => p.post_id), [own.post_id]);
      await block.destroy();
    }
    await assert.rejects(search(a, 'posts', 'x'.repeat(201)), { status: 400 });
    console.log('PASS: post PUBLIC/FRIENDS/PRIVATE/self/deleted, stable tied pagination, escaped wildcard, unfriend and both block directions.');
    const { createSearchPeopleStore } = await import('../src/features/search/searchPeopleStore.js');
    const { createFeedStore } = await import('../src/features/feed/feedStore.js');
    const peopleStore = createSearchPeopleStore(createSearchService(a.session, a.userId), marker);
    const postStore = createFeedStore(createSearchPostsService(a.session, a.userId, marker), 1, { clearOnRefresh: true });
    try {
      await peopleStore.start(); assert.equal(peopleStore.getSnapshot().items.length, 2);
      assert.ok(peopleStore.getSnapshot().items.every(p => !Object.hasOwn(p, 'bio')));
      await postStore.start(); assert.equal(postStore.getSnapshot().hasNext, true);
      await postStore.loadMore(); assert.equal(postStore.getSnapshot().posts.length, 2);
      await postStore.toggleLike(created[0].post_id);
      assert.equal(postStore.getSnapshot().posts.find(p => p.post_id === created[0].post_id).my_reaction, 'LIKE');
    } finally { peopleStore.dispose(); postStore.dispose(); }
    console.log('PASS: real frontend people/post service/store, pagination, identity whitelist and LIKE on a result.');
  } finally {
    try {
      for (const session of sessions) await session.logout();
      const ids = fixtures.map(row => row.userId), inIds = { [Op.in]: ids };
      await models.Friendship.destroy({ where: { [Op.or]: [{ user_id_1: inIds }, { user_id_2: inIds }] } });
      await models.UserBlock.destroy({ where: { [Op.or]: [{ blocker_id: inIds }, { blocked_id: inIds }] } });
      await models.SearchLog.destroy({ where: { user_id: inIds } });
      await models.Post.destroy({ where: { user_id: inIds } });
      for (const row of fixtures) {
        assert.equal(await models.Account.destroy({ where: { account_id: row.accountId, email: row.email } }), 1);
        assert.equal(await models.User.count({ where: { user_id: row.userId } }), 0);
      }
      console.log('CLEANUP: only three fixture accounts/users/profiles/tokens and their posts/relationships/search logs removed.');
    } finally { await sequelize.close(); }
  }
}
main().catch(error => { console.error('Search integration failed:', error.message); process.exitCode = 1; });
