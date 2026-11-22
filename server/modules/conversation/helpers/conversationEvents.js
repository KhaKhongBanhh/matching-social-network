const { models } = require('../../../utils/modelRegistry');
const { isBlockedEither } = require('../../friend/helpers/friend.helper');

function notifyUsers(userIds, conversationId, kind = 'messages') {
  try {
    const io = require('../../../sockets').getIO();
    for (const userId of new Set(userIds)) io.to(`user:${userId}`).emit('conversation_changed', { conversation_id: conversationId, kind });
  } catch { /* DB reconciliation on reconnect/focus is authoritative. */ }
}
async function notifyConversation(id, kind = 'messages') {
  try {
    const conversation = await models.Conversation.findByPk(id, { attributes: ['type'] });
    if (!conversation) return;
    const members = await models.ConversationMember.findAll({ where: { conversation_id: id }, attributes: ['user_id'], raw: true });
    if (conversation.type === 'DIRECT' && members.length === 2 && await isBlockedEither(members[0].user_id, members[1].user_id)) return;
    notifyUsers(members.map(row => row.user_id), id, kind);
  } catch { /* Best effort after commit. */ }
}
module.exports = { notifyUsers, notifyConversation };
