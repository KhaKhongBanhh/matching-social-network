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
  const marker = randomUUID();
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
    const restored = await owner.service.getPost(postId);
    assert.equal(restored.my_reaction, 'LIKE'); assert.equal(restored.reactions_count.total, 1);
    const unliked = await owner.service.toggleLike(postId);
    assert.equal(unliked.my_reaction, null); assert.equal(unliked.reactions_count.total, 0);
    await owner.session.request(`/v1/posts/${postId}`, { method: 'DELETE', auth: true });
    await assert.rejects(owner.service.getPost(postId), { status: 404 });
    console.log('PASS: LIKE/unlike counts persist on re-read; deleted post returns 404.');
  } finally {
    try {
      for (const session of sessions) await session.logout();
      if (accounts.length) {
        const userIds = accounts.map(account => account.userId);
        const posts = await models.Post.findAll({ where: { user_id: { [Op.in]: userIds } }, attributes: ['post_id'], raw: true });
        const media = posts.length ? await models.PostMedia.findAll({
          where: { post_id: { [Op.in]: posts.map(post => post.post_id) } }, attributes: ['url'], raw: true,
        }) : [];
        // posts.user_id has no cross-schema FK: delete these exact test posts
        // explicitly; their media/reactions cascade through post_id FKs.
        if (posts.length) await models.Post.destroy({ where: {
          post_id: { [Op.in]: posts.map(post => post.post_id) }, user_id: { [Op.in]: userIds },
        } });
        for (const account of accounts) {
          assert.equal(await models.Account.destroy({ where: { account_id: account.accountId, email: account.email } }), 1);
        }
        await deleteFiles(media.map(item => item.url));
        assert.equal(await models.Post.count({ where: { user_id: { [Op.in]: userIds } } }), 0);
        assert.equal(await models.User.count({ where: { user_id: { [Op.in]: userIds } } }), 0);
        console.log('CLEANUP: removed this run’s temporary accounts, dependent rows and uploaded files.');
      }
    } finally { await sequelize.close(); }
  }
}

main().catch(error => { console.error('Feed integration failed:', error.message); process.exitCode = 1; });
