const test = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const { prepareFiles, fingerprint, resolveStored } = require('../modules/conversation/helpers/privateAttachments');

test('valid raster formats decode and preserve MIME; MIME spoof and truncated data fail', async () => {
  for (const [format, mime] of [['png', 'image/png'], ['jpeg', 'image/jpeg'], ['webp', 'image/webp'], ['gif', 'image/gif']]) {
    const buffer = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#f00' } }).toFormat(format).toBuffer();
    const [file] = await prepareFiles([{ buffer, mimetype: mime, originalname: 'test' }]);
    assert.equal((await sharp(file.buffer).metadata()).format, format);
    await assert.rejects(prepareFiles([{ buffer: buffer.subarray(0, 10), mimetype: mime }]));
    await assert.rejects(prepareFiles([{ buffer, mimetype: mime === 'image/png' ? 'image/jpeg' : 'image/png' }]));
  }
});
test('PDF and video require format signatures; batch and size limits are enforced', async () => {
  await assert.rejects(prepareFiles([{ buffer: Buffer.from('html'), mimetype: 'application/pdf' }]));
  await assert.rejects(prepareFiles([{ buffer: Buffer.from('not a video'), mimetype: 'video/mp4' }]));
  await assert.rejects(prepareFiles([]));
  await assert.rejects(prepareFiles(Array(6).fill({})));
  await assert.rejects(prepareFiles([{ buffer: Buffer.alloc(10485761), mimetype: 'image/png' }]));
});
test('fingerprint distinguishes file bytes, order, names, MIME and caption', () => {
  const one = { name: 'a', mime: 'image/png', sourceHash: 'one' }, two = { ...one, sourceHash: 'two' };
  const original = fingerprint(null, [one, two]);
  for (const hash of [fingerprint(null, [two, one]), fingerprint('caption', [one, two]),
    fingerprint(null, [{ ...one, name: 'b' }, two]), fingerprint(null, [{ ...one, mime: 'image/jpeg' }, two])]) assert.notEqual(hash, original);
});
test('stored path resolution rejects remote URLs, traversal and malformed private paths', () => {
  for (const url of ['https://example.test/a', '/uploads/posts/a', '/private/messages/../secret', '/private/messages/a/b', '/private/messages/a%2fb', '/private/messages/a:b']) {
    assert.throws(() => resolveStored(url));
  }
  assert.ok(resolveStored('/uploads/messages/old.png').endsWith('old.png'));
  assert.ok(resolveStored('/private/messages/new-id').endsWith('new-id'));
});
