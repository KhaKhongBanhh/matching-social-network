const express = require('express');
const router = express.Router();
const conversationController = require('../controllers/conversation.controller');
const callController = require('../controllers/call.controller');
const { authenticate } = require('../../../middlewares/auth.middleware');
const validate = require('../../../middlewares/validate.middleware');
const upload = require('../../../middlewares/messageUpload.middleware');
const {
  createConversationValidator,
  createCallValidator,
  paginationValidator,
  cursorPaginationValidator,
} = require('../validators/conversation.validator');

// ===== PROTECTED ROUTES (tất cả đều cần đăng nhập) =====
router.use(authenticate);

// ----- Static routes (đặt trước /:id) -----
router.post('/', createConversationValidator, validate, conversationController.createConversation);
router.get('/', paginationValidator, validate, conversationController.getConversations);
router.get('/unread-count', conversationController.getUnreadMessageCount);
router.get('/requests', paginationValidator, validate, conversationController.getMessageRequests);

// ----- Conversation -----
router.patch('/:id/group', conversationController.renameGroup);
router.post('/:id/leave', conversationController.leaveGroup);
router.get('/:id', conversationController.getConversation);
router.put('/:id/accept', conversationController.acceptMessageRequest);
router.delete('/:id/reject', conversationController.rejectMessageRequest);

// ----- Messages -----
router.get('/:id/messages', cursorPaginationValidator, validate, conversationController.getMessages);
router.post('/:id/messages/search', conversationController.searchMessages);
router.get('/:id/messages/:messageId/context', conversationController.getMessageContext);
router.get('/:id/messages/recalled', conversationController.getRecalledMessages);
router.get('/:id/messages/state', conversationController.getMessageStates);
router.post('/:id/messages/:messageId/recall', conversationController.recallMessage);
router.patch('/:id/messages/:messageId', conversationController.editMessage);
router.post('/:id/messages', conversationController.sendTextMessage);
router.get('/:id/messages/by-client-id/:clientId', conversationController.lookupTextMessage);
router.post('/:id/messages/media', upload, conversationController.sendMediaMessage);

// ----- Read & Clear -----
router.get('/:id/read-status', conversationController.getReadStatus);
router.post('/:id/read', conversationController.markAsRead);
router.delete('/:id/messages', conversationController.clearChat);

// ----- Media -----
router.get('/:id/attachments/:attachmentId', conversationController.downloadAttachment);
router.get('/:id/media', paginationValidator, validate, conversationController.getMedia);

// ----- Calls -----
router.get('/:id/calls', paginationValidator, validate, callController.getCallHistory);
router.post('/:id/calls', createCallValidator, validate, callController.createCall);

module.exports = router;
