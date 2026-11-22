const express = require('express');
const router = express.Router();
const settingsController = require('../controllers/settings.controller');
const { authenticate } = require('../../../middlewares/auth.middleware');

router.use(authenticate);

router.get('/', settingsController.getSettings);

// ----- Phiên đăng nhập -----
router.get('/sessions', settingsController.getSessions);
router.delete('/sessions', settingsController.revokeAllOtherSessions);
router.delete('/sessions/:tokenId', settingsController.revokeSession);

// ----- Xác thực tài khoản -----
router.get('/verification', settingsController.getVerificationStatus);
router.post('/verification/resend', settingsController.resendVerification);

module.exports = router;

