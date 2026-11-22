const multer = require('multer');
const ApiError = require('../utils/ApiError');
const { TYPES, LIMIT } = require('../modules/conversation/helpers/privateAttachments');
module.exports = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: LIMIT, files: 5, fields: 2, fieldSize: 25000, parts: 7 },
  fileFilter(req, file, callback) {
    callback(TYPES.includes(file.mimetype) ? null : ApiError.badRequest('Định dạng tệp không được hỗ trợ'), TYPES.includes(file.mimetype));
  },
}).array('files', 5);
