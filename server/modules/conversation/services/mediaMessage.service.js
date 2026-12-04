const { Op } = require('sequelize');
const { models, sequelize } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { withAccess } = require('../helpers/conversationAccess');
const { validSendKey } = require('../helpers/textMessage.helper');
const { notifyConversation } = require('../helpers/conversationEvents');
const { recordHumanMessage } = require('../../ai_data/services/matchingOutcome.service');
const { formatMessage, populateMessage } = require('../helpers/conversation.helper');
const storage = require('../helpers/privateAttachments');
const { Message, MessageAttachment, ConversationMember, Conversation, User, Account } = models;

async function send(id, userId, body, files) {
  if (body.content !== undefined && typeof body.content !== 'string') throw ApiError.badRequest('Nội dung phải là văn bản');
  const content = body.content?.trim() || null;
  if (content && [...content].length > 5000) throw ApiError.badRequest('Nội dung tối đa 5.000 ký tự');
  const key = body.client_message_id;
  if (key !== undefined && !validSendKey(key)) throw ApiError.badRequest('Mã gửi tin không hợp lệ');
  // Reject unauthorized uploads before decoding images or writing files.
  await withAccess(id, userId, async () => {});
  const prepared = await storage.prepareFiles(files);
  const hash = storage.fingerprint(content, prepared);
  const saved = [];
  let result;
  try {
    result = await withAccess(id, userId, async (transaction, conversation) => {
      const existing = key && await Message.findOne({ where: { conversation_id: id, sender_id: userId, client_message_id: key.toLowerCase() }, transaction });
      if (existing) {
        if (existing.media_fingerprint !== hash) throw ApiError.conflict('Mã gửi tin đã được dùng cho nội dung khác');
        return { messageId: existing.message_id, created: false };
      }
      const type = prepared.every(file => file.mime.startsWith('image/')) ? 'IMAGE'
        : prepared.every(file => file.mime.startsWith('video/')) ? 'VIDEO' : 'FILE';
      const message = await Message.create({ conversation_id: id, sender_id: userId, content, type,
        client_message_id: key?.toLowerCase() || null, media_fingerprint: hash }, { transaction });
      for (const file of prepared) {
        const url = await storage.save(file);
        saved.push(url);
        await MessageAttachment.create({ message_id: message.message_id, url, file_name: file.name,
          file_size: file.buffer.length, mime_type: file.mime }, { transaction });
      }
      await recordHumanMessage(conversation, {
        messageId: message.message_id, senderId: userId, type, sentAt: message.createdAt,
      }, transaction);
      conversation.changed('updatedAt', true);
      await conversation.save({ fields: ['updatedAt'], transaction });
      return { messageId: message.message_id, created: true };
    });
  } catch (error) {
    for (const url of saved) {
      try {
        // A connection failure during COMMIT can leave its outcome unknown.
        // Delete only after a fresh read confirms no committed attachment owns it.
        if (!await MessageAttachment.count({ where: { url } })) await storage.remove(url);
      } catch (cleanupError) { console.error('Attachment cleanup deferred', cleanupError.code); }
    }
    throw error;
  }
  if (result.created) await notifyConversation(id);
  const full = await populateMessage(result.messageId);
  const data = { ...formatMessage(full), conversation_id: id, client_message_id: full.client_message_id };
  if (result.created) {
    try { require('../../../sockets').getIO().to(`conversation:${id}`).emit('new_message', data); }
    catch { /* Reconnect reconciliation remains authoritative. */ }
  }
  return data;
}

// Reading an attachment follows history policy: block prevents new sends, while
// existing history remains readable. Removal, clear and recall revoke access.
async function withReadable(id, userId, work) {
  return sequelize.transaction(async transaction => {
    const conversation = await Conversation.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    const member = await ConversationMember.findOne({ where: { conversation_id: id, user_id: userId }, transaction });
    const user = await User.findByPk(userId, { attributes: ['account_id'], transaction });
    if (!conversation || !member || !user || !await Account.count({ where: { account_id: user.account_id, is_active: true }, transaction })) {
      throw ApiError.notFound('Tệp không khả dụng');
    }
    const where = { conversation_id: id, is_deleted: false };
    where[Op.and] = sequelize.literal(`EXISTS (
      SELECT 1 FROM conversation.conversation_members AS reader
      WHERE reader.conversation_id = ${sequelize.escape(id)} AND reader.user_id = ${sequelize.escape(userId)}
        AND (reader.cleared_at IS NULL OR "message"."created_at" > reader.cleared_at)
    )`);
    return work(transaction, where);
  });
}
async function download(id, userId, attachmentId) {
  return withReadable(id, userId, async (transaction, where) => {
    const attachment = await MessageAttachment.findOne({ where: { attachment_id: attachmentId },
      include: [{ model: Message, as: 'message', where, attributes: [] }], transaction });
    if (!attachment) throw ApiError.notFound('Tệp không khả dụng');
    return { path: storage.resolveStored(attachment.url), name: storage.safeName(attachment.file_name),
      mime: attachment.mime_type };
  });
}
async function list(id, userId, { limit, offset, page }) {
  return withReadable(id, userId, async (transaction, where) => {
    const { count, rows } = await MessageAttachment.findAndCountAll({ include: [{ model: Message, as: 'message', where, attributes: [] }],
      transaction, limit, offset, order: [['createdAt', 'DESC'], ['attachment_id', 'DESC']] });
    return { items: rows.map(file => ({ attachment_id: file.attachment_id, url: storage.attachmentUrl(id, file.attachment_id),
      file_name: file.file_name, file_size: file.file_size, mime_type: file.mime_type, created_at: file.createdAt })),
      meta: { current_page: page, per_page: limit, total_items: count, total_pages: Math.ceil(count / limit), has_next: offset + rows.length < count, has_prev: page > 1 } };
  });
}
module.exports = { send, download, list };
