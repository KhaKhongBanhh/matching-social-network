const ConversationService = require('../services/conversation.service');
const MessageService = require('../services/message.service');
const { getUnreadCount } = require('../helpers/conversation.helper');
const MessageSearchService = require('../services/messageSearch.service');
const TextMessageService = require('../services/textMessage.service');
const ApiResponse = require('../../../utils/ApiResponse');
const asyncHandler = require('../../../utils/asyncHandler');
const { parsePagination, parseCursorPagination } = require('../../../utils/pagination');

/**
 * Tạo conversation
 * POST /api/v1/conversations
 */
const createConversation = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const data = await ConversationService.createConversation(req.user.userId, req.body);
  return ApiResponse.success(res, 201, 'Đã tạo cuộc hội thoại.', data);
});

/**
 * Danh sách conversations
 * GET /api/v1/conversations?page=1&limit=20
 */
const getConversations = asyncHandler(async (req, res) => {
  const { items, meta } = await ConversationService.getConversations(
    req.user.userId,
    parsePagination(req.query),
  );
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

const getUnreadMessageCount = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  const unread_count = await getUnreadCount(req.user.userId);
  return ApiResponse.success(res, 200, 'Success', { unread_count });
});

/**
 * Danh sách message requests
 * GET /api/v1/conversations/requests?page=1&limit=20
 */
const getMessageRequests = asyncHandler(async (req, res) => {
  const { items, meta } = await ConversationService.getMessageRequests(
    req.user.userId,
    parsePagination(req.query),
  );
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

/**
 * Chi tiết conversation
 * GET /api/v1/conversations/:id
 */
const getConversation = asyncHandler(async (req, res) => {
  const data = await ConversationService.getConversationDetail(req.params.id, req.user.userId);
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * Chấp nhận message request
 * PUT /api/v1/conversations/:id/accept
 */
const acceptMessageRequest = asyncHandler(async (req, res) => {
  const data = await ConversationService.acceptMessageRequest(req.params.id, req.user.userId);
  return ApiResponse.success(res, 200, 'Đã chấp nhận tin nhắn.', data);
});

/**
 * Từ chối message request
 * DELETE /api/v1/conversations/:id/reject
 */
const rejectMessageRequest = asyncHandler(async (req, res) => {
  const data = await ConversationService.rejectMessageRequest(req.params.id, req.user.userId);
  return ApiResponse.success(res, 200, 'Đã từ chối tin nhắn.', data);
});

/**
 * Lịch sử tin nhắn
 * GET /api/v1/conversations/:id/messages?cursor=<id>&limit=30
 */
const getMessages = asyncHandler(async (req, res) => {
  const { cursor, limit } = parseCursorPagination(req.query, 30);
  const sync = req.query.sync === '1' || req.query.after !== undefined;
  const { items, meta } = await MessageService[sync ? 'syncMessages' : 'getMessages'](
    req.params.id,
    req.user.userId,
    { cursor, after: req.query.after, limit },
  );
  res.setHeader('Cache-Control', 'no-store');
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

const searchMessages = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  // Keep private keywords out of URLs and access logs.
  const { items, next } = await MessageSearchService.search(req.params.id, req.user.userId, req.body);
  return ApiResponse.success(res, 200, 'Success', items, { next_cursor: next });
});

const getMessageContext = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const data = await MessageSearchService.context(req.params.id, req.user.userId, req.params.messageId);
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * Gửi tin nhắn văn bản qua REST
 * POST /api/v1/conversations/:id/messages
 */
const sendTextMessage = asyncHandler(async (req, res) => {
  const result = await TextMessageService.send(req.params.id, req.user.userId, req.body);
  res.setHeader('Cache-Control', 'no-store');
  return ApiResponse.success(res, result.created ? 201 : 200, 'Đã gửi tin nhắn.', result.data);
});

const lookupTextMessage = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const data = await TextMessageService.lookup(req.params.id, req.user.userId, req.params.clientId);
  return res.status(200).json({ success: true, message: 'Success', data });
});

/** Gửi tệp đính kèm qua REST; giữ contract hiện có. */
const sendMediaMessage = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const data = await MessageService.sendMediaMessage(
    req.params.id,
    req.user.userId,
    req.body,
    req.files || [],
  );
  return ApiResponse.success(res, 201, 'Đã gửi tin nhắn.', data);
});

/**
 * Đánh dấu đã đọc
 * POST /api/v1/conversations/:id/read
 */
const markAsRead = asyncHandler(async (req, res) => {
  const data = await ConversationService.markAsRead(req.params.id, req.user.userId, req.body?.message_ids);
  return ApiResponse.success(res, 200, 'Success', data);
});

/**
 * Xóa đoạn chat (cho mình)
 * DELETE /api/v1/conversations/:id/messages
 */
const clearChat = asyncHandler(async (req, res) => {
  const data = await ConversationService.clearChat(req.params.id, req.user.userId);
  return ApiResponse.success(res, 200, 'Đã xóa đoạn chat.', data);
});

/**
 * Media trong conversation
 * GET /api/v1/conversations/:id/media?page=1&limit=20
 */
const getMedia = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const { items, meta } = await MessageService.getMedia(
    req.params.id,
    req.user.userId,
    parsePagination(req.query),
  );
  return ApiResponse.success(res, 200, 'Success', items, meta);
});

const downloadAttachment = asyncHandler(async (req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  const file = await require('../services/mediaMessage.service').download(req.params.id, req.user.userId, req.params.attachmentId);
  res.attachment(file.name || 'tep-dinh-kem');
  res.type(file.mime || 'application/octet-stream');
  return res.sendFile(file.path, { cacheControl: false, lastModified: false, acceptRanges: false }, error => {
    if (error && !res.headersSent) next(require('../../../utils/ApiError').notFound('Tệp không khả dụng'));
  });
});

const getReadStatus = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  let ids;
  try { ids = JSON.parse(req.query.message_ids); }
  catch { throw require('../../../utils/ApiError').badRequest('Danh sách tin không hợp lệ'); }
  const data = await require('../services/readStatus.service').get(req.params.id, req.user.userId, ids);
  return ApiResponse.success(res, 200, 'Success', data);
});

const renameGroup = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const data = await require('../services/groupManagement.service').mutate(req.params.id, req.user.userId, 'rename', req.body || {});
  return ApiResponse.success(res, 200, 'Đã đổi tên nhóm.', data);
});
const leaveGroup = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const data = await require('../services/groupManagement.service').mutate(req.params.id, req.user.userId, 'leave', req.body || {});
  return ApiResponse.success(res, 200, 'Đã rời nhóm.', data);
});

const recallMessage = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const data = await require('../services/messageRecall.service').recall(req.params.id, req.user.userId, req.params.messageId);
  return ApiResponse.success(res, 200, 'Đã thu hồi tin nhắn.', data);
});
const getRecalledMessages = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  let ids;
  try { ids = JSON.parse(req.query.message_ids); }
  catch { throw require('../../../utils/ApiError').badRequest('Danh sách tin không hợp lệ'); }
  const data = await require('../services/messageRecall.service').recalled(req.params.id, req.user.userId, ids);
  return ApiResponse.success(res, 200, 'Success', data);
});
const editMessage = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const data = await require('../services/messageEdit.service').edit(req.params.id, req.user.userId, req.params.messageId, req.body);
  return ApiResponse.success(res, 200, 'Đã chỉnh sửa tin nhắn.', data);
});
const getMessageStates = asyncHandler(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  let ids, versions;
  try {
    ids = JSON.parse(req.query.message_ids);
    if (req.query.versions !== undefined) versions = JSON.parse(req.query.versions);
  } catch { throw require('../../../utils/ApiError').badRequest('Danh sách tin không hợp lệ'); }
  const data = await require('../services/messageState.service').states(req.params.id, req.user.userId, ids, versions);
  return ApiResponse.success(res, 200, 'Success', data);
});

module.exports = {
  recallMessage, getRecalledMessages,
  editMessage, getMessageStates,
  renameGroup, leaveGroup,
  getReadStatus,
  downloadAttachment,
  createConversation,
  getConversations,
  getUnreadMessageCount,
  getMessageRequests,
  getConversation,
  acceptMessageRequest,
  rejectMessageRequest,
  getMessages,
  searchMessages,
  getMessageContext,
  sendMediaMessage,
  sendTextMessage,
  lookupTextMessage,
  markAsRead,
  clearChat,
  getMedia,
};
