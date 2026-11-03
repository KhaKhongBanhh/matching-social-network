const multer = require('multer');
const ApiError = require('../utils/ApiError');

// Separate limits so post/video uploads retain their existing contract.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
  fileFilter: (req, file, cb) => ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)
    ? cb(null, true) : cb(ApiError.badRequest('Chỉ nhận ảnh JPEG, PNG hoặc WebP.')),
});
module.exports = field => (req, res, next) => upload.single(field)(req, res, error => {
  if (error instanceof multer.MulterError) return next(ApiError.badRequest(error.code === 'LIMIT_FILE_SIZE'
    ? 'Ảnh tối đa 5 MB.' : 'Mỗi lần chỉ gửi một ảnh đúng field, không kèm dữ liệu khác.'));
  next(error);
});
