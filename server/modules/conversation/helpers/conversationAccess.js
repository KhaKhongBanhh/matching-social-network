const { models, sequelize } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { withUserPair, isBlockedEither } = require('../../friend/helpers/friend.helper');
const { Conversation, ConversationMember } = models;

// DIRECT writes use the same ordered User locks as block/unblock, before locking
// the conversation. Recheck membership under that lock; never trust the pre-read.
async function withAccess(id, userId, work) {
  if (typeof id !== 'string' || !id || id.length > 50) throw ApiError.notFound('Hội thoại không khả dụng');
  const initial = await Conversation.findByPk(id, { attributes: ['type'] });
  const initialMembers = initial ? await ConversationMember.findAll({ where: { conversation_id: id }, attributes: ['user_id'], raw: true }) : [];
  if (!initialMembers.some(row => row.user_id === userId)) throw ApiError.notFound('Hội thoại không khả dụng');
  const otherId = initialMembers.find(row => row.user_id !== userId)?.user_id;
  async function locked(transaction) {
    const conversation = await Conversation.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    const members = await ConversationMember.findAll({ where: { conversation_id: id }, attributes: ['user_id'], transaction, raw: true });
    if (!conversation || !members.some(row => row.user_id === userId)) throw ApiError.notFound('Hội thoại không khả dụng');
    const user = await models.User.findByPk(userId, { attributes: ['account_id'], transaction });
    if (!user || !await models.Account.count({ where: { account_id: user.account_id, is_active: true }, transaction })) throw ApiError.notFound('Hội thoại không khả dụng');
    if (conversation.type === 'DIRECT') {
      if (!otherId || members.length !== 2 || !members.some(row => row.user_id === otherId)) throw ApiError.notFound('Hội thoại không khả dụng');
      if (await isBlockedEither(userId, otherId, { transaction })) throw ApiError.forbidden('Không thể gửi tin nhắn trong hội thoại này');
    }
    return work(transaction, conversation);
  }
  return initial.type === 'DIRECT' && otherId
    ? withUserPair(userId, otherId, locked, true)
    : sequelize.transaction(locked);
}
module.exports = { withAccess };
