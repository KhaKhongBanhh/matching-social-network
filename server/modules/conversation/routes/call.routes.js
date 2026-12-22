const express = require('express');
const router = express.Router();
const callController = require('../controllers/call.controller');
const { authenticate } = require('../../../middlewares/auth.middleware');
const validate = require('../../../middlewares/validate.middleware');
const { updateCallValidator } = require('../validators/conversation.validator');
const { getCallIceConfig } = require('../helpers/callIceConfig');
const ApiResponse = require('../../../utils/ApiResponse');

router.use('/ice-config', (req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});

// ===== PROTECTED ROUTES =====
router.use(authenticate);

router.get('/ice-config', (req, res) => {
  return ApiResponse.success(res, 200, 'Success', getCallIceConfig());
});

// Cập nhật call status
router.put('/:callId', updateCallValidator, validate, callController.updateCall);

// Kết thúc call
router.put('/:callId/end', callController.endCall);

module.exports = router;
