const ApiError = require('../../../utils/ApiError');
const { createHash } = require('node:crypto');

const validSendKey = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const textSendHash = content => createHash('sha256').update(content ?? '').digest('hex');
function validateTextContent(value) {
  if (typeof value !== 'string') throw ApiError.badRequest('Nội dung phải là văn bản');
  const content = value.trim();
  if (!content || [...content].length > 5000) throw ApiError.badRequest('Nội dung cần từ 1 đến 5.000 ký tự');
  return content;
}
function validateText(body, requireKey = true) {
  const content = validateTextContent(body?.content);
  if (body.type !== undefined && body.type !== 'TEXT') throw ApiError.badRequest('Chỉ hỗ trợ tin nhắn văn bản');
  if ((requireKey || body.client_message_id !== undefined) && !validSendKey(body.client_message_id)) {
    throw ApiError.badRequest('Mã gửi tin không hợp lệ');
  }
  return { content, client_message_id: body.client_message_id?.toLowerCase() || null };
}
module.exports = { validSendKey, validateText, validateTextContent, textSendHash };
