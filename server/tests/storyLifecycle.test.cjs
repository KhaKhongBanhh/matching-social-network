const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const sharp = require('sharp');
const { Op } = require('sequelize');

async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'gan-story-test-'));
  const privateRoot = path.join(root, 'private');
  const publicRoot = path.join(root, 'uploads');
  const files = [
    '../utils/modelRegistry',
    '../utils/fileStorage',
    '../modules/content/helpers/storyMedia',
    '../modules/content/services/storyCleanup.service',
  ].map(file => require.resolve(file));
  const cache = files.map(file => require.cache[file]);
  const oldPrivateRoot = process.env.STORY_PRIVATE_UPLOAD_ROOT;
  const oldPublicRoot = process.env.UPLOAD_ROOT;
  process.env.STORY_PRIVATE_UPLOAD_ROOT = privateRoot;
  process.env.UPLOAD_ROOT = publicRoot;
  const stories = new Map();

  function matches(row, where) {
    if (where[Op.or] && !where[Op.or].some(part => matches(row, part))) return false;
    return Object.entries(where).every(([key, value]) => {
      if (value && typeof value === 'object') {
        if (value[Op.ne] !== undefined) return row[key] !== value[Op.ne];
        if (value[Op.lte] !== undefined) return row[key] <= value[Op.lte];
      }
      return row[key] === value;
    });
  }

  const sequelize = {
    transaction: work => work({ LOCK: { UPDATE: 'UPDATE' } }),
    query: async () => {},
  };
  const models = { Story: {
    findAll: async ({ where, limit }) => [...stories.values()].filter(row => matches(row, where)).slice(0, limit),
    findOne: async options => [...stories.values()].find(row => matches(row, options.where)),
  } };
  require.cache[files[0]] = { exports: { sequelize, models } };
  for (const file of files.slice(1)) delete require.cache[file];
  const media = require(files[2]);
  const cleanup = require(files[3]);
  t.after(async () => {
    if (oldPrivateRoot === undefined) delete process.env.STORY_PRIVATE_UPLOAD_ROOT;
    else process.env.STORY_PRIVATE_UPLOAD_ROOT = oldPrivateRoot;
    if (oldPublicRoot === undefined) delete process.env.UPLOAD_ROOT;
    else process.env.UPLOAD_ROOT = oldPublicRoot;
    for (let i = 0; i < files.length; i++) {
      if (cache[i]) require.cache[files[i]] = cache[i];
      else delete require.cache[files[i]];
    }
    await fs.rm(root, { recursive: true, force: true });
  });
  const seed = (storyId, url, expiresAt) => {
    const row = {
      story_id: storyId, media_url: url, expires_at: expiresAt, cleanup_retry_at: null,
      update: async values => Object.assign(row, values),
      destroy: async () => stories.delete(storyId),
    };
    stories.set(storyId, row);
    return row;
  };
  return { media, cleanup, stories, seed, privateRoot, publicRoot };
}

async function imageFile() {
  const buffer = await sharp({ create: {
    width: 2, height: 2, channels: 4, background: '#aa8833',
  } }).png().toBuffer();
  return { mimetype: 'image/png', buffer, originalname: 'example.png' };
}

test('Story image is validated and stored privately and only owned references are resolved', async t => {
  const { media, privateRoot } = await fixture(t);
  const saved = await media.saveStoryMedia(await imageFile());
  const file = await media.readStoryMedia(saved.reference, saved.type);
  assert.equal(path.dirname(file.path), privateRoot);
  assert.equal(file.mime, 'image/png');
  assert.ok((await fs.stat(file.path)).size > 0);
  assert.equal(media.storyMediaUrl('story-1'), '/api/v1/stories/story-1/media');

  for (const reference of ['/uploads/posts/photo.png', '/uploads/stories/unowned.png', 'https://example.test/a.png']) {
    assert.equal(media.resolveStoryMedia(reference), null);
    await assert.rejects(media.readStoryMedia(reference, 'IMAGE'), { statusCode: 404 });
  }
  await assert.rejects(media.saveStoryMedia({ mimetype: 'image/png', buffer: Buffer.from('not an image') }), { statusCode: 400 });
  await assert.rejects(media.readStoryMedia(saved.reference, 'VIDEO'), { statusCode: 404 });
});

test('saved MP4 stories can be served and their files are removed on expiry', async t => {
  const { media, cleanup, stories, seed } = await fixture(t);
  const now = new Date('2026-12-02T00:00:00.000Z');
  const buffer = Buffer.from('000000186674797069736f6d0000020069736f6d6d703431', 'hex');
  const saved = await media.saveStoryMedia({ mimetype: 'video/mp4', buffer, originalname: 'fixture.mp4' });
  const file = await media.readStoryMedia(saved.reference, 'VIDEO');
  assert.equal(file.mime, 'video/mp4');
  assert.deepEqual(await fs.readFile(file.path), buffer);
  assert.equal(media.resolveStoryMedia('/uploads/stories/1800000000000-0123456789abcdef.mp4').mime, 'video/mp4');
  seed('expired-video', saved.reference, new Date(now.getTime() - 1));
  assert.deepEqual(await cleanup.cleanupExpiredStories({ now }), { removed: 1, skipped: 0, deferred: 0 });
  assert.equal(stories.size, 0);
  await assert.rejects(fs.access(file.path), { code: 'ENOENT' });
});

test('expiry removes owned files, preserves shared or outside media, and retries an unlink failure', async t => {
  const { media, cleanup, stories, seed, privateRoot, publicRoot } = await fixture(t);
  const now = new Date('2026-12-02T00:00:00.000Z');
  const expired = new Date(now.getTime() - 1000);
  const active = new Date(now.getTime() + 3600_000);
  const ownMedia = await media.saveStoryMedia(await imageFile());
  const sharedMedia = await media.saveStoryMedia(await imageFile());
  seed('owned', ownMedia.reference, expired);
  seed('shared-expired', sharedMedia.reference, expired);
  seed('shared-active', sharedMedia.reference, active);
  seed('external', 'https://example.test/a.png', expired);

  const postsDir = path.join(publicRoot, 'posts');
  await fs.mkdir(postsDir, { recursive: true });
  const outside = path.join(postsDir, 'photo.png');
  await fs.writeFile(outside, 'different feature owns this file');
  seed('outside', '/uploads/posts/photo.png', expired);

  const legacyReference = '/uploads/stories/1800000000000-0123456789abcdef.png';
  const legacyFile = media.resolveStoryMedia(legacyReference);
  await fs.mkdir(path.dirname(legacyFile.path), { recursive: true });
  await fs.writeFile(legacyFile.path, 'previous version story');
  seed('legacy', legacyReference, expired);

  const invalidStoredName = 'f08d6aab-d4d0-435b-8c90-291ac440c7f2.png';
  const retryPath = path.join(privateRoot, invalidStoredName);
  await fs.mkdir(retryPath);
  const retry = seed('retry', '/private/stories/' + invalidStoredName, expired);
  assert.deepEqual(await cleanup.cleanupExpiredStories({ now }),
    { removed: 5, skipped: 0, deferred: 1 });
  assert.deepEqual([...stories.keys()], ['shared-active', 'retry']);
  assert.equal(retry.cleanup_retry_at.getTime(), now.getTime() + 300_000);
  await assert.rejects(fs.access(media.resolveStoryMedia(ownMedia.reference).path), { code: 'ENOENT' });
  await assert.rejects(fs.access(legacyFile.path), { code: 'ENOENT' });
  await fs.access(media.resolveStoryMedia(sharedMedia.reference).path);
  await fs.access(outside);

  await fs.rmdir(retryPath);
  assert.deepEqual(await cleanup.cleanupExpiredStories({ now: new Date(now.getTime() + 60_000) }),
    { removed: 0, skipped: 0, deferred: 0 });
  assert.deepEqual(await cleanup.cleanupExpiredStories({ now: retry.cleanup_retry_at }),
    { removed: 1, skipped: 0, deferred: 0 });
  assert.deepEqual([...stories.keys()], ['shared-active']);
});
