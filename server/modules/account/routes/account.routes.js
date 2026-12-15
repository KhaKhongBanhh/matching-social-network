const express = require('express');
const router = express.Router();
const accountController = require('../controllers/account.controller');
const { authenticate, authenticateSession } = require('../../../middlewares/auth.middleware');
const validate = require('../../../middlewares/validate.middleware');
const uploadProfileImage = require('../../../middlewares/profileImageUpload.middleware');
const {
  updateUserValidator,
  updateProfileValidator,
  updatePrivacyValidator,
} = require('../validators/account.validator');

// ===== PROTECTED ROUTES (tất cả đều cần đăng nhập) =====

// Lấy thông tin cá nhân
router.get('/me', authenticateSession, accountController.getMyProfile);

// Cập nhật thông tin user
router.put('/me', authenticate, updateUserValidator, validate, accountController.updateUser);

// Cập nhật avatar
router.put('/me/avatar', authenticate, uploadProfileImage('avatar'), accountController.updateAvatar);
router.delete('/me/avatar', authenticate, accountController.removeAvatar);

// Cập nhật ảnh bìa
router.put('/me/cover', authenticate, uploadProfileImage('cover'), accountController.updateCover);
router.delete('/me/cover', authenticate, accountController.removeCover);

// Cập nhật profile mở rộng
router.put('/me/profile', authenticate, updateProfileValidator, validate, accountController.updateProfile);

// Cập nhật cài đặt riêng tư
router.put('/me/privacy', authenticate, updatePrivacyValidator, validate, accountController.updatePrivacy);

// Xem trang cá nhân user khác
router.get('/users/:userId', authenticate, accountController.getUserProfile);

module.exports = router;
