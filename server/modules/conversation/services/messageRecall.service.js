const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { withAccess } = require('../helpers/conversationAccess');
const { notifyConversation } = require('../helpers/conversationEvents');
const { recordHumanMessage } = require('../../ai_data/services/matchingOutcome.service');

const { validId, unavailable, inHistory, readScoped } = require('./messageState.service');

async function recall(id, userId, messageId) {
  if (!validId(messageId)) throw unavailable();
  const result = await withAccess(id, userId, async (transaction, conversation) => {
    const member = await models.ConversationMember.findOne({ where: { conversation_id: id, user_id: userId }, transaction });
    const message = await models.Message.findOne({ where: { conversation_id: id, message_id: messageId,
      ...inHistory(member) }, attributes: ['message_id', 'sender_id', 'type', 'is_deleted', 'createdAt', 'updatedAt'], transaction });
    if (!message) throw unavailable();
    if (message.sender_id !== userId) throw ApiError.forbidden('Chỉ người gửi được thu hồi tin nhắn');
    if (!['TEXT', 'IMAGE', 'FILE'].includes(message.type)) throw ApiError.badRequest('Không thể thu hồi loại tin nhắn này');
    if (message.is_deleted) return { changed: false };
    // Keep the original payload/fingerprint for idempotent send lookups, but all
    // public DTOs redact it. Attachment authorization already excludes this row.
    await message.update({ is_deleted: true }, { transaction });
    await recordHumanMessage(conversation, {
      messageId, senderId: userId, type: message.type, sentAt: message.createdAt, recalledAt: message.updatedAt,
    }, transaction);
    await models.Notification.update({ body: 'Tin nhắn đã được thu hồi' }, { where: { type: 'MESSAGE',
      'data.conversation_id': id, 'data.message_id': messageId }, transaction });
    return { changed: true };
  });
  if (result.changed) await notifyConversation(id, 'recall');
  return { conversation_id: id, message_id: messageId, is_deleted: true };
}

async function recalled(id, userId, ids) {
  return (await readScoped(id, userId, ids, true)).filter(row => row.is_deleted).map(row => row.message_id);
}
module.exports = { recall, recalled };
