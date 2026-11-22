// Local-only privacy/relationship integration; never uses an existing profile as a fixture.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = process.env.USER_PROFILE_TEST_API || 'http://127.0.0.1:5173/api';
  const target = new URL(baseUrl);
  assert.ok(target.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(target.hostname)
    && ['3000', '5173'].includes(target.port) && target.pathname === '/api', 'Local API only.');
  const { sequelize, models } = localBackend(), { Op } = serverRequire('sequelize');
  const { createAuthSession } = await import('../src/features/auth/session.js');
  const fixtures = [], sessions = [], bcrypt = serverRequire('bcryptjs');
  const password = `Viewer-${randomUUID()}!`;
  async function createUser(label) {
    const accountId = randomUUID(), userId = randomUUID(), email = `public-profile-${accountId}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, username: accountId, email, password_hash: await bcrypt.hash(password, 4),
        role: 'USER', is_active: true, is_email_verified: true }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: `Profile ${label}`, bio: 'Giới thiệu thử 🌿',
        location: 'Đà Nẵng', gender: 'OTHER', date_of_birth: '2000-02-29', website: 'https://example.test/profile',
        avatar_url: '/uploads/fixture-avatar.webp', cover_url: '/uploads/fixture-cover.webp' }, { transaction });
      await models.UserProfile.create({ user_id: userId, education: 'Học vấn thử', work: null, interests: ['Đọc sách'],
        relationship_status: 'Độc thân', phone_number: '0123456789', privacy_level: 'PUBLIC' }, { transaction });
      await models.UserNotificationSetting.create({ user_id: userId, friend_requests: false }, { transaction });
    });
    fixtures.push({ accountId, userId, email });
    let cookie = '', signedOut = true, cacheControl = null;
    const session = createAuthSession({ baseUrl, signedOut: { get: () => signedOut, set: value => { signedOut = value; } },
      fetchImpl: async (url, options) => {
        const headers = new Headers(options.headers); if (cookie) headers.set('Cookie', cookie);
        const response = await fetch(url, { ...options, headers });
        if (url.includes('/account/users/')) cacheControl = response.headers.get('Cache-Control');
        for (const value of response.headers.getSetCookie()) if (value.startsWith('refreshToken=')) cookie = value.split(';')[0];
        return response;
      },
    });
    sessions.push(session); await session.restore(); await session.login({ email, password });
    const api = (path, options = {}) => session.request(`/v1/${path}`, { auth: true, ...options });
    return { accountId, userId, email, session, api, cacheControl: () => cacheControl };
  }
  try {
    const a = await createUser('viewer'), b = await createUser('target'), c = await createUser('outsider');
    const get = async (viewer = a, userId = b.userId) => (await viewer.api(`account/users/${userId}`)).data;
    const privacy = value => b.api('account/me/privacy', { method: 'PUT', body: { privacy_level: value } });
    const send = async () => (await b.api('friends/requests', { method: 'POST', body: { receiver_id: a.userId } })).data;
    const accept = async request => (await a.api(`friends/requests/${request.request_id}/accept`, { method: 'PUT' })).data;
    const unfriend = friendship => a.api(`friends/${friendship.friendship_id}`, { method: 'DELETE' });
    const block = () => b.api('friends/block', { method: 'POST', body: { blocked_id: a.userId } });
    const unblock = () => b.api(`friends/block/${a.userId}`, { method: 'DELETE' });
    function verify(data, details, bio, status) {
      assert.deepEqual(data.visibility, { can_view_details: details, can_view_bio: bio });
      assert.equal(data.relationship.status, status);
      for (const field of ['profile', 'date_of_birth', 'gender', 'cover_url', 'location', 'website']) assert.equal(Object.hasOwn(data, field), details, field);
      assert.equal(Object.hasOwn(data, 'bio'), bio);
      const serialized = JSON.stringify(data);
      for (const field of ['email', 'phone_number', 'password_hash', 'account_id', 'role']) assert.ok(!serialized.includes(`"${field}"`), field);
      assert.ok(!serialized.includes('0123456789'));
      if (details) { assert.equal(data.profile.work, null); assert.deepEqual(data.profile.interests, ['Đọc sách']); }
      return data;
    }
    assert.equal((await fetch(`${baseUrl}/v1/account/users/${b.userId}`)).status, 401);
    const publicProfile = verify(await get(), true, true, 'NONE');
    assert.equal(publicProfile.user_id, b.userId); assert.equal(publicProfile.cover_url, '/uploads/fixture-cover.webp');
    assert.match(a.cacheControl(), /private, no-store/);
    await privacy('FRIENDS'); verify(await get(), false, true, 'NONE');
    const pending = await send();
    assert.equal(verify(await get(), false, true, 'REQUEST_RECEIVED').relationship.request_id, pending.request_id);
    assert.equal((await get(b, a.userId)).relationship.status, 'REQUEST_SENT');
    const friendship = await accept(pending);
    assert.equal(verify(await get(), true, true, 'FRIENDS').relationship.friendship_id, friendship.friendship_id);
    verify(await get(c), false, true, 'NONE');
    await privacy('PRIVATE'); verify(await get(), false, false, 'FRIENDS'); verify(await get(c), false, false, 'NONE');
    verify(await get(b), true, true, 'SELF');
    await privacy('FRIENDS'); await unfriend(friendship); verify(await get(), false, true, 'NONE');
    console.log('PASS: PUBLIC/FRIENDS/PRIVATE, self, accept/unfriend visibility, null vs omitted, identity/no-store and no sensitive fields.');

    await block();
    await assert.rejects(get(), { status: 404, message: 'Không tìm thấy người dùng' });
    await assert.rejects(get(b, a.userId), { status: 404, message: 'Không tìm thấy người dùng' });
    await unblock();
    await assert.rejects(get(a, randomUUID()), { status: 404, message: 'Không tìm thấy người dùng' });
    await assert.rejects(get(a, 'x'.repeat(51)), { status: 404 });
    for (const who of [a, b]) {
      await models.Account.update({ is_active: false }, { where: { account_id: who.accountId } });
      try { await assert.rejects(get(), { status: 404, message: 'Không tìm thấy người dùng' }); }
      finally { await models.Account.update({ is_active: true }, { where: { account_id: who.accountId } }); }
    }
    console.log('PASS: block both directions, missing/invalid user, inactive viewer or target all refuse profile reads.');

    for (let i = 0; i < 3; i++) {
      const request = await send();
      const [preOrPostAccept, accepted] = await Promise.all([get(), accept(request)]);
      const acceptedAtRead = preOrPostAccept.relationship.status === 'FRIENDS';
      verify(preOrPostAccept, acceptedAtRead, true, acceptedAtRead ? 'FRIENDS' : 'REQUEST_RECEIVED');
      const [preOrPostDelete] = await Promise.all([get(), unfriend(accepted)]);
      const friendsAtRead = preOrPostDelete.relationship.status === 'FRIENDS';
      verify(preOrPostDelete, friendsAtRead, true, friendsAtRead ? 'FRIENDS' : 'NONE');
      const current = await accept(await send());
      assert.ok(current.friendship_id);
      const [reading, blocking] = await Promise.allSettled([get(), block()]);
      assert.equal(blocking.status, 'fulfilled');
      if (reading.status === 'fulfilled') verify(reading.value, true, true, 'FRIENDS');
      else assert.equal(reading.reason.status, 404);
      await assert.rejects(get(), { status: 404 }); await unblock();
      verify(await get(), false, true, 'NONE');
    }
    console.log('PASS: 3 rounds each of profile read vs accept, unfriend and block; relationship and visibility agree in every snapshot.');
    const { createUserProfileService } = await import('../src/features/profile/userProfileService.js');
    const { createUserProfileStore } = await import('../src/features/profile/userProfileStore.js');
    const { createFriendsService } = await import('../src/features/friends/friendsService.js');
    const { createFriendsMemory } = await import('../src/features/friends/friendsMemory.js');
    await send();
    const store = createUserProfileStore(createUserProfileService(a.session), createFriendsService(a.session, a.userId), createFriendsMemory().forUser(a.userId), b.userId);
    try {
      await store.start(); assert.equal(store.getSnapshot().profile.visibility.can_view_details, false);
      await store.act('accept', store.getSnapshot().profile.relationship); await store.reload();
      assert.equal(store.getSnapshot().profile.visibility.can_view_details, true);
      assert.equal(store.getSnapshot().profile.profile.education, 'Học vấn thử');
      await store.act('unfriend', store.getSnapshot().profile.relationship); await store.reload();
      assert.equal(store.getSnapshot().profile.visibility.can_view_details, false);
      assert.equal(Object.hasOwn(store.getSnapshot().profile, 'cover_url'), false);
      await privacy('PRIVATE'); await store.reload(); assert.equal(Object.hasOwn(store.getSnapshot().profile, 'bio'), false);
    } finally { store.dispose(); }
    console.log('PASS: frontend service/store load authorized profile, accept/unfriend refresh details, and discard hidden fields.');
    const { createProfilePostsService } = await import('../src/features/feed/profilePostsService.js');
    const { createFeedStore } = await import('../src/features/feed/feedStore.js');
    const { collectProfilePhotos } = await import('../src/features/profile/profilePhotos.js');
    const timeline = createProfilePostsService({ request: (...args) => a.session.request(...args) }, b.userId);
    const ownTimeline = createProfilePostsService({ request: (...args) => b.session.request(...args) }, b.userId);
    const photoPost = {};
    for (const visibility of ['PUBLIC', 'FRIENDS', 'PRIVATE']) {
      const post = await models.Post.create({ user_id: b.userId, content: `Timeline ${visibility}`, visibility });
      photoPost[visibility] = `/posts/${post.post_id}`;
      await models.PostMedia.create({ post_id: post.post_id, type: 'IMAGE', url: `/uploads/gallery-${visibility}.png`, order_index: 0 });
      if (visibility === 'PUBLIC') {
        await models.PostMedia.create({ post_id: post.post_id, type: 'VIDEO', url: '/uploads/gallery-video.mp4', order_index: 1 });
        await models.PostMedia.create({ post_id: post.post_id, type: 'IMAGE', url: '/uploads/gallery-second.png', order_index: 2 });
      }
    }
    const readPhotos = result => collectProfilePhotos(result.posts);
    const strangers = readPhotos(await timeline.getFeed());
    assert.deepEqual(strangers.map(photo => photo.source), [photoPost.PUBLIC, photoPost.PUBLIC]);
    assert.deepEqual(strangers.map(photo => photo.src), ['/uploads/gallery-PUBLIC.png', '/uploads/gallery-second.png']);
    const ownPhotos = readPhotos(await ownTimeline.getFeed());
    assert.equal(ownPhotos.length, 4);
    assert.deepEqual(new Set(ownPhotos.map(photo => photo.source)), new Set(Object.values(photoPost)));
    const invite = await send(); const connected = await accept(invite);
    const first = await timeline.getFeed({ limit: 1 });
    const second = await timeline.getFeed({ cursor: first.cursor, limit: 1 });
    assert.equal(first.hasNext, true); assert.equal(second.hasNext, false);
    assert.notEqual(first.posts[0].post_id, second.posts[0].post_id);
    assert.deepEqual(new Set([...first.posts, ...second.posts].map(p => p.visibility)), new Set(['PUBLIC', 'FRIENDS']));
    const friendPhotos = collectProfilePhotos([...first.posts, ...second.posts]);
    assert.equal(friendPhotos.length, 3);
    assert.deepEqual(new Set(friendPhotos.map(photo => photo.source)), new Set([photoPost.PUBLIC, photoPost.FRIENDS]));
    const { createPostDetailService } = await import('../src/features/feed/postDetailService.js');
    const friendPost = [...first.posts, ...second.posts].find(p => p.visibility === 'FRIENDS');
    const detail = createPostDetailService({ request: (...args) => a.session.request(...args) }, friendPost.post_id);
    assert.equal((await detail.getFeed()).posts[0].post_id, friendPost.post_id);
    const privatePost = (await ownTimeline.getFeed()).posts.find(p => p.visibility === 'PRIVATE');
    await assert.rejects(createPostDetailService({ request: (...args) => a.session.request(...args) }, privatePost.post_id).getFeed(), { status: 404 });
    await unfriend(connected);
    await assert.rejects(detail.getFeed(), { status: 404 });
    assert.deepEqual((await timeline.getFeed()).posts.map(p => p.visibility), ['PUBLIC']);
    await block(); await assert.rejects(timeline.getFeed(), { status: 404 }); await unblock();
    console.log('PASS: profile timelines preserve independent post privacy, own/private, friendship, pagination and block checks.');

    // A page of text does not mean the gallery is empty. The next page can contain multiple photos.
    await models.Post.create({ user_id: b.userId, content: 'Newer text-only post', visibility: 'PUBLIC', createdAt: new Date(Date.now() + 1000) });
    const gallery = createFeedStore(timeline, 1, { clearOnRefresh: true });
    try {
      await gallery.start();
      assert.equal(readPhotos(gallery.getSnapshot()).length, 0);
      assert.equal(gallery.getSnapshot().hasNext, true);
      await gallery.loadMore();
      assert.deepEqual(readPhotos(gallery.getSnapshot()).map(photo => photo.source), [photoPost.PUBLIC, photoPost.PUBLIC]);
      assert.equal(gallery.getSnapshot().hasNext, false);
    } finally { gallery.dispose(); }
    console.log('PASS: gallery filters videos, keeps ordered images and source links, applies all three visibility levels, and loads past text-only pages.');

    await privacy('PUBLIC');
    await accept(await send());
    const memberFriends = createFriendsService(a.session, a.userId);
    const ownerFriends = createFriendsService(b.session, b.userId);
    const outsiderFriends = createFriendsService(c.session, c.userId);
    const idsOf = result => result.users.map(user => user.user_id);
    assert.deepEqual(idsOf(await outsiderFriends.listProfileFriends(b.userId)), [a.userId]);
    assert.deepEqual(idsOf(await outsiderFriends.listProfileFriends(c.userId)), []);
    await privacy('FRIENDS');
    await assert.rejects(outsiderFriends.listProfileFriends(b.userId), { status: 403 });
    assert.deepEqual(idsOf(await memberFriends.listProfileFriends(b.userId)), [a.userId]);
    await privacy('PRIVATE');
    await assert.rejects(memberFriends.listProfileFriends(b.userId), { status: 403 });
    assert.deepEqual(idsOf(await ownerFriends.listProfileFriends(b.userId)), [a.userId]);

    const secondRequest = (await b.api('friends/requests', { method: 'POST', body: { receiver_id: c.userId } })).data;
    await c.api(`friends/requests/${secondRequest.request_id}/accept`, { method: 'PUT' });
    await privacy('PUBLIC');
    const firstFriendsPage = await memberFriends.listProfileFriends(b.userId, { limit: 1 });
    const nextFriendsPage = await memberFriends.listProfileFriends(b.userId, { limit: 1, page: 2 });
    assert.deepEqual(idsOf(firstFriendsPage), [c.userId]);
    assert.deepEqual(idsOf(nextFriendsPage), [a.userId]);
    assert.equal(firstFriendsPage.meta.total_items, 2);
    assert.equal(firstFriendsPage.meta.has_next, true);
    assert.equal(nextFriendsPage.meta.has_next, false);
    assert.deepEqual(idsOf(await memberFriends.listProfileFriends(b.userId, { query: 'OUTSIDER' })), [c.userId]);

    for (const [blocker, blocked] of [[c, a], [a, c]]) {
      await blocker.api('friends/block', { method: 'POST', body: { blocked_id: blocked.userId } });
      try {
        for (const sort of ['name', 'recent']) {
          const path = `friends/users/${b.userId}`;
          const filtered = await a.api(path, { query: { limit: 1, sort } });
          assert.deepEqual(filtered.data.map(row => row.friend.user_id), [a.userId]);
          assert.equal(filtered.meta.total_items, 1);
          assert.equal(filtered.meta.total_pages, 1);
          assert.equal(filtered.meta.has_next, false);
          const search = await a.api(path, { query: { limit: 1, sort, search: 'OUTSIDER' } });
          assert.deepEqual(search.data, []);
          assert.equal(search.meta.total_items, 0);
        }
        assert.equal((await ownerFriends.listProfileFriends(b.userId)).meta.total_items, 2);
      } finally {
        await blocker.api(`friends/block/${blocked.userId}`, { method: 'DELETE' });
      }
    }
    await block();
    await assert.rejects(memberFriends.listProfileFriends(b.userId), { status: 404 });
    console.log('PASS: profile friends enforce privacy, search and paginate, keep the viewer as a valid entry, and omit blocks in both directions before counting.');
  } finally {
    try {
      for (const session of sessions) await session.logout();
      const ids = fixtures.map(row => row.userId), inIds = { [Op.in]: ids };
      await models.Post.destroy({ where: { user_id: inIds } });
      await models.FriendRequest.destroy({ where: { [Op.or]: [{ sender_id: inIds }, { receiver_id: inIds }] } });
      await models.Friendship.destroy({ where: { [Op.or]: [{ user_id_1: inIds }, { user_id_2: inIds }] } });
      await models.UserBlock.destroy({ where: { [Op.or]: [{ blocker_id: inIds }, { blocked_id: inIds }] } });
      await models.UserNotificationSetting.destroy({ where: { user_id: inIds } });
      for (const row of fixtures) {
        assert.equal(await models.Account.destroy({ where: { account_id: row.accountId, email: row.email } }), 1);
        assert.equal(await models.User.count({ where: { user_id: row.userId } }), 0);
      }
      console.log('CLEANUP: only this run’s 3 local fixture accounts and relationship rows removed.');
    } finally { await sequelize.close(); }
  }
}
main().catch(error => { console.error('User profile integration failed:', error.message); process.exitCode = 1; });
