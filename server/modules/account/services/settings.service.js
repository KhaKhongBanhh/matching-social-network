const { Op } = require('sequelize');
const bcrypt = require('bcryptjs');
const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const AuthService = require('./auth.service');
const NotificationService = require('../../notification/services/notification.service');
const AiConsentService = require('../../ai_data/services/aiConsent.service');
const { parseDeviceInfo } = require('../helpers/device.helper');

const {
  Account, UserProfile, RefreshToken, DatingProfile, UserBlock, UserVerification, TrustScore,
} = models;

const DEFAULT_TRUST_SCORE = { score: 100, level: 'HIGH' };

/**
 * Settings Service (Phase 9): trang cài đặt tổng hợp, phiên đăng nhập, xác thực tài khoản
 */
class SettingsService {
  // ==================== SETTINGS HUB ====================

  static async getSettings(userId, accountId, currentRefreshToken) {
    const [account, profile, notificationSettings, sessions, aiConsent, datingProfile, blockedCount] =
      await Promise.all([
        Account.findByPk(accountId, {
          attributes: ['account_id', 'username', 'email', 'is_email_verified', 'is_active', 'createdAt'],
        }),
        UserProfile.findOne({ where: { user_id: userId }, attributes: ['privacy_level'] }),
        NotificationService.getSettings(userId),
        SettingsService.getActiveSessions(accountId),
        AiConsentService.getConsent(userId),
        DatingProfile.findOne({ where: { user_id: userId }, attributes: ['is_active'] }),
        UserBlock.count({ where: { blocker_id: userId } }),
      ]);

    if (!account) throw ApiError.notFound('Không tìm thấy tài khoản');

    const sessionList = await SettingsService.markCurrent(sessions, currentRefreshToken);
    const current = sessionList.find((s) => s.is_current) || null;

    return {
      account: {
        account_id: account.account_id,
        username: account.username,
        email: account.email,
        is_email_verified: account.is_email_verified,
        is_active: account.is_active,
        created_at: account.createdAt,
      },
      privacy: { privacy_level: profile ? profile.privacy_level : 'PUBLIC' },
      notification_settings: notificationSettings,
      sessions: {
        active_count: sessionList.length,
        current_session: current && {
          device_info: current.device_info,
          ip_address: current.ip_address,
          created_at: current.created_at,
        },
      },
      ai_data_consent: {
        is_consented: aiConsent.is_consented,
        consented_at: aiConsent.consented_at,
      },
      dating: { is_active: datingProfile ? datingProfile.is_active : false, has_profile: !!datingProfile },
      blocked_users_count: blockedCount,
    };
  }

  // ==================== SESSIONS ====================

  static getActiveSessions(accountId) {
    return RefreshToken.findAll({
      where: { account_id: accountId, is_revoked: false, expires_at: { [Op.gt]: new Date() } },
      attributes: ['token_id', 'token_hash', 'device_info', 'ip_address', 'createdAt', 'expires_at'],
      order: [['createdAt', 'DESC']],
    });
  }

  /**
   * Đánh dấu session hiện tại bằng cách so khớp refresh token trong cookie với token_hash
   * (hash = bcrypt nên phải compare từng bản ghi). Không có cookie -> không có session nào là current.
   */
  static async markCurrent(sessions, currentRefreshToken) {
    return Promise.all(sessions.map(async (session) => ({
      token_id: session.token_id,
      device_info: parseDeviceInfo(session.device_info),
      ip_address: session.ip_address,
      is_current: currentRefreshToken ? await bcrypt.compare(currentRefreshToken, session.token_hash) : false,
      created_at: session.createdAt,
      expires_at: session.expires_at,
    })));
  }

  static async getSessions(accountId, currentRefreshToken) {
    const sessions = await SettingsService.getActiveSessions(accountId);
    return SettingsService.markCurrent(sessions, currentRefreshToken);
  }

  /**
   * Thu hồi 1 phiên (không cho thu hồi phiên hiện tại - dùng logout)
   */
  static async revokeSession(accountId, tokenId, currentRefreshToken) {
    const session = await RefreshToken.findOne({ where: { token_id: tokenId, account_id: accountId } });
    if (!session) throw ApiError.notFound('Không tìm thấy phiên đăng nhập');
    if (session.is_revoked) throw ApiError.badRequest('Phiên đăng nhập này đã bị thu hồi');

    if (currentRefreshToken && await bcrypt.compare(currentRefreshToken, session.token_hash)) {
      throw ApiError.badRequest('Không thể thu hồi phiên hiện tại. Vui lòng sử dụng đăng xuất.');
    }

    await session.update({ is_revoked: true });
  }

  /**
   * Thu hồi tất cả phiên khác (trừ phiên hiện tại)
   * @returns {Promise<{ revoked_count: number }>}
   */
  static async revokeAllOtherSessions(accountId, currentRefreshToken) {
    if (!currentRefreshToken) {
      throw ApiError.badRequest('Không xác định được phiên hiện tại. Hãy dùng đăng xuất tất cả thiết bị (POST /auth/logout-all).');
    }

    const sessions = await SettingsService.getActiveSessions(accountId);
    const flags = await Promise.all(sessions.map((s) => bcrypt.compare(currentRefreshToken, s.token_hash)));
    const idsToRevoke = sessions.filter((_, index) => !flags[index]).map((s) => s.token_id);

    if (idsToRevoke.length > 0) {
      await RefreshToken.update({ is_revoked: true }, { where: { token_id: idsToRevoke } });
    }
    return { revoked_count: idsToRevoke.length };
  }

  // ==================== VERIFICATION ====================

  static async getVerificationStatus(accountId, userId) {
    const account = await Account.findByPk(accountId, { attributes: ['email', 'is_email_verified'] });
    if (!account) throw ApiError.notFound('Không tìm thấy tài khoản');

    const [trustScore, verification] = await Promise.all([
      TrustScore.findOne({ where: { user_id: userId }, attributes: ['score', 'level'] }),
      UserVerification.findOne({
        where: { account_id: accountId, type: 'EMAIL', is_used: true },
        attributes: ['updatedAt'],
        order: [['updatedAt', 'DESC']],
      }),
    ]);

    return {
      is_email_verified: account.is_email_verified,
      email: account.email,
      verified_at: account.is_email_verified && verification ? verification.updatedAt : null,
      trust_score: trustScore ? { score: trustScore.score, level: trustScore.level } : DEFAULT_TRUST_SCORE,
    };
  }

  /**
   * Gửi lại email xác thực cho tài khoản đang đăng nhập (dùng lại AuthService)
   */
  static async resendVerification(accountId) {
    const account = await Account.findByPk(accountId, { attributes: ['email'] });
    if (!account) throw ApiError.notFound('Không tìm thấy tài khoản');
    return AuthService.resendVerification(account.email);
  }
}

module.exports = SettingsService;
