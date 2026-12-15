const validAdminPassword = require('../helpers/adminPassword');
const PasswordRecoveryService = require('./passwordRecovery.service');
const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { sequelize, models } = require('../../../utils/modelRegistry');
const { hashToken, generateRandomToken } = require('../helpers/token.helper');
const { RefreshSessionService, withSessionLock, setRefreshCookie, clearRefreshCookie } = require('./refreshSession.service');
const { sendVerificationEmail } = require('../../../utils/emailService');
const ApiError = require('../../../utils/ApiError');

const { Account, User, UserProfile, UserVerification } = models;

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
      if (!transaction.finished) await transaction.rollback();
      if (error.name === 'SequelizeUniqueConstraintError') {
        const field = Object.keys(error.fields || {}).includes('email') ? 'Email' : 'Username';
        throw ApiError.conflict(`${field} đã được sử dụng`);
      }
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
  static async login({ email, password }, req, res, role = 'USER') {
    // 1. Tìm account theo email
    const account = await Account.findOne({
      where: { email, role },
    });

    if (!account || typeof password !== 'string' || (role === 'ADMIN' && Buffer.byteLength(password) > 72)) {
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
  static forgotPassword(email) { return PasswordRecoveryService.send(email); }

  static verifyOTP(values) { return PasswordRecoveryService.verify(values); }

  static resetPassword(values) { return PasswordRecoveryService.reset(values); }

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

    if (account.role === 'ADMIN' && !validAdminPassword(new_password)) {
      throw ApiError.badRequest('Mật khẩu quản trị cần ít nhất 14 ký tự và tối đa 72 byte.');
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
    await withSessionLock(accountId, async (current, transaction) => {
      if (!current?.is_active || current.password_hash !== account.password_hash) {
        throw ApiError.conflict('Mật khẩu đã thay đổi. Vui lòng đăng nhập lại.');
      }
      await current.update({ password_hash }, { transaction });
      await UserVerification.update({ is_used: true }, {
        where: { account_id: accountId, type: 'PASSWORD_RESET', is_used: false }, transaction,
      });
      await RefreshSessionService.invalidateLocked(current, transaction);
    });

    return { message: 'Đổi mật khẩu thành công.' };
  }
}

module.exports = AuthService;
