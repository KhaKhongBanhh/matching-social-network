const express = require('express');
const router = express.Router();
const authController = require('../controllers/auth.controller');
const { authenticateSession } = require('../../../middlewares/auth.middleware');
const validate = require('../../../middlewares/validate.middleware');
const { createRecoveryLimiter } = require('../../../middlewares/recoveryLimiter');
const {
  registerValidator,
  registrationEmail,
  registrationCodeValidator,
  loginValidator,
  resendVerificationValidator,
  forgotPasswordValidator,
  verifyOtpValidator,
  resetPasswordValidator,
  changePasswordValidator,
} = require('../validators/auth.validator');

// ===== PUBLIC ROUTES =====

// Đăng ký tài khoản
const registrationStep = step => (req, res, next) => req.query.step === step ? next() : next('route');
router.post('/register', registrationStep('code'), createRecoveryLimiter(10), registrationEmail(), validate, authController.requestRegistrationCode);
router.post('/register', registrationStep('verify'), createRecoveryLimiter(30), registrationCodeValidator, validate, authController.verifyRegistrationCode);
router.post('/register', createRecoveryLimiter(20), registerValidator, validate, authController.register);

// Xác thực email
router.get('/verify-email', authController.verifyEmail);

// Gửi lại email xác thực
router.post('/resend-verification', createRecoveryLimiter(10), resendVerificationValidator, validate, authController.resendVerification);

// Đăng nhập
router.post('/admin/login', createRecoveryLimiter(20), loginValidator, validate, authController.adminLogin);
router.post('/login', loginValidator, validate, authController.login);

router.get('/google/config', authController.googleConfig);
router.post('/google', authController.googleLogin);

// Refresh token (cần cookie, không cần access token)
router.post('/refresh-token', authController.refreshToken);

// Quên mật khẩu - Gửi OTP
router.post('/forgot-password', createRecoveryLimiter(10), forgotPasswordValidator, validate, authController.forgotPassword);

// Xác thực OTP
router.post('/verify-otp', createRecoveryLimiter(30), verifyOtpValidator, validate, authController.verifyOTP);

// Đặt lại mật khẩu
router.post('/reset-password', createRecoveryLimiter(10), resetPasswordValidator, validate, authController.resetPassword);

// ===== PROTECTED ROUTES (cần đăng nhập) =====

// Đăng xuất
router.post('/logout', authenticateSession, authController.logout);

// Đăng xuất tất cả thiết bị
router.post('/logout-all', authenticateSession, authController.logoutAll);

// Đổi mật khẩu
router.put('/change-password', authenticateSession, createRecoveryLimiter(10), changePasswordValidator, validate, authController.changePassword);

module.exports = router;
