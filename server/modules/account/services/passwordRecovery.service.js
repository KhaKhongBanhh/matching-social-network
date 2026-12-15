const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { models } = require('../../../utils/modelRegistry');
const { withSessionLock, RefreshSessionService } = require('./refreshSession.service');
const { hashToken, generateOTP, generateRandomToken } = require('../helpers/token.helper');
const { sendPasswordResetEmail } = require('../../../utils/emailService');
const ApiError = require('../../../utils/ApiError');

const { Account, UserVerification } = models;
const generic = { message: 'Nếu email có tài khoản đang hoạt động, hệ thống sẽ gửi mã xác thực. Hãy kiểm tra cả thư rác.' };
const invalid = () => ApiError.badRequest('Mã không hợp lệ, đã dùng hoặc hết hạn. Hãy yêu cầu mã mới.');
const recoveryWhere = accountId => ({ account_id: accountId, type: 'PASSWORD_RESET', is_used: false });

class PasswordRecoveryService {
  static async send(email) {
    const found = await Account.findOne({ where: { email }, attributes: ['account_id'] });
    if (!found) return generic;
    const otp = await withSessionLock(found.account_id, async (account, transaction) => {
      if (account?.role !== 'USER' || !account.is_active || account.email !== email) return null;
      const recent = await UserVerification.findAll({
        where: { account_id: account.account_id, type: 'PASSWORD_RESET', token: { [Op.like]: 'otp1:%' },
          createdAt: { [Op.gt]: new Date(Date.now() - 3600000) } },
        order: [['createdAt', 'DESC'], ['verification_id', 'DESC']], transaction,
      });
      if (recent.length >= 5 || (recent[0] && Date.now() - recent[0].createdAt.getTime() < 60000)) return null;
      await UserVerification.update({ is_used: true }, { where: recoveryWhere(account.account_id), transaction });
      const value = generateOTP(6);
      await UserVerification.create({ account_id: account.account_id, type: 'PASSWORD_RESET',
        token: 'otp1:' + hashToken(value), expires_at: new Date(Date.now() + 900000) }, { transaction });
      return value;
    });
    if (otp) sendPasswordResetEmail(email, otp).catch(() => console.error('Password recovery email delivery failed.'));
    return generic;
  }

  static async verify({ email, otp }) {
    const found = await Account.findOne({ where: { email }, attributes: ['account_id'] });
    if (!found) throw invalid();
    const token = await withSessionLock(found.account_id, async (account, transaction) => {
      if (account?.role !== 'USER' || !account.is_active || account.email !== email) return null;
      const row = await UserVerification.findOne({ where: {
        ...recoveryWhere(account.account_id), token: { [Op.like]: 'otp1:%' }, expires_at: { [Op.gt]: new Date() },
      }, order: [['createdAt', 'DESC'], ['verification_id', 'DESC']], transaction, lock: transaction.LOCK.UPDATE });
      if (!row || row.attempts >= 5) return null;
      if (row.token !== 'otp1:' + hashToken(otp)) {
        await row.update({ attempts: row.attempts + 1, is_used: row.attempts + 1 >= 5 }, { transaction });
        return null;
      }
      await row.update({ is_used: true }, { transaction });
      const value = generateRandomToken();
      await UserVerification.create({ account_id: account.account_id, type: 'PASSWORD_RESET',
        token: 'reset1:' + hashToken(value), expires_at: new Date(Date.now() + 600000) }, { transaction });
      return value;
    });
    if (!token) throw invalid();
    return { reset_token: token };
  }

  static async reset({ reset_token, new_password }) {
    const digest = 'reset1:' + hashToken(reset_token);
    const found = await UserVerification.findOne({ where: { token: digest, type: 'PASSWORD_RESET', is_used: false } });
    if (!found) throw invalid();
    const password_hash = await bcrypt.hash(new_password, 12);
    const changed = await withSessionLock(found.account_id, async (account, transaction) => {
      if (account?.role !== 'USER' || !account.is_active) return false;
      const row = await UserVerification.findOne({ where: {
        ...recoveryWhere(account.account_id), verification_id: found.verification_id, token: digest, expires_at: { [Op.gt]: new Date() },
      }, transaction, lock: transaction.LOCK.UPDATE });
      if (!row) return false;
      await account.update({ password_hash }, { transaction });
      await UserVerification.update({ is_used: true }, { where: recoveryWhere(account.account_id), transaction });
      await RefreshSessionService.invalidateLocked(account, transaction);
      return true;
    });
    if (!changed) throw invalid();
    return { message: 'Mật khẩu đã được đặt lại. Bạn có thể đăng nhập bằng mật khẩu mới.' };
  }
}
module.exports = PasswordRecoveryService;
