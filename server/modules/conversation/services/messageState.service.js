const { Op } = require('sequelize');
const { models, sequelize } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { USER_BASIC_ATTRIBUTES } = require('../../friend/helpers/friend.helper');
const { formatMessage } = require('../helpers/conversation.helper');

const validId = id => typeof id === 'string' && id.length > 0 && id.length <= 50;
const unavailable = () => ApiError.notFound('Tin nhắn không khả dụng');
const inHistory = member => member.cleared_at ? { createdAt: { [Op.gt]: member.cleared_at } } : {};
const includeMessage = () => [
  { model: models.User, as: 'sender', attributes: USER_BASIC_ATTRIBUTES },
  { model: models.MessageAttachment, as: 'attachments' },
];

// Same readable history boundary as media. Block stops writes, not these reads.
async function readScoped(id, userId, ids, recallOnly = false) {
  if (!validId(id)) throw unavailable();
  if (!Array.isArray(ids) || ids.length > 50 || ids.some(value => !validId(value))) throw ApiError.badRequest('Chọn tối đa 50 tin nhắn');
  const unique = [...new Set(ids)];
  return sequelize.transaction(async transaction => {
    const conversation = await models.Conversation.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    const member = await models.ConversationMember.findOne({ where: { conversation_id: id, user_id: userId }, transaction });
    const user = await models.User.findByPk(userId, { attributes: ['account_id'], transaction });
    if (!conversation || !member || !user || !await models.Account.count({ where: { account_id: user.account_id, is_active: true }, transaction })) throw unavailable();
    if (!unique.length) return [];
    const rows = await models.Message.findAll({ where: { conversation_id: id, message_id: { [Op.in]: unique }, ...inHistory(member) },
      ...(recallOnly ? { attributes: ['message_id', 'is_deleted'] } : { include: includeMessage() }), transaction });
    if (rows.length !== unique.length) throw unavailable();
    return rows;
  });
}

async function states(id, userId, ids, versions) {
  if (versions !== undefined && (!Array.isArray(ids) || !Array.isArray(versions) || versions.length !== ids.length ||
    new Set(ids).size !== ids.length || versions.some(value => !Number.isInteger(value) || value < 0 || value > 2147483647))) {
    throw ApiError.badRequest('Danh sách phiên bản tin không hợp lệ');
  }
  const known = versions && new Map(ids.map((key, index) => [key, versions[index]]));
  return (await readScoped(id, userId, ids)).filter(row => !known || row.is_deleted || row.edit_version > known.get(row.message_id)).map(formatMessage);
}
module.exports = { validId, unavailable, inHistory, includeMessage, readScoped, states };
