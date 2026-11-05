const { models, sequelize } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { notifyUsers } = require('../helpers/conversationEvents');
const { Conversation, ConversationMember, User, Account, Message } = models;

async function mutate(id, userId, action, body) {
  const result = await sequelize.transaction(async transaction => {
    const conversation = await Conversation.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    const members = await ConversationMember.findAll({ where: { conversation_id: id }, transaction });
    const actor = members.find(member => member.user_id === userId);
    const user = await User.findByPk(userId, { attributes: ['account_id'], transaction });
    if (!conversation || !actor || !user || !await Account.count({ where: { account_id: user.account_id, is_active: true }, transaction })) throw ApiError.notFound('Nhóm không khả dụng');
    if (conversation.type !== 'GROUP') throw ApiError.badRequest('Chỉ áp dụng cho nhóm chat');
    const recipients = [...new Set(members.map(member => member.user_id))];
    if (action === 'rename') {
      if (actor.role !== 'ADMIN') throw ApiError.forbidden('Chỉ quản trị viên được đổi tên nhóm');
      if (typeof body.name !== 'string' || !body.name.trim() || [...body.name.trim().normalize('NFC')].length > 255) throw ApiError.badRequest('Tên nhóm cần từ 1 đến 255 ký tự');
      const name = body.name.trim().normalize('NFC');
      if (conversation.name === name) return { changed: false, data: await require('./conversation.service').getConversationDetail(id, userId, { transaction }) };
      if (body.expected_name !== undefined && body.expected_name !== conversation.name) throw ApiError.conflict('Tên nhóm đã thay đổi. Hãy tải lại trước khi sửa');
      await conversation.update({ name }, { transaction });
      await Message.create({ conversation_id: id, sender_id: userId, type: 'SYSTEM', content: 'Quản trị viên đã đổi tên nhóm' }, { transaction });
      return { changed: true, recipients, data: await require('./conversation.service').getConversationDetail(id, userId, { transaction }) };
    }
    const remaining = members.filter(member => member.user_id !== userId);
    const successor = body.successor_id;
    if (successor !== undefined && (typeof successor !== 'string' || !successor || successor.length > 50)) throw ApiError.badRequest('Người nhận quyền không hợp lệ');
    if (successor && actor.role !== 'ADMIN') throw ApiError.forbidden('Chỉ quản trị viên được chuyển quyền');
    const admins = remaining.filter(member => member.role === 'ADMIN');
    if (actor.role === 'ADMIN' && remaining.length && !admins.length && !successor) throw ApiError.conflict('Chọn quản trị viên tiếp theo trước khi rời nhóm');
    if (successor) {
      const target = remaining.find(member => member.user_id === successor);
      const targetUser = target && await User.findByPk(successor, { attributes: ['account_id'], transaction });
      if (!targetUser || !await Account.count({ where: { account_id: targetUser.account_id, is_active: true }, transaction })) throw ApiError.badRequest('Người nhận quyền phải là thành viên đang hoạt động');
      await ConversationMember.update({ role: 'ADMIN' }, { where: { conversation_id: id, user_id: successor }, transaction });
    }
    await Message.create({ conversation_id: id, sender_id: userId, type: 'SYSTEM', content: successor ? 'Một thành viên đã chuyển quyền quản trị và rời nhóm' : 'Một thành viên đã rời nhóm' }, { transaction });
    await ConversationMember.destroy({ where: { conversation_id: id, user_id: userId }, transaction });
    conversation.changed('updatedAt', true);
    await conversation.save({ fields: ['updatedAt'], transaction });
    return { changed: true, recipients, left: true, data: { conversation_id: id, left: true } };
  });
  if (result.changed) {
    if (result.left) {
      try { require('../../../sockets').getIO().in(`user:${userId}`).socketsLeave(`conversation:${id}`); }
      catch { /* REST membership checks remain authoritative when sockets are offline. */ }
      notifyUsers([userId], id, 'left');
    }
    notifyUsers(result.recipients.filter(recipient => !result.left || recipient !== userId), id, 'group');
  }
  return result.data;
}
module.exports = { mutate };
