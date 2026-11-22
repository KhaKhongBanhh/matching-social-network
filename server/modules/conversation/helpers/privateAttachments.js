const path = require('node:path');
const fs = require('node:fs/promises');
const { randomUUID, createHash } = require('node:crypto');
const sharp = require('sharp');
const ApiError = require('../../../utils/ApiError');

const ROOT = path.resolve(__dirname, '../../../private_uploads/messages');
const LEGACY_ROOT = path.resolve(__dirname, '../../../uploads/messages');
const PRIVATE_PREFIX = '/private/messages/';
const LIMIT = 10 * 1024 * 1024;
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/pdf', 'video/mp4', 'video/quicktime', 'video/mpeg'];
const safeName = name => String(name || 'tep-dinh-kem').replace(/[\\/\x00-\x1f\x7f]/g, '_').slice(0, 255);

async function prepareFiles(files) {
  if (!Array.isArray(files) || !files.length || files.length > 5) throw ApiError.badRequest('Chọn từ 1 đến 5 tệp');
  const prepared = [];
  for (const file of files) {
    const buffer = file.buffer;
    if (!Buffer.isBuffer(buffer) || !buffer.length || buffer.length > LIMIT || !TYPES.includes(file.mimetype)) {
      throw ApiError.badRequest('Tệp không hợp lệ hoặc vượt quá 10 MiB');
    }
    let stored = buffer;
    if (file.mimetype.startsWith('image/')) {
      try {
        const image = sharp(buffer, { limitInputPixels: 20000000, animated: file.mimetype === 'image/gif' });
        const info = await image.metadata();
        const formats = { 'image/jpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
        if (info.format !== formats[file.mimetype] || info.width > 10000 || info.height > 10000) throw new Error('Invalid image');
        stored = await image.rotate().toBuffer();
      } catch { throw ApiError.badRequest('Ảnh hỏng, sai định dạng hoặc quá lớn'); }
    } else if (file.mimetype === 'application/pdf') {
      if (!/^%PDF-1\.[0-9]|^%PDF-2\.0/.test(buffer.subarray(0, 8).toString()) || !buffer.subarray(-2048).includes(Buffer.from('%%EOF'))) {
        throw ApiError.badRequest('Tệp PDF không hợp lệ');
      }
    } else {
      const iso = buffer.length >= 12 && ['ftyp', 'moov', 'mdat', 'wide', 'free'].includes(buffer.subarray(4, 8).toString())
        && (buffer.readUInt32BE(0) === 0 || (buffer.readUInt32BE(0) >= 8 && buffer.readUInt32BE(0) <= buffer.length));
      const mpeg = buffer.length >= 4 && buffer[0] === 0 && buffer[1] === 0 && buffer[2] === 1 && [0xba, 0xb3].includes(buffer[3]);
      if (!(file.mimetype === 'video/mpeg' ? mpeg : iso)) throw ApiError.badRequest('Tệp video không hợp lệ');
    }
    prepared.push({ buffer: stored, name: safeName(file.originalname), mime: file.mimetype,
      sourceHash: createHash('sha256').update(buffer).digest('hex') });
  }
  return prepared;
}
function fingerprint(content, files) {
  return createHash('sha256').update(JSON.stringify([content, files.map(file => [file.name, file.mime, file.sourceHash])])).digest('hex');
}
async function save(file) {
  await fs.mkdir(ROOT, { recursive: true });
  const name = randomUUID();
  const target = path.join(ROOT, name);
  try { await fs.writeFile(target, file.buffer, { flag: 'wx' }); }
  catch (error) { await fs.unlink(target).catch(() => {}); throw error; }
  return PRIVATE_PREFIX + name;
}
function resolveStored(url) {
  const legacy = typeof url === 'string' && url.startsWith('/uploads/messages/');
  const prefix = legacy ? '/uploads/messages/' : PRIVATE_PREFIX;
  if (typeof url !== 'string' || !url.startsWith(prefix)) throw ApiError.notFound('Tệp không khả dụng');
  const name = url.slice(prefix.length);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name)) throw ApiError.notFound('Tệp không khả dụng');
  return path.join(legacy ? LEGACY_ROOT : ROOT, name);
}
async function remove(url) { await fs.unlink(resolveStored(url)).catch(error => { if (error.code !== 'ENOENT') throw error; }); }
const attachmentUrl = (conversationId, attachmentId) => `/api/v1/conversations/${encodeURIComponent(conversationId)}/attachments/${encodeURIComponent(attachmentId)}`;
module.exports = { prepareFiles, fingerprint, save, remove, resolveStored, attachmentUrl, safeName, TYPES, LIMIT };
