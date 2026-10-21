const multer = require('multer');
const path = require('path');
const ApiError = require('../utils/ApiError');

// Cấu hình lưu file tạm (hoặc dùng memory storage nếu upload cloud)
const storage = multer.memoryStorage();

// Bộ lọc file
const fileFilter = (req, file, cb) => {
  const allowedImageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
  const allowedVideoTypes = ['video/mp4', 'video/mpeg', 'video/quicktime'];
  const allowedTypes = [...allowedImageTypes, ...allowedVideoTypes];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new ApiError(400, 'File type not allowed'), false);
  }
};

// Upload config
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB max
    files: 10,                   // Tối đa 10 files
  },
});

module.exports = upload;
