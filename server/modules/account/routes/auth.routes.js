const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { authenticate } = require('../../../middlewares/auth.middleware');
const validate = require('../../../middlewares/validate.middleware');
const {
  registerValidator,
  loginValidator,
  resendVerificationValidator,
  forgotPasswordValidator,
  verifyOtpValidator,
  resetPasswordValidator,
  changePasswordValidator,
} = require('../validators/auth.validator');

// ===== PUBLIC ROUTES =====

// Đăng ký tài khoản
router.post('/register', registerValidator, validate, authController.register);

// Xác thực email
router.get('/verify-email', authController.verifyEmail);

// Gửi lại email xác thực
router.post('/resend-verification', resendVerificationValidator, validate, authController.resendVerification);

// Đăng nhập
router.post('/login', loginValidator, validate, authController.login);

// Refresh token (cần cookie, không cần access token)
router.post('/refresh-token', authController.refreshToken);

// Quên mật khẩu - Gửi OTP
router.post('/forgot-password', forgotPasswordValidator, validate, authController.forgotPassword);

// Xác thực OTP
router.post('/verify-otp', verifyOtpValidator, validate, authController.verifyOTP);

// Đặt lại mật khẩu
router.post('/reset-password', resetPasswordValidator, validate, authController.resetPassword);

// ===== PROTECTED ROUTES (cần đăng nhập) =====

// Đăng xuất
router.post('/logout', authenticate, authController.logout);

// Đăng xuất tất cả thiết bị
router.post('/logout-all', authenticate, authController.logoutAll);

// Đổi mật khẩu
router.put('/change-password', authenticate, changePasswordValidator, validate, authController.changePassword);

module.exports = router;
