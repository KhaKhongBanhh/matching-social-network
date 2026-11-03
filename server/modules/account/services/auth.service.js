const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { sequelize, models } = require('../../../utils/modelRegistry');
const { hashToken, generateOTP, generateRandomToken } = require('../helpers/token.helper');
const { RefreshSessionService, setRefreshCookie, clearRefreshCookie } = require('./refreshSession.service');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../../../utils/emailService');
const ApiError = require('../../../utils/ApiError');

const { Account, User, UserProfile, UserVerification } = models;
const { RefreshToken } = models;

class AuthService {
  /**
   * Đăng ký tài khoản mới
   */
  static async register({ username, email, password, full_name }) {
    // Kiểm tra username đã tồn tại
    const existingUsername = await Account.findOne({ where: { username } });
    if (existingUsername) {
      throw ApiError.conflict('Username đã được sử dụng');
    }

    // Kiểm tra email đã tồn tại
    const existingEmail = await Account.findOne({ where: { email } });
    if (existingEmail) {
      throw ApiError.conflict('Email đã được sử dụng');
    }

    // Hash password
    const password_hash = await bcrypt.hash(password, 12);

    // Sử dụng transaction để đảm bảo data consistency
    const transaction = await sequelize.transaction();
    try {
      // 1. Tạo account
      const account = await Account.create({
        username,
        email,
        password_hash,
        role: 'USER',
        is_email_verified: false,
        is_active: true,
      }, { transaction });

      // 2. Tạo user
      const user = await User.create({
        account_id: account.account_id,
        full_name,
      }, { transaction });

      // 3. Tạo user_profile mặc định
      await UserProfile.create({
        user_id: user.user_id,
        privacy_level: 'PUBLIC',
      }, { transaction });

      // 4. Tạo verification token
      const verificationToken = generateRandomToken();
      const hashedToken = hashToken(verificationToken);

      await UserVerification.create({
        account_id: account.account_id,
        type: 'EMAIL',
        token: hashedToken,
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h
      }, { transaction });

      await transaction.commit();

      // 5. Gửi email xác thực (không await để không block response)
      sendVerificationEmail(email, verificationToken).catch((err) => {
        console.error('Failed to send verification email:', err.message);
      });

      return {
        account_id: account.account_id,
        username: account.username,
        email: account.email,
        is_email_verified: account.is_email_verified,
      };
    } catch (error) {
      await transaction.rollback();
      throw error;
    }
  }

  /**
   * Xác thực email
   */
  static async verifyEmail(token) {
    const hashedToken = hashToken(token);

    const verification = await UserVerification.findOne({
      where: {
        token: hashedToken,
        type: 'EMAIL',
        is_used: false,
        expires_at: { [Op.gt]: new Date() },
      },
    });

    if (!verification) {
      throw ApiError.badRequest('Token không hợp lệ hoặc đã hết hạn');
    }

    // Cập nhật account và đánh dấu token đã dùng
    await Account.update(
      { is_email_verified: true },
      { where: { account_id: verification.account_id } }
    );

    await verification.update({ is_used: true });

    return { message: 'Email đã được xác thực thành công.' };
  }

  /**
   * Gửi lại email xác thực
   */
  static async resendVerification(email) {
    const account = await Account.findOne({ where: { email } });
    if (!account) {
      // Không leak thông tin email có tồn tại
      return { message: 'Nếu email tồn tại, chúng tôi đã gửi lại email xác thực.' };
    }

    if (account.is_email_verified) {
      throw ApiError.badRequest('Email đã được xác thực');
    }

    // Xóa các verification token cũ
    await UserVerification.destroy({
      where: { account_id: account.account_id, type: 'EMAIL', is_used: false },
    });

    // Tạo token mới
    const verificationToken = generateRandomToken();
    const hashedToken = hashToken(verificationToken);

    await UserVerification.create({
      account_id: account.account_id,
      type: 'EMAIL',
      token: hashedToken,
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    // Gửi email
    sendVerificationEmail(email, verificationToken).catch((err) => {
      console.error('Failed to send verification email:', err.message);
    });

    return { message: 'Nếu email tồn tại, chúng tôi đã gửi lại email xác thực.' };
  }

  /**
   * Đăng nhập
   */
  static async login({ email, password }, req, res) {
    // 1. Tìm account theo email
    const account = await Account.findOne({
      where: { email },
      include: [{ model: User, as: 'user' }],
    });

    if (!account) {
      throw ApiError.unauthorized('Email hoặc mật khẩu không đúng');
    }

    // 2. Kiểm tra is_active
    if (!account.is_active) {
      throw ApiError.forbidden('Tài khoản đã bị vô hiệu hóa');
    }

    // 3. So sánh password
    const isMatch = await bcrypt.compare(password, account.password_hash);
    if (!isMatch) {
      throw ApiError.unauthorized('Email hoặc mật khẩu không đúng');
    }

    // 4. Kiểm tra email verified
    if (!account.is_email_verified) {
      throw ApiError.forbidden('Vui lòng xác thực email trước khi đăng nhập');
    }

    const issued = await RefreshSessionService.open(account, req);
    const user = issued.user;
    const currentAccount = issued.account;
    // The transaction has committed before a usable cookie reaches the client.
    setRefreshCookie(res, issued.refresh);

    return {
      account: {
        account_id: currentAccount.account_id,
        username: currentAccount.username,
        email: currentAccount.email,
        role: currentAccount.role,
      },
      user: user ? {
        user_id: user.user_id,
        full_name: user.full_name,
        avatar_url: user.avatar_url,
      } : null,
      access_token: issued.accessToken,
    };
  }

  /**
   * Refresh Token
   */
  static async refreshToken(refreshTokenValue, res) {
    const issued = await RefreshSessionService.rotate(refreshTokenValue);
    setRefreshCookie(res, issued.refresh);
    return { access_token: issued.accessToken };
  }

  /**
   * Quên mật khẩu - Gửi OTP
   */
  static async forgotPassword(email) {
    const account = await Account.findOne({ where: { email } });

    // Không leak thông tin email
    if (!account) {
      return { message: 'Mã OTP đã được gửi đến email của bạn.' };
    }

    // Xóa các OTP cũ
    await UserVerification.destroy({
      where: { account_id: account.account_id, type: 'PASSWORD_RESET', is_used: false },
    });

    // Tạo OTP
    const otp = generateOTP(6);
    const hashedOTP = hashToken(otp);

    await UserVerification.create({
      account_id: account.account_id,
      type: 'PASSWORD_RESET',
      token: hashedOTP,
      expires_at: new Date(Date.now() + 15 * 60 * 1000), // 15 phút
    });

    // Gửi email
    sendPasswordResetEmail(email, otp).catch((err) => {
      console.error('Failed to send password reset email:', err.message);
    });

    return { message: 'Mã OTP đã được gửi đến email của bạn.' };
  }

  /**
   * Xác thực OTP
   */
  static async verifyOTP({ email, otp }) {
    const account = await Account.findOne({ where: { email } });
    if (!account) {
      throw ApiError.badRequest('OTP không hợp lệ');
    }

    const hashedOTP = hashToken(otp);
    const verification = await UserVerification.findOne({
      where: {
        account_id: account.account_id,
        token: hashedOTP,
        type: 'PASSWORD_RESET',
        is_used: false,
        expires_at: { [Op.gt]: new Date() },
      },
    });

    if (!verification) {
      throw ApiError.badRequest('OTP không hợp lệ hoặc đã hết hạn');
    }

    // Đánh dấu OTP đã dùng
    await verification.update({ is_used: true });

    // Tạo reset token tạm thời
    const resetToken = generateRandomToken();
    const hashedResetToken = hashToken(resetToken);

    await UserVerification.create({
      account_id: account.account_id,
      type: 'PASSWORD_RESET',
      token: hashedResetToken,
      expires_at: new Date(Date.now() + 10 * 60 * 1000), // 10 phút
    });

    return { reset_token: resetToken };
  }

  /**
   * Đặt lại mật khẩu
   */
  static async resetPassword({ reset_token, new_password }) {
    const hashedResetToken = hashToken(reset_token);

    const verification = await UserVerification.findOne({
      where: {
        token: hashedResetToken,
        type: 'PASSWORD_RESET',
        is_used: false,
        expires_at: { [Op.gt]: new Date() },
      },
    });

    if (!verification) {
      throw ApiError.badRequest('Reset token không hợp lệ hoặc đã hết hạn');
    }

    // Hash new password
    const password_hash = await bcrypt.hash(new_password, 12);

    // Cập nhật password
    await Account.update(
      { password_hash },
      { where: { account_id: verification.account_id } }
    );

    // Đánh dấu token đã dùng
    await verification.update({ is_used: true });

    // Revoke tất cả refresh tokens
    await RefreshToken.update(
      { is_revoked: true },
      { where: { account_id: verification.account_id } }
    );

    return { message: 'Mật khẩu đã được đặt lại thành công.' };
  }

  /**
   * Đăng xuất
   */
  static async logout(refreshTokenValue, accountId, res) {
    await RefreshSessionService.revoke(refreshTokenValue, accountId);
    clearRefreshCookie(res);

    return { message: 'Đăng xuất thành công.' };
  }

  /**
   * Đăng xuất tất cả thiết bị
   */
  static async logoutAll(accountId, res) {
    await RefreshSessionService.revokeAll(accountId);
    clearRefreshCookie(res);

    return { message: 'Đã đăng xuất khỏi tất cả thiết bị.' };
  }

  /**
   * Đổi mật khẩu
   */
  static async changePassword({ current_password, new_password }, accountId) {
    const account = await Account.findByPk(accountId);
    if (!account) {
      throw ApiError.notFound('Tài khoản không tồn tại');
    }

    // Verify current password
    const isMatch = await bcrypt.compare(current_password, account.password_hash);
    if (!isMatch) {
      throw ApiError.badRequest('Mật khẩu hiện tại không đúng');
    }

    // Kiểm tra new_password !== current_password
    const isSame = await bcrypt.compare(new_password, account.password_hash);
    if (isSame) {
      throw ApiError.badRequest('Mật khẩu mới phải khác mật khẩu hiện tại');
    }

    // Hash và cập nhật
    const password_hash = await bcrypt.hash(new_password, 12);
    await account.update({ password_hash });

    return { message: 'Đổi mật khẩu thành công.' };
  }
}

module.exports = AuthService;
