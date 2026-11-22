// Opt-in local HTTP/DB/file checks. Never mutates existing identities or posts.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = process.env.PHOTOS_TEST_API || 'http://localhost:5173/api', target = new URL(baseUrl);
  assert.ok(target.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(target.hostname)
    && ['3000', '5173'].includes(target.port) && target.pathname === '/api', 'Local backend only.');
  const { sequelize, models } = localBackend(), { Op } = serverRequire('sequelize');
  const bcrypt = serverRequire('bcryptjs'), { deleteFiles } = serverRequire('./utils/fileStorage');
  const { createAuthSession } = await import('../src/features/auth/session.js');
  const { createPostService } = await import('../src/features/feed/postService.js');
  const { createProfilePostsService } = await import('../src/features/feed/profilePostsService.js');
  const { createSavedPostsService } = await import('../src/features/saved/savedService.js');
  const { createPostPhotoStore } = await import('../src/features/photos/postPhotoStore.js');
  const fixtures = [], sessions = [], stores = [], uploaded = [], marker = randomUUID(), password = `Photos-${marker}!`;
  const png = await fs.readFile(path.join(__dirname, '../tests/fixtures/feed-sample.png'));
  async function client(label) {
    const accountId = randomUUID(), userId = randomUUID(), email = `photos-${label}-${marker}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, username: `${label}-${marker}`, email,
        password_hash: await bcrypt.hash(password, 4), role: 'USER', is_active: true, is_email_verified: true }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: `Photo test ${label}` }, { transaction });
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
    return { userId, session, posts: createPostService(session),
      api: (url, options = {}) => session.request(`/v1/${url}`, { auth: true, ...options }) };
  }
  async function create(who, visibility, count = 1) {
    const post = await who.posts.createPost({ content: `Photo viewer fixture ${marker}`, visibility,
      files: Array.from({ length: count }, (_, i) => new File([png], `photo-${i}.png`, { type: 'image/png' })) });
    uploaded.push(...post.media.map(media => media.url)); return post;
  }
  async function open(who, post, mediaId = post.media[0].media_id) {
    const store = createPostPhotoStore(who.posts, { postId: post.post_id, mediaId, apiBase: baseUrl });
    stores.push(store); await store.start(); return store;
  }
  try {
    const owner = await client('owner'), viewer = await client('viewer');
    const publicPost = await create(owner, 'PUBLIC', 5), privatePost = await create(owner, 'PRIVATE'), friendsPost = await create(owner, 'FRIENDS');
    // Legacy mixed-media fixture: new video upload is outside this task.
    await models.PostMedia.create({ post_id: publicPost.post_id, type: 'VIDEO', url: 'https://example.test/fixture-video.mp4', order_index: 99 });
    const selected = publicPost.media[4], viewing = await open(viewer, publicPost, selected.media_id);
    assert.equal(viewing.getSnapshot().images.length, 5); assert.equal(viewing.getSnapshot().images[viewing.getSnapshot().index].id, selected.media_id);
    const file = await fetch(viewing.getSnapshot().images[0].src); assert.equal(file.status, 200); assert.match(file.headers.get('content-type'), /^image\//);
    viewing.move(1); assert.equal(viewing.getSnapshot().index, 0); viewing.move(-1); assert.equal(viewing.getSnapshot().index, 4);
    assert.ok((await viewer.posts.getFeed()).posts.some(post => post.post_id === publicPost.post_id));
    assert.ok((await createProfilePostsService(viewer.session, owner.userId).getFeed()).posts.some(post => post.post_id === publicPost.post_id));
    await viewer.api(`posts/${publicPost.post_id}/save`, { method: 'PUT' });
    assert.equal((await createSavedPostsService(viewer.session).getFeed()).posts[0].post_id, publicPost.post_id);
    console.log('PASS: uploaded five images served through Vite, mixed video excluded, exact clicked image beyond preview, navigation and feed/profile/saved entry data.');

    await models.PostMedia.destroy({ where: { post_id: publicPost.post_id, media_id: selected.media_id } });
    await viewing.reload(); assert.equal(viewing.getSnapshot().images.length, 4); assert.equal(viewing.getSnapshot().selectionMissing, true);
    viewing.choose(0); assert.equal(viewing.getSnapshot().selectionMissing, false);
    const broken = await create(owner, 'PUBLIC');
    await models.PostMedia.update({ url: 'javascript:alert(1)' }, { where: { post_id: broken.post_id, media_id: broken.media[0].media_id } });
    const missing = await open(viewer, broken); assert.equal(missing.getSnapshot().images[0].src, null);
    assert.equal((await open(owner, privatePost)).getSnapshot().images.length, 1);
    const denied = await open(viewer, privatePost); assert.equal(denied.getSnapshot().error.status, 404); assert.deepEqual(denied.getSnapshot().images, []);
    await models.Friendship.create({ user_id_1: owner.userId, user_id_2: viewer.userId });
    const friends = await open(viewer, friendsPost); assert.equal(friends.getSnapshot().images.length, 1);
    await models.Friendship.destroy({ where: { user_id_1: owner.userId, user_id_2: viewer.userId } });
    await friends.reload(); assert.equal(friends.getSnapshot().error.status, 404); assert.deepEqual(friends.getSnapshot().images, []);
    console.log('PASS: removed clicked image requires a new selection, invalid media URL becomes placeholder, own PRIVATE allowed, other PRIVATE and unfriended FRIENDS denied.');

    for (const [blocker, blocked] of [[owner, viewer], [viewer, owner]]) {
      const block = await models.UserBlock.create({ blocker_id: blocker.userId, blocked_id: blocked.userId });
      await viewing.reload(); assert.equal(viewing.getSnapshot().error.status, 404); assert.deepEqual(viewing.getSnapshot().images, []);
      await models.UserBlock.destroy({ where: { block_id: block.block_id } });
      await viewing.reload(); assert.equal(viewing.getSnapshot().status, 'ready');
    }
    await models.Post.update({ visibility: 'PRIVATE' }, { where: { post_id: publicPost.post_id } });
    await viewing.reload(); assert.equal(viewing.getSnapshot().error.status, 404); assert.deepEqual(viewing.getSnapshot().images, []);
    await models.Post.update({ visibility: 'PUBLIC' }, { where: { post_id: publicPost.post_id } });
    await viewing.reload(); assert.equal(viewing.getSnapshot().images.length, 4);
    await owner.posts.deletePost(publicPost.post_id);
    await viewing.reload(); assert.equal(viewing.getSnapshot().error.status, 404); assert.deepEqual(viewing.getSnapshot().images, []);
    const unauthenticated = await fetch(`${baseUrl}/v1/posts/${privatePost.post_id}`); assert.equal(unauthenticated.status, 401);
    console.log('PASS: both block directions, public→private and soft deletion remove authorized viewer URLs; reauthorization works and guest API access denied.');
  } finally {
    try {
      stores.forEach(store => store.dispose());
      for (const session of sessions) await session.logout();
      const ids = fixtures.map(row => row.userId);
      if (ids.length) {
        await models.SavedPost.destroy({ where: { user_id: { [Op.in]: ids } } });
        await models.Friendship.destroy({ where: { [Op.or]: [{ user_id_1: { [Op.in]: ids } }, { user_id_2: { [Op.in]: ids } }] } });
        await models.UserBlock.destroy({ where: { [Op.or]: [{ blocker_id: { [Op.in]: ids } }, { blocked_id: { [Op.in]: ids } }] } });
        const posts = await models.Post.findAll({ where: { user_id: { [Op.in]: ids } }, attributes: ['post_id'], raw: true });
        const remainingMedia = posts.length ? await models.PostMedia.findAll({ where: { post_id: { [Op.in]: posts.map(post => post.post_id) } }, attributes: ['url'], raw: true }) : [];
        await models.Post.destroy({ where: { user_id: { [Op.in]: ids } } });
        await models.UserNotificationSetting.destroy({ where: { user_id: { [Op.in]: ids } } });
        for (const row of fixtures) assert.equal(await models.Account.destroy({ where: { account_id: row.accountId, email: row.email } }), 1);
        await deleteFiles([...new Set([...uploaded, ...remainingMedia.map(media => media.url)])]);
        assert.equal(await models.Post.count({ where: { user_id: { [Op.in]: ids } } }), 0);
        assert.equal(await models.User.count({ where: { user_id: { [Op.in]: ids } } }), 0);
      }
      console.log('CLEANUP: only this run’s fixture accounts/tokens, posts/media/files, saves, relationships/blocks and settings removed.');
    } finally { await sequelize.close(); }
  }
}
main().catch(error => { console.error('Post photos integration failed:', error.message); process.exitCode = 1; });
