const { Op } = require('sequelize');
const { models, sequelize } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { withAccess } = require('../helpers/conversationAccess');
const { notifyConversation } = require('../helpers/conversationEvents');

const validId = id => typeof id === 'string' && id.length > 0 && id.length <= 50;
const unavailable = () => ApiError.notFound('Tin nhắn không khả dụng');

async function recall(id, userId, messageId) {
  if (!validId(messageId)) throw unavailable();
  const result = await withAccess(id, userId, async transaction => {
    const member = await models.ConversationMember.findOne({ where: { conversation_id: id, user_id: userId }, transaction });
    const message = await models.Message.findOne({ where: { conversation_id: id, message_id: messageId,
      ...(member.cleared_at ? { createdAt: { [Op.gt]: member.cleared_at } } : {}) }, transaction });
    if (!message) throw unavailable();
    if (message.sender_id !== userId) throw ApiError.forbidden('Chỉ người gửi được thu hồi tin nhắn');
    if (!['TEXT', 'IMAGE', 'FILE'].includes(message.type)) throw ApiError.badRequest('Không thể thu hồi loại tin nhắn này');
    if (message.is_deleted) return { changed: false };
    // Keep the original payload/fingerprint for idempotent send lookups, but all
    // public DTOs redact it. Attachment authorization already excludes this row.
    await message.update({ is_deleted: true }, { transaction });
    await models.Notification.update({ body: 'Tin nhắn đã được thu hồi' }, { where: { type: 'MESSAGE',
      'data.conversation_id': id, 'data.message_id': messageId }, transaction });
    return { changed: true };
  });
  if (result.changed) await notifyConversation(id, 'recall');
  return { conversation_id: id, message_id: messageId, is_deleted: true };
}

// A read-only reconciliation for *loaded* messages, including old pages. Like
// attachment/history reads it remains available after a DIRECT block.
async function recalled(id, userId, ids) {
  if (!validId(id)) throw unavailable();
  if (!Array.isArray(ids) || ids.length > 50 || ids.some(value => !validId(value))) throw ApiError.badRequest('Chọn tối đa 50 tin nhắn');
  const unique = [...new Set(ids)];
  return sequelize.transaction(async transaction => {
    const conversation = await models.Conversation.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    const member = await models.ConversationMember.findOne({ where: { conversation_id: id, user_id: userId }, transaction });
    const user = await models.User.findByPk(userId, { attributes: ['account_id'], transaction });
    if (!conversation || !member || !user || !await models.Account.count({ where: { account_id: user.account_id, is_active: true }, transaction })) throw unavailable();
    if (!unique.length) return [];
    const rows = await models.Message.findAll({ where: { conversation_id: id, message_id: { [Op.in]: unique },
      ...(member.cleared_at ? { createdAt: { [Op.gt]: member.cleared_at } } : {}) }, attributes: ['message_id', 'is_deleted'], transaction });
    if (rows.length !== unique.length) throw unavailable();
    return rows.filter(row => row.is_deleted).map(row => row.message_id);
  });
}
module.exports = { recall, recalled };
