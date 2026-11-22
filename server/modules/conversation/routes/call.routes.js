const express = require('express');
const router = express.Router();
const callController = require('../controllers/call.controller');
const { authenticate } = require('../../../middlewares/auth.middleware');
const validate = require('../../../middlewares/validate.middleware');
const { updateCallValidator } = require('../validators/conversation.validator');

// ===== PROTECTED ROUTES =====
router.use(authenticate);

// Cập nhật call status
router.put('/:callId', updateCallValidator, validate, callController.updateCall);

// Kết thúc call
router.put('/:callId/end', callController.endCall);

module.exports = router;
