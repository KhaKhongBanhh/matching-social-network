const { sequelize, models } = require('../../../utils/modelRegistry');
const { Conversation, ConversationMember } = models;

// Call only inside a transaction holding the ordered User locks for this pair.
async function getOrCreateDirectLocked(userId, participantId, transaction, { datingMatchId = null } = {}) {
  if (!transaction) throw new Error('DIRECT creation requires a transaction');
  const [existing] = await sequelize.query(`
    SELECT c.conversation_id FROM conversation.conversations c
    WHERE c.type = 'DIRECT'
      AND (SELECT COUNT(*) FROM conversation.conversation_members m
       WHERE m.conversation_id = c.conversation_id) = 2
      AND EXISTS (SELECT 1 FROM conversation.conversation_members m
          WHERE m.conversation_id = c.conversation_id AND m.user_id = :viewer)
      AND EXISTS (SELECT 1 FROM conversation.conversation_members m
          WHERE m.conversation_id = c.conversation_id AND m.user_id = :target)
    ORDER BY c.created_at ASC, c.conversation_id ASC LIMIT 1 FOR UPDATE OF c
  `, { replacements: { viewer: userId, target: participantId }, transaction });
  let conversationId = existing[0]?.conversation_id;
  const created = !conversationId;
  if (created) {
    const conversation = await Conversation.create({
      type: 'DIRECT', created_by: userId, dating_match_id: datingMatchId,
    }, { transaction });
    conversationId = conversation.conversation_id;
    await ConversationMember.bulkCreate([
      { conversation_id: conversationId, user_id: userId, role: 'MEMBER' },
      { conversation_id: conversationId, user_id: participantId, role: 'MEMBER' },
    ], { transaction });
  }
  return { conversationId, created };
}

module.exports = { getOrCreateDirectLocked };
