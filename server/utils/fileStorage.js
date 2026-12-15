const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const fsp = fs.promises;

/**
 * Lưu trữ file upload trên local disk (thư mục server/uploads).
 * Các file được serve tĩnh tại `/uploads/...` (xem server/index.js).
 *
 * Khi chuyển sang cloud storage (S3, Cloudinary,...) chỉ cần thay đổi
 * nội dung của saveFile/deleteFile, các service gọi tới không cần sửa.
 */

const UPLOAD_ROOT = process.env.NODE_ENV === 'test' && process.env.UPLOAD_ROOT ? path.resolve(process.env.UPLOAD_ROOT) : path.join(__dirname, '..', 'uploads');
const PUBLIC_PREFIX = '/uploads';

const EXT_BY_MIME = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/gif': '.gif',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/mpeg': '.mpeg',
  'video/quicktime': '.mov',
};

/**
 * Xác định loại media từ mimetype
 * @param {string} mimetype
 * @returns {'IMAGE'|'VIDEO'}
 */
const getMediaType = (mimetype) => (mimetype && mimetype.startsWith('image/') ? 'IMAGE' : 'VIDEO');

/**
 * Xóa 1 file đã upload theo URL public.
 * Bỏ qua các URL bên ngoài (mock data, cloud, data URL,...).
 * @param {string} url - VD: /uploads/posts/123-abc.jpg
 */
const deleteFile = async (url) => {
  if (!url || typeof url !== 'string' || !url.startsWith(`${PUBLIC_PREFIX}/`)) return;

  const relativePath = url.slice(PUBLIC_PREFIX.length + 1);
  const filePath = path.resolve(UPLOAD_ROOT, relativePath);

  // Chống path traversal
  if (!filePath.startsWith(UPLOAD_ROOT + path.sep)) return;

  try {
    await fsp.unlink(filePath);
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error(`[FileStorage] Không thể xóa file ${url}:`, error.message);
    }
  }
};

/**
 * Xóa nhiều file
 * @param {string[]} urls
 */
const deleteFiles = async (urls = []) => {
  await Promise.all(urls.map(deleteFile));
};

/**
 * Lưu 1 file (multer memory storage) vào thư mục con
 * @param {object} file - req.file từ multer (có buffer, mimetype, originalname)
 * @param {string} folder - Thư mục con (posts, stories,...)
 * @returns {Promise<{url: string, type: 'IMAGE'|'VIDEO'}>}
 */
const saveFile = async (file, folder) => {
  const dir = path.join(UPLOAD_ROOT, folder);
  await fsp.mkdir(dir, { recursive: true });

  const ext = EXT_BY_MIME[file.mimetype]
    || path.extname(file.originalname || '').toLowerCase()
    || '';
  const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;

  const filePath = path.join(dir, filename);
  try { await fsp.writeFile(filePath, file.buffer); }
  catch (error) {
    // A failed write may have created a partial file. Only unlink this new path.
    await fsp.unlink(filePath).catch(() => {});
    throw error;
  }

  return {
    url: `${PUBLIC_PREFIX}/${folder}/${filename}`,
    type: getMediaType(file.mimetype),
  };
};

/**
 * Lưu nhiều file. Nếu 1 file lỗi -> xóa các file đã lưu trước đó.
 * @param {object[]} files
 * @param {string} folder
 */
const saveFiles = async (files = [], folder) => {
  const saved = [];
  try {
    for (const file of files) {
      saved.push(await saveFile(file, folder));
    }
    return saved;
  } catch (error) {
    await deleteFiles(saved.map((f) => f.url));
    throw error;
  }
};

module.exports = {
  UPLOAD_ROOT,
  PUBLIC_PREFIX,
  getMediaType,
  saveFile,
  saveFiles,
  deleteFile,
  deleteFiles,
};
