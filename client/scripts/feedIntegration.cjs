// Opt-in real HTTP integration. Creates unique local accounts and removes only
// those accounts, posts, dependent rows and uploaded files in finally.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { deflateSync } = require('node:zlib');
const { localBackend, serverRequire } = require('./authDemo.cjs');

// Small valid PNG fixture, generated without an image library.
function samplePng() {
  function chunk(type, data) {
    const bytes = Buffer.concat([Buffer.from(type), data]);
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc ^= byte;
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    const size = Buffer.alloc(4); size.writeUInt32BE(data.length);
    const checksum = Buffer.alloc(4); checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0);
    return Buffer.concat([size, bytes, checksum]);
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(64, 0); header.writeUInt32BE(64, 4); header[8] = 8; header[9] = 2;
  const pixels = Buffer.alloc(64 * (1 + 64 * 3));
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const offset = y * 193 + 1 + x * 3;
    pixels[offset] = 60 + x; pixels[offset + 1] = 110 + y; pixels[offset + 2] = 95;
  }
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))]);
}

async function main() {
  const baseUrl = process.env.FEED_TEST_API || 'http://localhost:5173/api';
  const target = new URL(baseUrl);
  assert.ok(target.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(target.hostname)
    && ['3000', '5173'].includes(target.port) && target.pathname === '/api', 'Chỉ kiểm thử backend/proxy local.');
  const { sequelize, models } = localBackend();
  const { Op } = serverRequire('sequelize');
  const { deleteFiles } = serverRequire('./utils/fileStorage');
  const bcrypt = serverRequire('bcryptjs');
  const { createAuthSession } = await import('../src/features/auth/session.js');
  const { createPostService } = await import('../src/features/feed/postService.js');
  const { createFeedStore } = await import('../src/features/feed/feedStore.js');
  const { createPostDetailService } = await import('../src/features/feed/postDetailService.js');
  const { createProfilePostsService } = await import('../src/features/feed/profilePostsService.js');
  const { createSavedService, createSavedPostsService } = await import('../src/features/saved/savedService.js');
  const marker = randomUUID();
  const hashtagName = `postaction${marker.replaceAll('-', '')}`;
  let ownsHashtag = false;
  const accounts = [];
  const sessions = [];
  const password = `FeedDemo-${marker}!`;
  const png = samplePng();
  const fixtureDir = path.resolve(__dirname, '../tests/fixtures');
  await fs.mkdir(fixtureDir, { recursive: true });
  await fs.writeFile(path.join(fixtureDir, 'feed-sample.png'), png);

  async function makeSession(label) {
    const accountId = randomUUID();
    const userId = randomUUID();
    const email = `feed-${label}-${marker}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, email, username: `${label}-${marker}`,
        password_hash: await bcrypt.hash(password, 4), role: 'USER', is_active: true, is_email_verified: true }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: `Feed test ${label}` }, { transaction });
    });
    accounts.push({ accountId, userId, email }); // Only committed, newly created identities.
    let cookie = '';
    let signedOut = true;
    const session = createAuthSession({ baseUrl,
      signedOut: { get: () => signedOut, set: value => { signedOut = value; } },
      fetchImpl: async (url, options) => {
        const headers = new Headers(options.headers);
        if (cookie) headers.set('Cookie', cookie);
        const response = await fetch(url, { ...options, headers });
        for (const value of response.headers.getSetCookie()) {
          if (value.startsWith('refreshToken=')) cookie = value.split(';')[0];
        }
        return response;
      },
    });
    sessions.push(session);
    await session.restore();
    await session.login({ email, password });
    return { session, service: createPostService(session) };
  }

  try {
    const owner = await makeSession('owner');
    const viewer = await makeSession('viewer');
    const posts = [];
    const image = new File([png], 'feed-sample.png', { type: 'image/png' });
    for (const visibility of ['PUBLIC', 'FRIENDS', 'PRIVATE']) {
      const post = await owner.service.createPost({ content: `Feed integration ${marker} ${visibility}`, visibility, files: [image] });
      assert.equal(post.visibility, visibility);
      assert.equal(post.media.length, 1);
      assert.equal(post.author.user_id, accounts[0].userId);
      const stored = await models.Post.findByPk(post.post_id);
      assert.equal(stored.user_id, accounts[0].userId);
      assert.equal(stored.content, post.content);
      assert.equal(stored.visibility, visibility);
      assert.equal(await models.PostMedia.count({ where: { post_id: post.post_id, url: post.media[0].url } }), 1);
      posts.push(post);
    }
    posts.push(await owner.service.createPost({ content: '', visibility: 'PUBLIC', files: [image] }));
    posts.push(await owner.service.createPost({ content: `Feed text ${marker}`, visibility: 'PUBLIC', files: [] }));
    assert.equal(posts[3].content, null);
    assert.deepEqual(posts[4].media, []);
    const asset = await fetch(new URL(posts[0].media[0].url, target.origin));
    assert.equal(asset.status, 200);
    assert.match(asset.headers.get('content-type'), /^image\/png/);
    assert.deepEqual(Buffer.from(await asset.arrayBuffer()), png);
    console.log('PASS: real text, image, image-only posts; all visibility values; uploaded PNG served through proxy.');

    const first = await owner.service.getFeed({ limit: 2 });
    const second = await owner.service.getFeed({ limit: 2, cursor: first.cursor });
    const third = await owner.service.getFeed({ limit: 2, cursor: second.cursor });
    assert.equal(first.hasNext, true); assert.equal(second.hasNext, true);
    const ids = [...first.posts, ...second.posts, ...third.posts].map(post => post.post_id);
    assert.equal(new Set(ids).size, ids.length);
    for (const post of posts) assert.ok(ids.includes(post.post_id));
    console.log('PASS: cursor pages retain all five new posts without duplicate IDs.');

    const visible = (await viewer.service.getFeed({ limit: 10 })).posts.map(post => post.post_id);
    for (const post of posts) {
      if (post.visibility === 'PUBLIC') {
        assert.ok(visible.includes(post.post_id));
        assert.equal((await viewer.service.getPost(post.post_id)).post_id, post.post_id);
      } else {
        assert.ok(!visible.includes(post.post_id));
        await assert.rejects(viewer.service.getPost(post.post_id), { status: 404 });
        await assert.rejects(viewer.service.toggleLike(post.post_id), { status: 404 });
      }
    }
    console.log('PASS: a non-friend sees PUBLIC, cannot read/react to FRIENDS or PRIVATE posts.');

    const postId = posts[0].post_id;
    const liked = await owner.service.toggleLike(postId);
    assert.equal(liked.my_reaction, 'LIKE'); assert.equal(liked.reactions_count.total, 1);
    const reactionWhere = { post_id: postId, user_id: accounts[0].userId };
    assert.equal((await models.PostReaction.findOne({ where: reactionWhere })).type, 'LIKE');
    const restored = await owner.service.getPost(postId);
    assert.equal(restored.my_reaction, 'LIKE'); assert.equal(restored.reactions_count.total, 1);
    const unliked = await owner.service.toggleLike(postId);
    assert.equal(unliked.my_reaction, null); assert.equal(unliked.reactions_count.total, 0);
    assert.equal(await models.PostReaction.count({ where: reactionWhere }), 0);

    // Concurrent tabs must serialize the same user's toggles, including when no
    // reaction row exists yet. An even number of toggles must leave no reaction.
    const toggles = await Promise.allSettled(Array.from({ length: 24 }, () => owner.service.toggleLike(postId)));
    assert.equal(toggles.filter(result => result.status === 'rejected').length, 0);
    assert.equal(await models.PostReaction.count({ where: reactionWhere }), 0, 'Concurrent post toggles must not leave duplicate or stale reactions');
    assert.equal((await owner.service.getPost(postId)).reactions_count.total, 0);
    console.log('PASS: post/media/reaction rows match API; 24 concurrent LIKE toggles leave the correct DB state.');

    const react = type => owner.service.toggleReaction(postId, type);
    for (const type of ['LIKE', 'LOVE', 'HAHA', 'WOW', 'SAD', 'ANGRY']) {
      const created = await react(type);
      assert.equal(created.my_reaction, type); assert.equal(created.reactions_count[type], 1);
      assert.equal((await models.PostReaction.findOne({ where: reactionWhere })).type, type);
      assert.equal((await owner.service.getPost(postId)).my_reaction, type);
      assert.equal((await react(type)).reactions_count.total, 0);
    }
    await react('LOVE');
    const changed = await react('LIKE');
    assert.equal(changed.action, 'UPDATED'); assert.equal(changed.reactions_count.total, 1);
    assert.equal((await models.PostReaction.findOne({ where: reactionWhere })).type, 'LIKE');
    const removed = await owner.session.request(`/v1/posts/${postId}/reactions`, { auth: true, method: 'DELETE' });
    assert.equal(removed.data.my_reaction, null); assert.equal(removed.data.reactions_count.total, 0);
    assert.equal(await models.PostReaction.count({ where: reactionWhere }), 0);
    console.log('PASS: frontend service validates all six persisted reaction types; changes/removal retain one-or-zero rows.');

    // Run the same controller and collection adapters used by every PostCard.
    await createSavedService(owner.session).set(postId, true);
    const collections = [owner.service, createProfilePostsService(owner.session, accounts[0].userId),
      createPostDetailService(owner.session, postId), createSavedPostsService(owner.session)];
    const store = createFeedStore(createPostDetailService(owner.session, postId));
    try {
      await store.start();
      const pending = store.toggleReaction(postId, 'LOVE');
      assert.equal(store.toggleReaction(postId, 'LOVE'), pending);
      assert.equal(store.toggleReaction(postId, 'ANGRY'), pending);
      await pending;
      assert.equal(store.getSnapshot().posts[0].my_reaction, 'LOVE');
      const fromViewer = await viewer.service.toggleReaction(postId, 'WOW');
      assert.equal(fromViewer.my_reaction, 'WOW'); assert.equal(fromViewer.reactions_count.total, 2);
      for (const collection of collections) {
        const value = (await collection.getFeed()).posts.find(post => post.post_id === postId);
        assert.ok(value); assert.equal(value.my_reaction, 'LOVE');
        assert.equal(value.reactions_count.LOVE, 1); assert.equal(value.reactions_count.WOW, 1);
        assert.equal(value.reactions_count.total, 2); assert.equal(value.is_saved, true);
      }
      await store.toggleReaction(postId, 'HAHA');
      assert.equal(store.getSnapshot().posts[0].my_reaction, 'HAHA');
      assert.equal(store.getSnapshot().posts[0].reactions_count.total, 2);
      assert.equal((await viewer.service.getPost(postId)).my_reaction, 'WOW');
      await store.toggleReaction(postId, 'HAHA');
      assert.equal(store.getSnapshot().posts[0].reactions_count.total, 1);
      assert.equal(store.getSnapshot().posts[0].my_reaction, null);
      assert.equal(await models.PostReaction.count({ where: reactionWhere }), 0);
      await viewer.service.toggleReaction(postId, 'WOW');
    } finally { store.dispose(); }
    console.log('PASS: shared controller deduplicates rapid choices; feed/profile/detail/saved re-read correctly; two users stay independent.');

    let writes = 0;
    const uncertainStore = createFeedStore({ ...createPostDetailService(owner.session, postId),
      toggleReaction: async (...args) => {
        const result = await owner.service.toggleReaction(...args);
        if (++writes === 1) throw Object.assign(new Error('Simulated lost response after commit'), { code: 'TIMEOUT' });
        return result;
      },
    });
    try {
      await uncertainStore.start();
      await uncertainStore.toggleReaction(postId, 'SAD');
      assert.equal((await models.PostReaction.findOne({ where: reactionWhere })).type, 'SAD');
      assert.equal(uncertainStore.getSnapshot().uncertainPosts[postId], true);
      await uncertainStore.toggleReaction(postId, 'ANGRY');
      assert.equal(writes, 1, 'Unknown write outcome must not be replayed');
      await uncertainStore.reconcilePost(postId);
      assert.equal(uncertainStore.getSnapshot().posts[0].my_reaction, 'SAD');
      assert.equal(uncertainStore.getSnapshot().uncertainPosts[postId], false);
      await uncertainStore.toggleReaction(postId, 'ANGRY');
      assert.equal(writes, 2);
      assert.equal((await models.PostReaction.findOne({ where: reactionWhere })).type, 'ANGRY');
      await uncertainStore.toggleReaction(postId, 'ANGRY');
      assert.equal((await owner.service.getPost(postId)).reactions_count.total, 0);
    } finally { uncertainStore.dispose(); }
    await createSavedService(owner.session).set(postId, false);
    console.log('PASS: a committed reaction with a lost response stays locked; GET reconciliation allows a later deliberate change.');

    const PostService = serverRequire('./modules/content/services/post.service');
    const reactionHook = `reaction-rollback-${marker}`;
    models.PostReaction.addHook('afterCreate', reactionHook, () => { throw new Error('Intentional reaction rollback'); });
    try {
      await assert.rejects(PostService.toggleReaction(postId, accounts[0].userId, 'LIKE'), /Intentional reaction rollback/);
    } finally { models.PostReaction.removeHook('afterCreate', reactionHook); }
    assert.equal(await models.PostReaction.count({ where: reactionWhere }), 0);
    console.log('PASS: failed reaction transaction leaves no committed reaction row.');
    await owner.session.request(`/v1/posts/${postId}`, { method: 'DELETE', auth: true });
    await assert.rejects(owner.service.getPost(postId), { status: 404 });
    console.log('PASS: LIKE/unlike counts persist on re-read; deleted post returns 404.');

    const put = async (session, id, { content, visibility, remove = [], files = [] } = {}) => {
      const form = new FormData();
      if (content !== undefined) form.set('content', content);
      if (visibility !== undefined) form.set('visibility', visibility);
      form.set('remove_media_ids', JSON.stringify(remove));
      files.forEach(file => form.append('media', file, file.name));
      return (await session.request(`/v1/posts/${id}`, { method: 'PUT', auth: true, body: form })).data;
    };
    const remove = (session, id) => session.request(`/v1/posts/${id}`, { method: 'DELETE', auth: true });
    const editable = posts[4];
    await assert.rejects(put(viewer.session, editable.post_id, { content: 'forbidden' }), { status: 403 });
    await assert.rejects(remove(viewer.session, editable.post_id), { status: 403 });
    for (const visibility of ['FRIENDS', 'PRIVATE', 'PUBLIC']) {
      const edited = await put(owner.session, editable.post_id, { content: '  Đã sửa 🌿  ', visibility });
      assert.equal(edited.content, 'Đã sửa 🌿'); assert.equal(edited.visibility, visibility);
      if (visibility === 'PUBLIC') assert.equal((await viewer.service.getPost(editable.post_id)).content, 'Đã sửa 🌿');
      else await assert.rejects(viewer.service.getPost(editable.post_id), { status: 404 });
    }
    const imageOnly = posts[3];
    await assert.rejects(put(owner.session, imageOnly.post_id, { remove: [imageOnly.media[0].media_id] }), { status: 400 });
    assert.equal((await owner.service.getPost(imageOnly.post_id)).media.length, 1);
    assert.equal((await fetch(new URL(imageOnly.media[0].url, target.origin))).status, 200);
    const replaced = await put(owner.session, imageOnly.post_id, { remove: [imageOnly.media[0].media_id], files: [image] });
    assert.equal(replaced.media.length, 1); assert.notEqual(replaced.media[0].media_id, imageOnly.media[0].media_id);
    assert.equal((await fetch(new URL(imageOnly.media[0].url, target.origin))).status, 404);
    assert.equal((await fetch(new URL(replaced.media[0].url, target.origin))).status, 200);
    console.log('PASS: own edits/visibility persist, non-owner writes denied, empty edit refused, media replaced after commit.');

    const failedUploads = [];
    const hookName = `post-actions-${marker}`;
    models.PostMedia.addHook('afterBulkCreate', hookName, records => {
      if (!records.some(record => record.post_id === imageOnly.post_id)) return;
      failedUploads.push(...records.map(record => record.url));
      throw new Error('Intentional post edit rollback');
    });
    try {
      await assert.rejects(PostService.updatePost(imageOnly.post_id, accounts[0].userId,
        { content: 'rollback text', remove_media_ids: [replaced.media[0].media_id] },
        [{ buffer: png, mimetype: 'image/png', originalname: 'rollback.png' }]), /Intentional post edit rollback/);
    } finally { models.PostMedia.removeHook('afterBulkCreate', hookName); }
    assert.equal(failedUploads.length, 1);
    const afterRollback = await owner.service.getPost(imageOnly.post_id);
    assert.equal(afterRollback.content, null); assert.equal(afterRollback.media[0].media_id, replaced.media[0].media_id);
    assert.equal((await fetch(new URL(replaced.media[0].url, target.origin))).status, 200);
    assert.equal((await fetch(new URL(failedUploads[0], target.origin))).status, 404);
    console.log('PASS: forced transaction rollback retains old text/media/file and removes the newly uploaded file.');

    const capped = await owner.service.createPost({ content: 'Concurrent media cap', visibility: 'PUBLIC', files: Array(9).fill(image) });
    const additions = await Promise.allSettled([put(owner.session, capped.post_id, { files: [image] }), put(owner.session, capped.post_id, { files: [image] })]);
    assert.equal(additions.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(additions.find(result => result.status === 'rejected').reason.status, 400);
    assert.equal((await owner.service.getPost(capped.post_id)).media.length, 10);

    assert.equal(await models.Hashtag.count({ where: { name: hashtagName } }), 0);
    ownsHashtag = true;
    const tagged = await owner.service.createPost({ content: `Delete test #${hashtagName}`, visibility: 'PUBLIC', files: [image] });
    await owner.service.createPost({ content: `Retained test #${hashtagName}`, visibility: 'PUBLIC', files: [] });
    const comment = (await owner.session.request(`/v1/posts/${tagged.post_id}/comments`, { method: 'POST', auth: true, body: { content: 'Retained on soft delete' } })).data;
    await owner.service.toggleLike(tagged.post_id);
    const deletions = await Promise.allSettled([remove(owner.session, tagged.post_id), remove(owner.session, tagged.post_id)]);
    assert.equal(deletions.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(deletions.find(result => result.status === 'rejected').reason.status, 404);
    assert.equal((await models.Hashtag.findOne({ where: { name: hashtagName } })).post_count, 1);
    assert.equal(await models.PostMedia.count({ where: { post_id: tagged.post_id } }), 1);
    assert.equal(await models.PostReaction.count({ where: { post_id: tagged.post_id } }), 1);
    await assert.rejects(owner.session.request(`/v1/posts/${tagged.post_id}/reactions`, { auth: true, method: 'DELETE' }), { status: 404 });
    assert.equal(await models.PostReaction.count({ where: { post_id: tagged.post_id } }), 1);
    assert.equal(await models.Comment.count({ where: { comment_id: comment.comment_id } }), 1);
    assert.equal((await fetch(new URL(tagged.media[0].url, target.origin))).status, 200);
    await assert.rejects(owner.session.request(`/v1/comments/${comment.comment_id}`, { auth: true }), { status: 404 });
    await assert.rejects(put(owner.session, tagged.post_id, { content: 'cannot revive' }), { status: 404 });
    for (let i = 0; i < 3; i++) {
      const racing = await owner.service.createPost({ content: `Race ${i}`, visibility: 'PUBLIC', files: [] });
      const outcomes = await Promise.allSettled([put(owner.session, racing.post_id, { content: 'edited' }), remove(owner.session, racing.post_id)]);
      assert.equal(outcomes[1].status, 'fulfilled');
      if (outcomes[0].status === 'rejected') assert.equal(outcomes[0].reason.status, 404);
      assert.equal((await models.Post.findByPk(racing.post_id)).is_deleted, true);
      await assert.rejects(put(owner.session, racing.post_id, { content: 'late edit' }), { status: 404 });
    }
    console.log('PASS: concurrent media cap, double delete decrements hashtag once, soft-delete retention and update/delete races.');
  } finally {
    try {
      for (const session of sessions) await session.logout();
      if (accounts.length) {
        const userIds = accounts.map(account => account.userId);
        const posts = await models.Post.findAll({ where: { user_id: { [Op.in]: userIds } }, attributes: ['post_id'], raw: true });
        const media = posts.length ? await models.PostMedia.findAll({
          where: { post_id: { [Op.in]: posts.map(post => post.post_id) } }, attributes: ['url'], raw: true,
        }) : [];
        // Notification tables may lack cross-schema cascade FKs in local DBs.
        const notificationWhere = { [Op.or]: [{ recipient_id: { [Op.in]: userIds } }, { sender_id: { [Op.in]: userIds } }] };
        const notices = await models.Notification.findAll({ where: notificationWhere, attributes: ['notification_id'], raw: true });
        if (notices.length) await models.NotificationDeliveryLog.destroy({ where: { notification_id: { [Op.in]: notices.map(item => item.notification_id) } } });
        await models.Notification.destroy({ where: notificationWhere });
        // posts.user_id has no cross-schema FK: delete these exact test posts
        // explicitly; their media/reactions cascade through post_id FKs.
        if (posts.length) await models.Post.destroy({ where: {
          post_id: { [Op.in]: posts.map(post => post.post_id) }, user_id: { [Op.in]: userIds },
        } });
        if (ownsHashtag) await models.Hashtag.destroy({ where: { name: hashtagName } });
        for (const account of accounts) {
          assert.equal(await models.Account.destroy({ where: { account_id: account.accountId, email: account.email } }), 1);
        }
        await deleteFiles(media.map(item => item.url));
        assert.equal(await models.Post.count({ where: { user_id: { [Op.in]: userIds } } }), 0);
        assert.equal(await models.User.count({ where: { user_id: { [Op.in]: userIds } } }), 0);
        assert.equal(await models.Notification.count({ where: notificationWhere }), 0);
        console.log('CLEANUP: removed this run’s temporary accounts, dependent rows and uploaded files.');
      }
    } finally { await sequelize.close(); }
  }
}

main().catch(error => { console.error('Feed integration failed:', error.message); process.exitCode = 1; });
