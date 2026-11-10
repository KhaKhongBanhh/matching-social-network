const { body } = require('express-validator');

/**
 * Validation rules cho đăng ký tài khoản
 */
const registerValidator = [
  body('username')
    .trim()
    .isLength({ min: 3, max: 50 }).withMessage('Username phải từ 3-50 ký tự')
    .matches(/^[a-zA-Z0-9_]+$/).withMessage('Username chỉ chứa chữ cái, số và underscore'),
  body('email')
    .trim()
    .isEmail().withMessage('Email không hợp lệ')
    .normalizeEmail(),
  body('password')
    .isLength({ min: 8 }).withMessage('Mật khẩu tối thiểu 8 ký tự')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Mật khẩu phải chứa chữ hoa, chữ thường và số'),
  body('confirm_password')
    .custom((value, { req }) => value === req.body.password).withMessage('Mật khẩu xác nhận không khớp'),
  body('full_name')
    .trim()
    .isLength({ min: 2, max: 100 }).withMessage('Họ tên phải từ 2-100 ký tự'),
];

/**
 * Validation rules cho đăng nhập
 */
const loginValidator = [
  body('email')
    .trim()
    .isEmail().withMessage('Email không hợp lệ')
    .normalizeEmail(),
  body('password')
    .notEmpty().withMessage('Mật khẩu không được để trống'),
];

/**
 * Validation rules cho gửi lại email xác thực
 */
const resendVerificationValidator = [
  body('email')
    .trim()
    .isEmail().withMessage('Email không hợp lệ')
    .normalizeEmail(),
];

/**
 * Validation rules cho quên mật khẩu
 */
const forgotPasswordValidator = [
  body('email')
    .trim()
    .isEmail().withMessage('Email không hợp lệ')
    .normalizeEmail(),
];

/**
 * Validation rules cho xác thực OTP
 */
const verifyOtpValidator = [
  body('email')
    .trim()
    .isEmail().withMessage('Email không hợp lệ')
    .normalizeEmail(),
  body('otp')
    .trim()
    .isLength({ min: 6, max: 6 }).withMessage('OTP phải đúng 6 chữ số')
    .isNumeric().withMessage('OTP chỉ chứa chữ số'),
];

/**
 * Validation rules cho đặt lại mật khẩu
 */
const resetPasswordValidator = [
  body('reset_token')
    .isString().bail().matches(/^[a-f0-9]{64}$/).withMessage('Reset token không hợp lệ'),
  body('new_password')
    .isLength({ min: 8 }).withMessage('Mật khẩu mới tối thiểu 8 ký tự')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Mật khẩu phải chứa chữ hoa, chữ thường và số'),
  body('confirm_password')
    .custom((value, { req }) => value === req.body.new_password).withMessage('Mật khẩu xác nhận không khớp'),
];

/**
 * Validation rules cho đổi mật khẩu
 */
const changePasswordValidator = [
  body('current_password')
    .notEmpty().withMessage('Mật khẩu hiện tại không được để trống'),
  body('new_password')
    .isLength({ min: 8 }).withMessage('Mật khẩu mới tối thiểu 8 ký tự')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Mật khẩu phải chứa chữ hoa, chữ thường và số'),
  body('confirm_password')
    .custom((value, { req }) => value === req.body.new_password).withMessage('Mật khẩu xác nhận không khớp'),
];

module.exports = {
  registerValidator,
  loginValidator,
  resendVerificationValidator,
  forgotPasswordValidator,
  verifyOtpValidator,
  resetPasswordValidator,
  changePasswordValidator,
};
