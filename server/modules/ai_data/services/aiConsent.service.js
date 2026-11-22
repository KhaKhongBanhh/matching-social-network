const { models } = require('../../../utils/modelRegistry');

const { UserBehaviorLog, RecommendationCache, RecommendationLog } = models;

const ACTION_GRANTED = 'AI_DATA_CONSENT_GRANTED';
const ACTION_REVOKED = 'AI_DATA_CONSENT_REVOKED';

const DATA_USAGE_INFO = {
  post_data: 'Nội dung bài viết được sử dụng để cải thiện gợi ý',
  behavior_data: 'Hành vi sử dụng app được phân tích ẩn danh',
  dating_data: 'Sở thích hẹn hò được sử dụng để cải thiện matching',
};

/**
 * AI Data Consent (Phase 9)
 *
 * Lưu consent dưới dạng event trong `ai_data.user_behavior_logs` (không cần migration):
 * bản ghi mới nhất có action GRANTED/REVOKED quyết định trạng thái hiện tại.
 * Mặc định (chưa có bản ghi) = CHƯA đồng ý.
 */
class AiConsentService {
  static async getConsent(userId) {
    const latest = await UserBehaviorLog.findOne({
      where: { user_id: userId, action: [ACTION_GRANTED, ACTION_REVOKED] },
      order: [['createdAt', 'DESC']],
      attributes: ['action', 'createdAt'],
    });

    return {
      is_consented: !!latest && latest.action === ACTION_GRANTED,
      consented_at: latest && latest.action === ACTION_GRANTED ? latest.createdAt : null,
      updated_at: latest ? latest.createdAt : null,
    };
  }

  static async getConsentWithInfo(userId) {
    const consent = await AiConsentService.getConsent(userId);
    return { ...consent, data_usage_info: DATA_USAGE_INFO };
  }

  /**
   * Cập nhật consent. Thu hồi -> xóa dữ liệu AI phái sinh (cache + log gợi ý).
   */
  static async updateConsent(userId, isConsented) {
    const current = await AiConsentService.getConsent(userId);

    // Không ghi log trùng nếu trạng thái không đổi
    if (current.updated_at === null ? isConsented : current.is_consented !== isConsented) {
      await UserBehaviorLog.create({
        user_id: userId,
        action: isConsented ? ACTION_GRANTED : ACTION_REVOKED,
        entity_type: 'SETTING',
        entity_id: userId,
        metadata: { consented: isConsented, timestamp: new Date() },
      });
    }

    if (!isConsented) await AiConsentService.cleanupAiData(userId);

    return AiConsentService.getConsentWithInfo(userId);
  }

  /**
   * Xóa dữ liệu AI phái sinh của user. Giữ lại behavior logs vì chứa lịch sử consent.
   */
  static async cleanupAiData(userId) {
    await Promise.all([
      RecommendationCache.destroy({ where: { user_id: userId } }),
      RecommendationLog.destroy({ where: { user_id: userId } }),
    ]);
  }
}

module.exports = AiConsentService;

