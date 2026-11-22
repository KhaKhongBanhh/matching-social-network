const { test } = require('node:test');
const assert = require('node:assert/strict');
const sharp = require('sharp');
const { normalizeProfileImage, isManagedImage, managedFolder } = require('../modules/account/helpers/profileImage.helper');
const image = (buffer, mimetype = 'image/png') => ({ buffer, mimetype });

test('normalization decodes pixels, auto-orients and creates bounded WebP without metadata', async () => {
  const input = await sharp({ create: { width: 1200, height: 800, channels: 3, background: '#76986b' } })
    .jpeg().withMetadata({ orientation: 6 }).toBuffer();
  const avatar = await normalizeProfileImage(image(input, 'image/jpeg'), 'avatar');
  const cover = await normalizeProfileImage(image(input, 'image/jpeg'), 'cover');
  const a = await sharp(avatar).metadata(), c = await sharp(cover).metadata();
  assert.equal(a.format, 'webp'); assert.equal(a.width, 512); assert.equal(a.height, 512);
  assert.equal(c.format, 'webp'); assert.ok(c.width <= 1600 && c.height <= 600);
  assert.equal(c.width, 800); assert.equal(c.height, 300);
  assert.equal(a.exif, undefined); assert.equal(a.orientation, undefined);
});
test('all three accepted formats decode; output never enlarges a small avatar', async () => {
  for (const [format, mimetype] of [['png', 'image/png'], ['jpeg', 'image/jpeg'], ['webp', 'image/webp']]) {
    const input = await sharp({ create: { width: 32, height: 48, channels: 3, background: '#678965' } }).toFormat(format).toBuffer();
    const result = await sharp(await normalizeProfileImage(image(input, mimetype), 'avatar')).metadata();
    assert.equal(result.format, 'webp'); assert.equal(result.width, 32); assert.equal(result.height, 32);
  }
});
test('invalid, empty, oversized, MIME-spoofed, truncated and unsupported files are rejected', async () => {
  const png = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#678965' } }).png().toBuffer();
  for (const file of [undefined, image(Buffer.alloc(0)), image(Buffer.alloc(5 * 1024 * 1024 + 1)),
    image(Buffer.from('<svg/>')), image(png, 'image/jpeg'), image(png, 'image/gif'), image(png.subarray(0, 24))]) {
    await assert.rejects(normalizeProfileImage(file, 'avatar'), { statusCode: 400 });
  }
});
test('pixel and dimension limits reject oversized canvases; animated images are rejected', async () => {
  const tooMany = await sharp({ create: { width: 5000, height: 5000, channels: 3, background: '#678965' } }).png().toBuffer();
  await assert.rejects(normalizeProfileImage(image(tooMany), 'cover'), { statusCode: 400 });
  const tooWide = await sharp({ create: { width: 10001, height: 1, channels: 3, background: '#678965' } }).png().toBuffer();
  await assert.rejects(normalizeProfileImage(image(tooWide), 'cover'), { statusCode: 400 });
  const frames = Buffer.alloc(2 * 2 * 2 * 3, 125); frames.fill(240, 12);
  const animated = await sharp(frames, { raw: { width: 2, height: 4, channels: 3, pageHeight: 2 } }).webp({ loop: 0, delay: [100, 100] }).toBuffer();
  assert.equal((await sharp(animated).metadata()).pages, 2);
  await assert.rejects(normalizeProfileImage(image(animated, 'image/webp'), 'avatar'), { statusCode: 400 });
});
test('managed deletion is scoped by user and slot; traversal, shared, legacy and foreign paths never qualify', () => {
  const prefix = `/uploads/${managedFolder('../user', 'avatar')}/`;
  const url = `${prefix}123456-0123456789abcdef.webp`;
  assert.equal(isManagedImage(url, '../user', 'avatar'), true);
  for (const candidate of ['/uploads/posts/1.png', 'https://example.test/a.png', 'data:image/png;base64,x',
    `${prefix}../../x.webp`, `${prefix}x.svg`, `${url}?query=1`]) assert.equal(isManagedImage(candidate, '../user', 'avatar'), false);
  assert.equal(isManagedImage(url, 'other', 'avatar'), false);
  assert.equal(isManagedImage(url, '../user', 'cover'), false);
  assert.throws(() => managedFolder('user', 'unknown'), { statusCode: 400 });
});
