const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { withAccess } = require('../helpers/conversationAccess');
const { notifyConversation } = require('../helpers/conversationEvents');
const { formatMessage } = require('../helpers/conversation.helper');
const { textSendHash, validateTextContent } = require('../helpers/textMessage.helper');
const { validId, unavailable, inHistory, includeMessage } = require('./messageState.service');
const AiModerationService = require('./aiModeration.service');

async function edit(id, userId, messageId, body) {
  if (!validId(messageId)) throw unavailable();
  const content = validateTextContent(body?.content), expected = body?.expected_version;
  if (!Number.isInteger(expected) || expected < 0 || expected >= 2147483647) throw ApiError.badRequest('Phiên bản tin nhắn không hợp lệ');
  const result = await withAccess(id, userId, async transaction => {
    const member = await models.ConversationMember.findOne({ where: { conversation_id: id, user_id: userId }, transaction });
    const message = await models.Message.findOne({ where: { conversation_id: id, message_id: messageId, ...inHistory(member) },
      include: includeMessage(), transaction });
    if (!message) throw unavailable();
    if (message.sender_id !== userId) throw ApiError.forbidden('Chỉ người gửi được sửa tin nhắn');
    if (message.type !== 'TEXT') throw ApiError.badRequest('Chỉ sửa được tin nhắn văn bản');
    if (message.is_deleted) throw ApiError.conflict('Tin nhắn đã được thu hồi');
    const data = () => ({ ...formatMessage(message), conversation_id: id });
    // Repeating the same PATCH after a lost response cannot create a revision.
    if (message.content === content && [expected, expected + 1].includes(message.edit_version)) return { changed: false, data: data() };
    if (message.edit_version !== expected) throw ApiError.conflict('Tin nhắn đã thay đổi ở nơi khác');
    const moderation = await AiModerationService.moderateContent(content, userId);
    await message.update({
      content,
      edit_version: expected + 1,
      edited_at: new Date(),
      text_send_hash: message.text_send_hash || textSendHash(message.content),
      moderation_status: moderation.moderation_status,
      moderation_label: moderation.moderation_label,
      moderation_score: moderation.moderation_score,
      moderation_warning: moderation.moderation_warning,
    }, { transaction });
    AiModerationService.logCensorship({
      messageId,
      userId,
      moderationResult: moderation,
    }).catch(() => {});
    await models.Notification.update({ body: moderation.moderation_status === 'BLOCKED' ? 'Tin nhắn đã được ẩn' : content.slice(0, 100) }, { where: { type: 'MESSAGE',
      'data.conversation_id': id, 'data.message_id': messageId }, transaction });
    return { changed: true, data: data() };
  });
  if (result.changed) await notifyConversation(id, 'edit');
  return result.data;
}
module.exports = { edit };
