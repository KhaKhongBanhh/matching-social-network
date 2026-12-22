const AuthService = require('../services/auth.service');
const RegistrationService = require('../services/registration.service');
const GoogleAuthService = require('../services/googleAuth.service');
const ApiError = require('../../../utils/ApiError');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');

const requestRegistrationCode = asyncHandler(async (req, res) => {
  const data = await RegistrationService.requestCode(req.body.email);
  return ApiResponse.success(res, 200, 'Hãy kiểm tra hộp thư của bạn.', data);
});

const verifyRegistrationCode = asyncHandler(async (req, res) => {
  const data = await RegistrationService.verifyCode(req.body.email, req.body.code);
  return ApiResponse.success(res, 200, 'Email đã được xác thực.', data);
});

const register = asyncHandler(async (req, res) => {
  const data = await RegistrationService.finish(req.body);
  return ApiResponse.success(res, 201, 'Đăng ký thành công.', data);
});

/**
 * Xác thực email
 * GET /api/v1/auth/verify-email?token=xxx
 */
const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.query;
  if (!token) {
    return ApiResponse.error(res, 400, 'Token không được để trống');
  }
  const data = await AuthService.verifyEmail(token);
  return ApiResponse.success(res, 200, data.message);
});

/**
 * Gửi lại email xác thực
 * POST /api/v1/auth/resend-verification
 */
const resendVerification = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const data = await AuthService.resendVerification(email);
  return ApiResponse.success(res, 200, data.message);
});

/**
 * Đăng nhập
 * POST /api/v1/auth/login
 */
const loginFor = role => asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const data = await AuthService.login({ email, password }, req, res, role);
  return ApiResponse.success(res, 200, 'Đăng nhập thành công.', data);
});

const googleConfig = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const data = await GoogleAuthService.configure(req, res);
  return ApiResponse.success(res, 200, 'Cấu hình đăng nhập Google.', data);
});

const googleLogin = asyncHandler(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  try {
    const account = await GoogleAuthService.signIn(req);
    const data = await AuthService.openLoginSession(account, req, res);
    return ApiResponse.success(res, 200, 'Đăng nhập thành công.', data);
  } catch (error) {
    if (error instanceof ApiError) throw error;
    console.error('Google sign-in failed to create an app session.');
    throw ApiError.internal('Không thể đăng nhập bằng Google. Vui lòng thử lại sau.');
  }
});

/**
 * Refresh Token
 * POST /api/v1/auth/refresh-token
 */
const refreshToken = asyncHandler(async (req, res) => {
  const refreshTokenValue = req.cookies.refreshToken;
  const data = await AuthService.refreshToken(refreshTokenValue, res);
  return ApiResponse.success(res, 200, 'Token đã được làm mới.', data);
});

/**
 * Quên mật khẩu - Gửi OTP
 * POST /api/v1/auth/forgot-password
 */
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const data = await AuthService.forgotPassword(email);
  return ApiResponse.success(res, 200, data.message);
});

/**
 * Xác thực OTP
 * POST /api/v1/auth/verify-otp
 */
const verifyOTP = asyncHandler(async (req, res) => {
  const { email, otp } = req.body;
  const data = await AuthService.verifyOTP({ email, otp });
  return ApiResponse.success(res, 200, 'OTP hợp lệ.', data);
});

/**
 * Đặt lại mật khẩu
 * POST /api/v1/auth/reset-password
 */
const resetPassword = asyncHandler(async (req, res) => {
  const { reset_token, new_password } = req.body;
  const data = await AuthService.resetPassword({ reset_token, new_password });
  return ApiResponse.success(res, 200, data.message);
});

/**
 * Đăng xuất
 * POST /api/v1/auth/logout
 */
const logout = asyncHandler(async (req, res) => {
  const refreshTokenValue = req.cookies.refreshToken;
  const data = await AuthService.logout(refreshTokenValue, req.user.accountId, res);
  return ApiResponse.success(res, 200, data.message);
});

/**
 * Đăng xuất tất cả thiết bị
 * POST /api/v1/auth/logout-all
 */
const logoutAll = asyncHandler(async (req, res) => {
  const data = await AuthService.logoutAll(req.user.accountId, res);
  return ApiResponse.success(res, 200, data.message);
});

/**
 * Đổi mật khẩu
 * PUT /api/v1/auth/change-password
 */
const changePassword = asyncHandler(async (req, res) => {
  const { current_password, new_password } = req.body;
  const data = await AuthService.changePassword({ current_password, new_password }, req.user.accountId);
  return ApiResponse.success(res, 200, data.message);
});

module.exports = {
  requestRegistrationCode,
  verifyRegistrationCode,
  register,
  verifyEmail,
  resendVerification,
  login: loginFor('USER'),
  adminLogin: loginFor('ADMIN'),
  googleConfig,
  googleLogin,
  refreshToken,
  forgotPassword,
  verifyOTP,
  resetPassword,
  logout,
  logoutAll,
  changePassword,
};
