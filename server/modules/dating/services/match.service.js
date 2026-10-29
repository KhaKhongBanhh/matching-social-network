const { Op, Sequelize } = require('sequelize');
const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { getPaginationMeta } = require('../../../utils/pagination');
const { getFriendIds, getBlockedUserIds } = require('../../friend/helpers/friend.helper');
const {
  DATING_USER_ATTRIBUTES,
  MATCH_USER_ATTRIBUTES,
  calculateAge,
  getBirthDateRange,
  formatMedia,
  sortMedia,
  formatDatingUser,
  requireDatingProfile,
} = require('../helpers/dating.helper');

const {
  DatingProfile, DatingMedia, DatingPreference, DatingMatch, SwipeInteraction,
  Friendship, ConversationMember, Conversation, Message, User, Account,
} = models;

// Số candidate lấy ngẫu nhiên gấp bao nhiêu lần limit để còn sắp xếp theo mutual friends
const CANDIDATE_POOL_FACTOR = 5;

class MatchService {
  // ==================== GỢI Ý MATCHING ====================

  /**
   * Gợi ý dating profile theo preferences:
   * - đang active, không phải mình, chưa swipe, không có quan hệ chặn
   * - đúng giới tính ưa thích, đúng khoảng tuổi (lọc ở SQL theo date_of_birth)
   * - ưu tiên người có bạn chung, còn lại ngẫu nhiên
   * Lưu ý: DB chưa có toạ độ nên chưa lọc được max_distance_km.
   */
  static async getSuggestions(userId, limit = 10) {
    const myProfile = await requireDatingProfile(userId, {
      include: [{ model: DatingPreference, as: 'preference', required: false }],
    });
    if (!myProfile.is_active) {
      throw ApiError.badRequest('Dating profile của bạn đang tắt. Hãy bật lại để nhận gợi ý.');
    }
    const preference = myProfile.preference;

    const [swiped, blockedIds, myFriendIds] = await Promise.all([
      SwipeInteraction.findAll({ where: { swiper_id: userId }, attributes: ['swiped_id'] }),
      getBlockedUserIds(userId),
      getFriendIds(userId),
    ]);
    const excludedIds = [userId, ...swiped.map((s) => s.swiped_id), ...blockedIds];

    // Điều kiện trên bảng users
    const userWhere = {};
    if (preference && preference.preferred_gender && preference.preferred_gender !== 'ANY') {
      userWhere.gender = preference.preferred_gender;
    }
    const { latest, earliest } = getBirthDateRange(preference?.min_age ?? null, preference?.max_age ?? null);
    if (latest || earliest) {
      userWhere.date_of_birth = {
        ...(latest && { [Op.lte]: latest }),
        ...(earliest && { [Op.gte]: earliest }),
      };
    }

    const candidates = await DatingProfile.findAll({
      where: { is_active: true, user_id: { [Op.notIn]: excludedIds } },
      include: [
        {
          model: User,
          as: 'user',
          attributes: DATING_USER_ATTRIBUTES,
          where: userWhere,
          required: true,
          include: [{ model: Account, as: 'account', attributes: [], where: { is_active: true }, required: true }],
        },
        { model: DatingMedia, as: 'media', required: false },
      ],
      order: Sequelize.literal('RANDOM()'),
      limit: limit * CANDIDATE_POOL_FACTOR,
      subQuery: false,
    });

    const mutualCounts = await MatchService.countMutualFriends(
      myFriendIds,
      candidates.map((c) => c.user_id),
    );

    return candidates
      .map((profile) => {
        const user = formatDatingUser(profile.user);
        return {
          dating_profile_id: profile.dating_profile_id,
          user,
          bio: profile.bio,
          media: sortMedia(profile.media).map(formatMedia),
          age: calculateAge(user.date_of_birth),
          mutual_friends_count: mutualCounts.get(profile.user_id) || 0,
        };
      })
      .sort((a, b) => b.mutual_friends_count - a.mutual_friends_count)
      .slice(0, limit);
  }

  /**
   * Đếm bạn chung của mỗi candidate với mình (batch, 1 query)
   * @returns {Promise<Map<string, number>>}
   */
  static async countMutualFriends(myFriendIds, candidateIds) {
    const counts = new Map();
    if (myFriendIds.length === 0 || candidateIds.length === 0) return counts;

    const friendships = await Friendship.findAll({
      where: {
        [Op.or]: [
          { user_id_1: candidateIds, user_id_2: myFriendIds },
          { user_id_1: myFriendIds, user_id_2: candidateIds },
        ],
      },
      attributes: ['user_id_1', 'user_id_2'],
    });

    const candidateSet = new Set(candidateIds);
    friendships.forEach(({ user_id_1: a, user_id_2: b }) => {
      // Phía là candidate nhận +1 bạn chung (phía còn lại là bạn của mình)
      const candidate = candidateSet.has(a) && myFriendIds.includes(b) ? a : b;
      counts.set(candidate, (counts.get(candidate) || 0) + 1);
    });
    return counts;
  }

  // ==================== DANH SÁCH MATCHES ====================

  static async getMatches(userId, { page, limit, offset }) {
    const { count, rows } = await DatingMatch.findAndCountAll({
      where: {
        is_active: true,
        [Op.or]: [{ user_id_1: userId }, { user_id_2: userId }],
      },
      include: [
        { model: User, as: 'user1', attributes: MATCH_USER_ATTRIBUTES },
        { model: User, as: 'user2', attributes: MATCH_USER_ATTRIBUTES },
      ],
      order: [['matched_at', 'DESC']],
      limit,
      offset,
    });

    const conversationByUser = await MatchService.mapConversations(
      userId,
      rows.map((m) => (m.user_id_1 === userId ? m.user_id_2 : m.user_id_1)),
    );

    const items = await Promise.all(rows.map(async (match) => {
      const matchedUser = match.user_id_1 === userId ? match.user2 : match.user1;
      const conversationId = conversationByUser.get(matchedUser.user_id) || null;
      const lastMessage = conversationId
        ? await Message.findOne({
          where: { conversation_id: conversationId, is_deleted: false },
          order: [['createdAt', 'DESC']],
          attributes: ['message_id', 'content', 'type', 'sender_id', 'createdAt'],
        })
        : null;

      return {
        match_id: match.match_id,
        matched_user: {
          user_id: matchedUser.user_id,
          full_name: matchedUser.full_name,
          avatar_url: matchedUser.avatar_url,
        },
        conversation_id: conversationId,
        last_message: lastMessage ? {
          message_id: lastMessage.message_id,
          content: lastMessage.content,
          type: lastMessage.type,
          sender_id: lastMessage.sender_id,
          created_at: lastMessage.createdAt,
        } : null,
        is_active: match.is_active,
        matched_at: match.matched_at,
      };
    }));

    return { items, meta: getPaginationMeta(page, limit, count) };
  }

  /**
   * Map otherUserId -> conversation_id (DIRECT) giữa mình và từng user (batch)
   */
  static async mapConversations(userId, otherUserIds) {
    const result = new Map();
    if (otherUserIds.length === 0) return result;

    const mine = await ConversationMember.findAll({
      where: { user_id: userId },
      attributes: ['conversation_id'],
      include: [{ model: Conversation, as: 'conversation', attributes: [], where: { type: 'DIRECT' }, required: true }],
    });
    if (mine.length === 0) return result;

    const others = await ConversationMember.findAll({
      where: { conversation_id: mine.map((m) => m.conversation_id), user_id: otherUserIds },
      attributes: ['conversation_id', 'user_id'],
    });
    others.forEach((member) => {
      if (!result.has(member.user_id)) result.set(member.user_id, member.conversation_id);
    });
    return result;
  }

  // ==================== UNMATCH ====================

  /**
   * Hủy match: is_active = false. Conversation được giữ nguyên (có thể là cuộc trò chuyện
   * đã tồn tại từ trước giữa 2 người bạn bè).
   */
  static async unmatch(userId, matchId) {
    const match = await DatingMatch.findByPk(matchId);
    if (!match || (match.user_id_1 !== userId && match.user_id_2 !== userId)) {
      throw ApiError.notFound('Không tìm thấy match');
    }
    if (!match.is_active) throw ApiError.badRequest('Match này đã được hủy trước đó');

    await match.update({ is_active: false });
  }
}

module.exports = MatchService;

