const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const ApiError = require('../../../utils/ApiError');
const { UPLOAD_ROOT } = require('../../../utils/fileStorage');
const { prepareFiles } = require('../../conversation/helpers/privateAttachments');

const PRIVATE_ROOT = path.resolve(process.env.STORY_PRIVATE_UPLOAD_ROOT || path.join(__dirname, '../../../private_uploads/stories'));
const LEGACY_ROOT = path.join(UPLOAD_ROOT, 'stories');
const PRIVATE_PREFIX = '/private/stories/';
const LEGACY_PREFIX = '/uploads/stories/';
const EXTENSIONS = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/mpeg': '.mpeg',
  'video/quicktime': '.mov',
};
const TYPES = Object.fromEntries(Object.entries(EXTENSIONS).map(([mime, extension]) => [extension, mime]));
const privateName = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\.[a-z0-9]+$/;
const legacyName = /^\d{10,15}-[a-f0-9]{16}\.[a-z0-9]+$/;

function resolveStoryMedia(reference) {
  if (typeof reference !== 'string') return null;
  const legacy = reference.startsWith(LEGACY_PREFIX);
  const prefix = legacy ? LEGACY_PREFIX : PRIVATE_PREFIX;
  if (!reference.startsWith(prefix)) return null;
  const name = reference.slice(prefix.length);
  if (!(legacy ? legacyName : privateName).test(name)) return null;
  const mime = TYPES[path.extname(name)];
  if (!mime) return null;
  return { path: path.join(legacy ? LEGACY_ROOT : PRIVATE_ROOT, name), mime };
}

async function saveStoryMedia(file) {
  if (!file || !Object.hasOwn(EXTENSIONS, file.mimetype)) {
    throw ApiError.badRequest('Vui lòng chọn hình ảnh hoặc video hợp lệ cho story');
  }
  const [prepared] = await prepareFiles([file]);
  const name = randomUUID() + EXTENSIONS[prepared.mime];
  const reference = PRIVATE_PREFIX + name;
  const destination = path.join(PRIVATE_ROOT, name);
  await fs.mkdir(PRIVATE_ROOT, { recursive: true });
  // Only clean up paths that this write actually created.
  const handle = await fs.open(destination, 'wx', 0o600);
  try {
    await handle.writeFile(prepared.buffer);
    await handle.close();
  } catch (error) {
    await handle.close().catch(() => {});
    await fs.unlink(destination).catch(() => {});
    throw error;
  }
  return { reference, type: prepared.mime.startsWith('image/') ? 'IMAGE' : 'VIDEO' };
}

async function readStoryMedia(reference, type) {
  const file = resolveStoryMedia(reference);
  const matchesType = file && file.mime.startsWith(type === 'IMAGE' ? 'image/' : 'video/');
  if (!matchesType) throw ApiError.notFound('Không tìm thấy ảnh hoặc video của story');
  try {
    const info = await fs.lstat(file.path);
    if (info.isFile()) return file;
  } catch {
    // Keep private filesystem paths out of API error responses.
  }
  throw ApiError.notFound('Không tìm thấy ảnh hoặc video của story');
}

async function removeStoryMedia(file) {
  // unlink never follows symlinks; the resolved names cannot address other folders.
  await fs.unlink(file.path).catch(error => { if (error.code !== 'ENOENT') throw error; });
}

const storyMediaUrl = id => `/api/v1/stories/${encodeURIComponent(id)}/media`;

module.exports = { saveStoryMedia, readStoryMedia, removeStoryMedia, resolveStoryMedia, storyMediaUrl };
