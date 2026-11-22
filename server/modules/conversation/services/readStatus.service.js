const { QueryTypes, Op } = require('sequelize');
const { sequelize, models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { withAccess } = require('../helpers/conversationAccess');

async function get(id, userId, ids) {
  if (!Array.isArray(ids) || ids.length > 50 || ids.some(value => typeof value !== 'string' || !value || value.length > 50)) {
    throw ApiError.badRequest('Chọn tối đa 50 tin nhắn');
  }
  const unique = [...new Set(ids)];
  return withAccess(id, userId, async transaction => {
    if (!unique.length) return [];
    const messages = await models.Message.findAll({ where: { conversation_id: id, sender_id: userId, is_deleted: false,
      message_id: { [Op.in]: unique }, [Op.and]: sequelize.literal(`EXISTS (
        SELECT 1 FROM conversation.conversation_members AS reader
        WHERE reader.conversation_id = ${sequelize.escape(id)} AND reader.user_id = ${sequelize.escape(userId)}
          AND (reader.cleared_at IS NULL OR "Message"."created_at" > reader.cleared_at)
      )`) }, attributes: ['message_id'], transaction, raw: true });
    const allowed = messages.map(message => message.message_id);
    if (allowed.length !== unique.length) throw ApiError.notFound('Tin nhắn không khả dụng');
    const rows = await sequelize.query(`SELECT * FROM (
      SELECT r.message_id, r.user_id, r.read_at, u.full_name,
        count(*) OVER (PARTITION BY r.message_id) AS reader_count,
        row_number() OVER (PARTITION BY r.message_id ORDER BY r.read_at ASC NULLS LAST, r.user_id ASC) AS position
      FROM conversation.message_read_receipts r
      JOIN conversation.conversation_members member ON member.user_id = r.user_id AND member.conversation_id = :id
      JOIN account.users u ON u.user_id = r.user_id
      JOIN account.accounts a ON a.account_id = u.account_id AND a.is_active = true
      WHERE r.message_id IN (:ids) AND r.user_id <> :userId
    ) ranked WHERE position <= 50`, { replacements: { id, ids: allowed, userId }, type: QueryTypes.SELECT, transaction });
    return allowed.map(messageId => {
      const readers = rows.filter(row => row.message_id === messageId);
      return { message_id: messageId, count: Number(readers[0]?.reader_count || 0), readers: readers.map(row => ({
        user_id: row.user_id, full_name: row.full_name, read_at: row.read_at,
      })) };
    });
  }, { allowDatingHistory: true });
}
module.exports = { get };
