const { createHash } = require('node:crypto');
const { Op } = require('sequelize');
const { models, sequelize } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { validSendKey } = require('../helpers/textMessage.helper');
const { isBlockedEither } = require('../../friend/helpers/friend.helper');
const { notifyConversation } = require('../helpers/conversationEvents');
const { User, Account, Conversation, ConversationMember } = models;

function validate(userId, body) {
  if (!Array.isArray(body.participant_ids) || body.participant_ids.length > 49 ||
    body.participant_ids.some(id => typeof id !== 'string' || !id.trim() || id.length > 50)) {
    throw ApiError.badRequest('Chọn từ 2 đến 49 thành viên khác');
  }
  const ids = [...new Set(body.participant_ids)].filter(id => id !== userId).sort();
  if (ids.length < 2) throw ApiError.badRequest('Nhóm cần ít nhất 2 thành viên khác');
  if (body.name !== undefined && typeof body.name !== 'string') throw ApiError.badRequest('Tên nhóm phải là văn bản');
  const name = body.name?.trim().normalize('NFC') || null;
  if (name && [...name].length > 255) throw ApiError.badRequest('Tên nhóm tối đa 255 ký tự');
  if (body.client_creation_id !== undefined && !validSendKey(body.client_creation_id)) throw ApiError.badRequest('Mã tạo nhóm không hợp lệ');
  return { ids, name, key: body.client_creation_id?.toLowerCase() || null };
}
async function create(userId, body) {
  const { ids, name, key } = validate(userId, body);
  const hash = createHash('sha256').update(JSON.stringify([ids, name])).digest('hex');
  const result = await sequelize.transaction(async transaction => {
    // Same global User lock order as DIRECT and relationship/block writers.
    const accounts = [];
    for (const id of [...ids, userId].sort()) {
      const user = await User.findByPk(id, { attributes: ['account_id'], transaction, lock: transaction.LOCK.UPDATE });
      if (!user) throw ApiError.notFound('Thành viên không khả dụng');
      accounts.push(user.account_id);
    }
    if (await Account.count({ where: { account_id: { [Op.in]: accounts }, is_active: true }, transaction }) !== accounts.length) {
      throw ApiError.notFound('Thành viên không khả dụng');
    }
    // Reuse verifies the original payload, without creating or modifying membership.
    const existing = key && await Conversation.findOne({ where: { created_by: userId, client_creation_id: key }, transaction });
    if (existing) {
      if (existing.creation_fingerprint !== hash || existing.type !== 'GROUP') throw ApiError.conflict('Mã tạo nhóm đã được dùng cho nội dung khác');
      const data = await require('./conversation.service').getConversationDetail(existing.conversation_id, userId, { transaction });
      return { data, created: false };
    }
    for (const id of ids) {
      if (await isBlockedEither(userId, id, { transaction })) throw ApiError.forbidden('Không thể thêm thành viên này vào nhóm');
    }
    const conversation = await Conversation.create({ type: 'GROUP', name, created_by: userId,
      client_creation_id: key, creation_fingerprint: hash }, { transaction });
    await ConversationMember.bulkCreate([userId, ...ids].map(id => ({ conversation_id: conversation.conversation_id,
      user_id: id, role: id === userId ? 'ADMIN' : 'MEMBER' })), { transaction });
    const data = await require('./conversation.service').getConversationDetail(conversation.conversation_id, userId, { transaction });
    return { data, created: true };
  });
  if (result.created) await notifyConversation(result.data.conversation_id);
  return result.data;
}
module.exports = { create, validate };
