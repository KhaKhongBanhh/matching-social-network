const AuthService = require('../services/auth.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');

/**
 * Đăng ký tài khoản
 * POST /api/v1/auth/register
 */
const register = asyncHandler(async (req, res) => {
  const { username, email, password, full_name } = req.body;
  const data = await AuthService.register({ username, email, password, full_name });
  return ApiResponse.success(res, 201, 'Đăng ký thành công. Vui lòng kiểm tra email để xác thực tài khoản.', data);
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
  register,
  verifyEmail,
  resendVerification,
  login: loginFor('USER'),
  adminLogin: loginFor('ADMIN'),
  refreshToken,
  forgotPassword,
  verifyOTP,
  resetPassword,
  logout,
  logoutAll,
  changePassword,
};
