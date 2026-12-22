const { Op, col, fn, where: compare } = require('sequelize');
const { models, sequelize } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { formatMessage } = require('../helpers/conversation.helper');
const { validId, unavailable, includeMessage, withReadableHistory } = require('./messageState.service');

const PAGE_SIZE = 20;
const CONTEXT_SIZE = 10;
const searchable = { is_deleted: false, moderation_status: { [Op.ne]: 'BLOCKED' }, type: { [Op.ne]: 'SYSTEM' } };
const orderByTime = direction => [['createdAt', direction], ['message_id', direction]];

function relativeTo(id, operator) {
  // Keep the comparison in PostgreSQL so timestamp precision and tie breaks match history.
  return sequelize.literal(
    `("Message"."created_at", "Message"."message_id") ${operator} (SELECT created_at, message_id FROM "conversation"."messages" WHERE message_id = ${sequelize.escape(id)})`,
  );
}

function snippet(content, position, length) {
  const characters = Array.from(content);
  const start = position - 1;
  const end = start + length;
  return {
    before: (start > 48 ? '…' : '') + characters.slice(Math.max(0, start - 48), start).join(''),
    match: characters.slice(start, end).join(''),
    after: characters.slice(end, end + 72).join('') + (characters.length > end + 72 ? '…' : ''),
  };
}

async function search(id, userId, body) {
  const query = typeof body?.q === 'string' ? body.q.trim().normalize('NFC') : '';
  const queryLength = Array.from(query).length;
  const cursor = body?.cursor;
  if (!queryLength || queryLength > 200 || query.includes('\0') || !query.isWellFormed()) {
    throw ApiError.badRequest('Nhập từ khóa từ 1 đến 200 ký tự hợp lệ');
  }
  if (cursor != null && !validId(cursor)) throw ApiError.badRequest('Mốc tìm kiếm không hợp lệ');

  return withReadableHistory(id, userId, async (where, transaction) => {
    const conditions = [];
    if (cursor != null) {
      if (!await models.Message.findOne({ where: { ...where, message_id: cursor }, attributes: ['message_id'], transaction })) {
        throw ApiError.badRequest('Mốc tìm kiếm không còn hợp lệ');
      }
      conditions.push(relativeTo(cursor, '<'));
    }
    const normalized = fn('normalize', col('Message.content'));
    const position = fn('strpos', fn('lower', normalized), fn('lower', query));
    conditions.push(compare(position, { [Op.gt]: 0 }));

    const rows = await models.Message.findAll({
      attributes: ['message_id', 'sender_id', 'createdAt', [normalized, 'normalized_content'], [position, 'match_position']],
      where: { ...where, ...searchable, [Op.and]: conditions },
      include: [{ model: models.User, as: 'sender', attributes: ['full_name'] }],
      order: orderByTime('DESC'), limit: PAGE_SIZE + 1, transaction,
    });
    const items = rows.slice(0, PAGE_SIZE).map(row => ({
      message_id: row.message_id,
      sender_id: row.sender_id,
      sender_name: row.sender?.full_name ?? null,
      created_at: row.createdAt,
      snippet: snippet(row.get('normalized_content'), row.get('match_position'), queryLength),
    }));
    return { items, next: rows.length > PAGE_SIZE ? items.at(-1).message_id : null };
  });
}

async function context(id, userId, messageId) {
  if (!validId(messageId)) throw unavailable();
  return withReadableHistory(id, userId, async (where, transaction) => {
    const target = await models.Message.findOne({
      where: { ...where, ...searchable, message_id: messageId }, include: includeMessage(), transaction,
    });
    if (!target) throw unavailable();

    const neighbor = (operator, direction) => models.Message.findAll({
      where: { ...where, [Op.and]: relativeTo(messageId, operator) },
      include: includeMessage(), order: orderByTime(direction), limit: CONTEXT_SIZE, transaction,
    });
    const older = await neighbor('<', 'DESC');
    const newer = await neighbor('>', 'ASC');
    return { target_id: messageId, items: [...older.reverse(), target, ...newer].map(formatMessage) };
  });
}

module.exports = { search, context };
