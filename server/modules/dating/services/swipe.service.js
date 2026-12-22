const { createHmac, timingSafeEqual } = require('node:crypto');
const { Op } = require('sequelize');
const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { getOrCreateDirectLocked } = require('../../conversation/helpers/directConversation.helper');
const { notifyConversation, notifyUsers } = require('../../conversation/helpers/conversationEvents');
const { isBlockedEither, withUserPair } = require('../../friend/helpers/friend.helper');
const NotificationService = require('../../notification/services/notification.service');
const { positiveDirections } = require('../../../config/matchingPolicy');
const { discoveryFilters, eligibleUser } = require('../helpers/discoveryEligibility');
const { MATCH_USER_ATTRIBUTES, requireActiveProfile, orderedPair } = require('../helpers/dating.helper');
const { getSuperLikeQuota } = require('../helpers/superLikeQuota');
const { captureSwipe } = require('./behavioralTracking.service');
const { recordMatch } = require('../../ai_data/services/matchingOutcome.service');

const { DatingMatch, DatingProfile, DatingPreference, SwipeInteraction, Conversation, Message, User } = models;

const unavailable = () => ApiError.notFound('Hồ sơ Hẹn hò không khả dụng.');

function undoKey(userId, targetId, swipeId) {
  return createHmac('sha256', process.env.JWT_ACCESS_SECRET)
    .update(JSON.stringify(['dating-undo-skip', userId, targetId, swipeId])).digest('base64url');
}

function skipped(swipe) {
  const { swipe_id, swiper_id, swiped_id } = swipe;
  return { direction: 'LEFT', is_match: false, swipe_id, undo_key: undoKey(swiper_id, swiped_id, swipe_id) };
}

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
    const viewer = await requireActiveProfile(userId, { transaction });
    if (await isBlockedEither(userId, targetId, { transaction })) throw unavailable();
    try {
      await requireActiveProfile(targetId, { transaction });
    } catch (error) {
      if ([403, 404].includes(error.statusCode)) throw unavailable();
      throw error;
    }
    return work(transaction, viewer);
  }, true);
}

async function stillFitsDiscover(viewer, targetId, transaction) {
  const preference = await DatingPreference.findOne({
    where: { dating_profile_id: viewer.dating_profile_id }, transaction,
  });
  const { userWhere, profileWhere } = discoveryFilters({ preference, region_code: viewer.region_code });
  return DatingProfile.findOne({
    attributes: ['dating_profile_id'],
    where: { user_id: targetId, is_active: true, ...profileWhere },
    include: [eligibleUser('user', [], userWhere)],
    transaction,
  });
}

async function outcome(userId, targetId, direction, transaction, match, conversationId) {
  if (!match?.is_active) return { direction, is_match: false };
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
      if (swipe.direction === 'LEFT') return skipped(swipe);
      return outcome(userId, targetId, swipe.direction, transaction, await findMatch(userId, targetId, transaction));
    });
  }

  static async undoSkip(userId, targetId, swipeId, key) {
    const expected = undoKey(userId, targetId, swipeId);
    if (typeof key !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(key) ||
        !timingSafeEqual(Buffer.from(key), Buffer.from(expected))) throw unavailable();
    return withDatingPair(userId, targetId, async (transaction, viewer) => {
      const swipe = await SwipeInteraction.findOne({
        where: { swiper_id: userId, swiped_id: targetId }, transaction,
      });
      if (swipe) {
        const latest = await SwipeInteraction.findOne({
          where: { swiper_id: userId }, attributes: ['swipe_id'],
          order: [['createdAt', 'DESC'], ['swipe_id', 'DESC']], transaction,
        });
        if (swipe.direction !== 'LEFT' || swipe.swipe_id !== swipeId || latest.swipe_id !== swipeId) {
          throw ApiError.conflict('Bạn chỉ có thể hoàn tác lượt bỏ qua gần nhất.');
        }
        await swipe.destroy({ transaction });
      }
      // A retry after a lost response may arrive after the skip was removed.
      const profile = await require('./match.service').getRestoredCard(userId, targetId, viewer, transaction);
      return { swipe_id: swipeId, profile };
    });
  }

  static async swipe(userId, targetId, direction, attribution) {
    const result = await withDatingPair(userId, targetId, async (transaction, viewer) => {
      const where = { swiper_id: userId, swiped_id: targetId };
      const existing = await SwipeInteraction.findOne({ where, transaction });
      const previousMatch = await findMatch(userId, targetId, transaction);
      if (existing) {
        if (existing.direction !== direction) throw ApiError.conflict('Bạn đã chọn thao tác khác cho hồ sơ này.');
        if (direction === 'LEFT') return { data: skipped(existing) };
        return { data: await outcome(userId, targetId, direction, transaction, previousMatch) };
      }
      if (previousMatch) throw unavailable();

      const reciprocal = await SwipeInteraction.findOne({
        where: { swiper_id: targetId, swiped_id: userId },
        attributes: ['direction'],
        transaction,
      });
      if (reciprocal?.direction === 'LEFT') throw unavailable();
      const incomingLike = positiveDirections.includes(reciprocal?.direction);
      // Likes is a separate surface. A positive incoming swipe can be answered
      // even if the sender is outside the viewer's current Discover filters.
      if (!incomingLike && !await stillFitsDiscover(viewer, targetId, transaction)) throw unavailable();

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
      const committed = await SwipeInteraction.create(swipe, { transaction });
      await captureSwipe(userId, targetId, committed, attribution, transaction);
      if (direction === 'LEFT') return { data: skipped(committed) };

      if (!incomingLike) return { data: { direction, is_match: false } };

      const [id1, id2] = orderedPair(userId, targetId);
      const match = await DatingMatch.create({ user_id_1: id1, user_id_2: id2 }, { transaction });
      const direct = await getOrCreateDirectLocked(userId, targetId, transaction, { datingMatchId: match.match_id });
      const { conversationId } = direct;
      await recordMatch(userId, targetId, match, direct, transaction);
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
      notifyUsers([userId, targetId], null, 'dating');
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
