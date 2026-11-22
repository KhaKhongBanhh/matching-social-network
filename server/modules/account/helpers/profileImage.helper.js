const sharp = require('sharp');
const { createHash } = require('crypto');
const ApiError = require('../../../utils/ApiError');

const IMAGE_LIMIT = 5 * 1024 * 1024;
const IMAGE_KINDS = { avatar: { width: 512, height: 512 }, cover: { width: 1600, height: 600 } };
const formats = { 'image/jpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp' };
const checkKind = kind => { if (!Object.hasOwn(IMAGE_KINDS, kind)) throw ApiError.badRequest('Loại ảnh không hợp lệ.'); };
const managedFolder = (userId, kind) => {
  checkKind(kind);
  return `profiles/${createHash('sha256').update(userId).digest('hex')}/${kind}`;
};
const isManagedImage = (url, userId, kind) => {
  const prefix = `/uploads/${managedFolder(userId, kind)}/`;
  return typeof url === 'string' && url.startsWith(prefix) && /^\d+-[a-f0-9]{16}\.webp$/.test(url.slice(prefix.length));
};

async function normalizeProfileImage(file, kind) {
  checkKind(kind);
  if (!file || !Buffer.isBuffer(file.buffer) || !file.buffer.length) throw ApiError.badRequest('Vui lòng chọn ảnh không rỗng.');
  if (file.buffer.length > IMAGE_LIMIT) throw ApiError.badRequest('Ảnh tối đa 5 MB.');
  if (!Object.hasOwn(formats, file.mimetype)) throw ApiError.badRequest('Chỉ nhận ảnh JPEG, PNG hoặc WebP.');
  const bytes = file.buffer;
  const signatureMatches = file.mimetype === 'image/jpeg' ? bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))
    : file.mimetype === 'image/png' ? bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
      : bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
  if (!signatureMatches) throw ApiError.badRequest('Nội dung file không khớp định dạng ảnh đã chọn.');
  try {
    const image = sharp(file.buffer, { limitInputPixels: 20000000, failOn: 'warning' });
    const meta = await image.metadata();
    if (meta.format !== formats[file.mimetype] || (meta.pages || 1) !== 1
      || !meta.width || !meta.height || meta.width > 10000 || meta.height > 10000) throw new Error('Unsupported image');
    const swap = [5, 6, 7, 8].includes(meta.orientation);
    const width = swap ? meta.height : meta.width, height = swap ? meta.width : meta.height;
    const target = IMAGE_KINDS[kind];
    const scale = Math.min(1, width / target.width, height / target.height);
    // Decode and re-encode pixels, stripping source metadata; never persist raw input.
    return await image.rotate().resize({ width: Math.max(1, Math.floor(target.width * scale)), height: Math.max(1, Math.floor(target.height * scale)),
      fit: 'cover', position: 'centre', withoutEnlargement: true })
      .webp({ quality: 85 }).toBuffer();
  } catch { throw ApiError.badRequest('Không đọc được ảnh. Hãy dùng JPEG/PNG/WebP tĩnh hợp lệ, tối đa 20 megapixel và 10.000 px mỗi chiều.'); }
}
module.exports = { IMAGE_LIMIT, IMAGE_KINDS, managedFolder, isManagedImage, normalizeProfileImage };
