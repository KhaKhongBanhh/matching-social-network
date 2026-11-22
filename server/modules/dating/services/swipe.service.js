const { Op } = require('sequelize');
const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { getOrCreateDirectLocked } = require('../../conversation/helpers/directConversation.helper');
const { notifyConversation } = require('../../conversation/helpers/conversationEvents');
const { isBlockedEither, withUserPair } = require('../../friend/helpers/friend.helper');
const NotificationService = require('../../notification/services/notification.service');
const { MATCH_USER_ATTRIBUTES, requireActiveProfile, orderedPair } = require('../helpers/dating.helper');
const { getSuperLikeQuota } = require('../helpers/superLikeQuota');

const { DatingMatch, SwipeInteraction, Conversation, Message, User } = models;

function findMatch(userId, targetId, transaction) {
  return DatingMatch.findOne({
    where: { [Op.or]: [
      { user_id_1: userId, user_id_2: targetId },
      { user_id_1: targetId, user_id_2: userId },
    ] },
    transaction,
  });
}

function withDatingPair(userId, targetId, work) {
  if (userId === targetId) throw ApiError.badRequest('Bạn không thể thích hoặc bỏ qua chính mình.');
  return withUserPair(userId, targetId, async transaction => {
    await requireActiveProfile(userId, { transaction });
    if (await isBlockedEither(userId, targetId, { transaction })) throw ApiError.notFound('Hồ sơ Hẹn hò không khả dụng.');
    try {
      await requireActiveProfile(targetId, { transaction });
    } catch (error) {
      if ([403, 404].includes(error.statusCode)) throw ApiError.notFound('Hồ sơ Hẹn hò không khả dụng.');
      throw error;
    }
    return work(transaction);
  }, true);
}

async function outcome(userId, targetId, direction, transaction, match, conversationId) {
  if (direction === 'LEFT' || !match?.is_active) return { direction, is_match: false };
  const [target, chats] = await Promise.all([
    User.findByPk(targetId, { attributes: MATCH_USER_ATTRIBUTES, transaction }),
    conversationId ? new Map() : require('./match.service').mapConversations(userId, [targetId], transaction),
  ]);
  return {
    direction,
    is_match: true,
    match: {
      match_id: match.match_id,
      matched_user: { user_id: target.user_id, full_name: target.full_name, avatar_url: target.avatar_url },
      conversation_id: conversationId ?? chats.get(targetId)?.conversation_id ?? null,
    },
  };
}

class SwipeService {
  static async status(userId, targetId) {
    return withDatingPair(userId, targetId, async transaction => {
      const swipe = await SwipeInteraction.findOne({ where: { swiper_id: userId, swiped_id: targetId }, transaction });
      if (!swipe) return { direction: null, is_match: false };
      return outcome(userId, targetId, swipe.direction, transaction, await findMatch(userId, targetId, transaction));
    });
  }

  static async swipe(userId, targetId, direction) {
    const result = await withDatingPair(userId, targetId, async transaction => {
      const where = { swiper_id: userId, swiped_id: targetId };
      const existing = await SwipeInteraction.findOne({ where, transaction });
      const previousMatch = await findMatch(userId, targetId, transaction);
      if (existing) {
        if (existing.direction !== direction) throw ApiError.conflict('Bạn đã chọn thao tác khác cho hồ sơ này.');
        return { data: await outcome(userId, targetId, direction, transaction, previousMatch) };
      }
      if (previousMatch && !previousMatch.is_active) throw ApiError.notFound('Hồ sơ Hẹn hò không khả dụng.');

      const swipe = { ...where, direction };
      if (direction === 'SUPER') {
        // The pair lock also serializes sends from this sender to different targets.
        // Use the same timestamp for the quota check and the new swipe across midnight.
        swipe.createdAt = new Date();
        const quota = await getSuperLikeQuota(userId, swipe.createdAt, transaction);
        if (!quota.remaining) {
          throw new ApiError(429, 'Bạn đã dùng hết lượt Thích nổi bật hôm nay. Lượt mới có lúc 00:00 (giờ Việt Nam).', {
            super_like_quota: quota,
          });
        }
      }
      await SwipeInteraction.create(swipe, { transaction });
      if (direction === 'LEFT') return { data: { direction, is_match: false } };

      if (previousMatch) return { data: await outcome(userId, targetId, direction, transaction, previousMatch) };
      const reciprocal = await SwipeInteraction.findOne({
        where: { swiper_id: targetId, swiped_id: userId, direction: { [Op.in]: ['RIGHT', 'SUPER'] } },
        transaction,
      });
      if (!reciprocal) return { data: { direction, is_match: false } };

      const [id1, id2] = orderedPair(userId, targetId);
      const match = await DatingMatch.create({ user_id_1: id1, user_id_2: id2 }, { transaction });
      const { conversationId } = await getOrCreateDirectLocked(userId, targetId, transaction, { datingMatchId: match.match_id });
      await Message.create({
        conversation_id: conversationId, sender_id: userId, type: 'SYSTEM',
        content: 'Hai bạn đã tương hợp! Hãy bắt đầu trò chuyện nào 💕',
      }, { transaction });
      const chat = await Conversation.findByPk(conversationId, { transaction });
      chat.changed('updatedAt', true);
      await chat.save({ fields: ['updatedAt'], transaction });
      return { createdMatch: true, data: await outcome(userId, targetId, direction, transaction, match, conversationId) };
    });

    if (result.createdMatch) {
      const match = result.data.match;
      await notifyConversation(match.conversation_id);
      const me = await User.findByPk(userId, { attributes: MATCH_USER_ATTRIBUTES });
      const data = { match_id: match.match_id, conversation_id: match.conversation_id };
      for (const [recipientId, senderId, name] of [[targetId, userId, me?.full_name], [userId, targetId, match.matched_user.full_name]]) {
        NotificationService.notify({
          recipientId, senderId, type: 'DATING_MATCH', title: 'Tương hợp mới!',
          body: 'Bạn và ' + (name || 'một người dùng') + ' đã tương hợp.', data,
        });
      }
    }
    return result.data;
  }
}

module.exports = SwipeService;
