const { getOrCreateDirectLocked } = require('../../conversation/helpers/directConversation.helper');
const { notifyConversation } = require('../../conversation/helpers/conversationEvents');
const { Op } = require('sequelize');
const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const NotificationService = require('../../notification/services/notification.service');
const { isBlockedEither, withUserPair } = require('../../friend/helpers/friend.helper');
const {
  MATCH_USER_ATTRIBUTES,
  requireDatingProfile,
  orderedPair,
} = require('../helpers/dating.helper');

const {
  DatingProfile, DatingMatch, SwipeInteraction,
  Conversation, Message, User,
} = models;

class SwipeService {
  /**
   * Swipe LEFT / RIGHT / SUPER. Nếu 2 bên cùng thích -> tạo match + conversation + system message.
   * @returns {Promise<{ is_match: boolean, match?: object }>}
   */
  static async swipe(userId, swipedId, direction) {
    // 1. Validate
    if (userId === swipedId) throw ApiError.badRequest('Bạn không thể swipe chính mình');

    const myProfile = await requireDatingProfile(userId);
    if (!myProfile.is_active) {
      throw ApiError.badRequest('Dating profile của bạn đang tắt. Hãy bật lại để swipe.');
    }

    const [targetUser, targetProfile] = await Promise.all([
      User.findByPk(swipedId, { attributes: MATCH_USER_ATTRIBUTES }),
      DatingProfile.findOne({ where: { user_id: swipedId, is_active: true }, attributes: ['dating_profile_id'] }),
    ]);
    if (!targetUser || !targetProfile) throw ApiError.notFound('Không tìm thấy người dùng này trong hẹn hò');

    if (await isBlockedEither(userId, swipedId)) {
      throw ApiError.notFound('Không tìm thấy người dùng này trong hẹn hò');
    }

    const existingSwipe = await SwipeInteraction.findOne({
      where: { swiper_id: userId, swiped_id: swipedId },
      attributes: ['swipe_id'],
    });
    if (existingSwipe) throw ApiError.conflict('Bạn đã swipe người này trước đó');

    // 2. LEFT -> chỉ ghi nhận
    if (direction === 'LEFT') {
      await SwipeInteraction.create({ swiper_id: userId, swiped_id: swipedId, direction });
      return { is_match: false };
    }

    // 3. RIGHT / SUPER -> ghi nhận + kiểm tra match trong 1 transaction
    const result = await withUserPair(userId, swipedId, async (transaction) => {
      if (await isBlockedEither(userId, swipedId, { transaction })) throw ApiError.notFound('Không tìm thấy người dùng này trong hẹn hò');
      if (await SwipeInteraction.findOne({ where: { swiper_id: userId, swiped_id: swipedId }, transaction })) throw ApiError.conflict('Bạn đã swipe người này trước đó');
      await SwipeInteraction.create({ swiper_id: userId, swiped_id: swipedId, direction }, { transaction });

      const reciprocal = await SwipeInteraction.findOne({
        where: {
          swiper_id: swipedId,
          swiped_id: userId,
          direction: { [Op.in]: ['RIGHT', 'SUPER'] },
        },
        transaction,
      });
      if (!reciprocal) return { isMatch: false };

      const [id1, id2] = orderedPair(userId, swipedId);
      const [match] = await DatingMatch.findOrCreate({
        where: { user_id_1: id1, user_id_2: id2 },
        defaults: { user_id_1: id1, user_id_2: id2, is_active: true, matched_at: new Date() },
        transaction,
      });
      if (!match.is_active) await match.update({ is_active: true, matched_at: new Date() }, { transaction });

      const { conversationId } = await getOrCreateDirectLocked(userId, swipedId, transaction);

      await Message.create({
        conversation_id: conversationId,
        sender_id: userId,
        content: 'Hai bạn đã match! Hãy bắt đầu trò chuyện nào 💕',
        type: 'SYSTEM',
      }, { transaction });

      const conversation = await Conversation.findByPk(conversationId, { transaction });
      conversation.changed('updatedAt', true);
      await conversation.save({ fields: ['updatedAt'], transaction });
      return { isMatch: true, match, conversationId };
    }, true);

    if (!result.isMatch) return { is_match: false };

    await notifyConversation(result.conversationId);

    // 4. Notification cho cả 2 (fire-and-forget, sau khi commit)
    const me = await User.findByPk(userId, { attributes: MATCH_USER_ATTRIBUTES });
    const data = { match_id: result.match.match_id, conversation_id: result.conversationId };
    NotificationService.notify({
      recipientId: swipedId,
      senderId: userId,
      type: 'DATING_MATCH',
      title: 'Match mới! 💕',
      body: `Bạn và ${me ? me.full_name : 'một người dùng'} đã match!`,
      data,
    });
    NotificationService.notify({
      recipientId: userId,
      senderId: swipedId,
      type: 'DATING_MATCH',
      title: 'Match mới! 💕',
      body: `Bạn và ${targetUser.full_name} đã match!`,
      data,
    });

    return {
      is_match: true,
      match: {
        match_id: result.match.match_id,
        matched_user: {
          user_id: targetUser.user_id,
          full_name: targetUser.full_name,
          avatar_url: targetUser.avatar_url,
        },
        conversation_id: result.conversationId,
      },
    };
  }
}

module.exports = SwipeService;

