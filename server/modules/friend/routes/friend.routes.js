const express = require('express');
const router = express.Router();
const friendController = require('../controllers/friend.controller');
const { authenticate } = require('../../../middlewares/auth.middleware');
const validate = require('../../../middlewares/validate.middleware');
const { param } = require('express-validator');
const {
  sendFriendRequestValidator,
  blockUserValidator,
  listFriendsValidator,
  paginationValidator,
  blockedUsersValidator,
  unblockUserValidator,
} = require('../validators/friend.validator');

// ===== PROTECTED ROUTES (tất cả đều cần đăng nhập) =====
router.use(authenticate);

router.get('/suggestions', paginationValidator, validate, friendController.getSuggestions);
router.put('/suggestions/:userId/dismiss',
  param('userId').isString().isLength({ min: 1, max: 50 }), validate, friendController.dismissSuggestion);

// ----- Danh sách bạn bè -----
router.get('/', listFriendsValidator, validate, friendController.getMyFriends);
router.get('/users/:userId', listFriendsValidator, validate, friendController.getUserFriends);
router.get('/status/:userId', friendController.getFriendshipStatus);

// ----- Lời mời kết bạn -----
router.post('/requests', sendFriendRequestValidator, validate, friendController.sendRequest);
router.get('/requests/received', paginationValidator, validate, friendController.getReceivedRequests);
router.get('/requests/sent', paginationValidator, validate, friendController.getSentRequests);
router.put('/requests/:requestId/accept', friendController.acceptRequest);
router.put('/requests/:requestId/reject', friendController.rejectRequest);
router.put('/requests/:requestId/cancel', friendController.cancelRequest);

// ----- Chặn người dùng (đặt trước /:friendshipId) -----
router.get('/blocked', blockedUsersValidator, validate, friendController.getBlockedUsers);
router.post('/block', blockUserValidator, validate, friendController.blockUser);
router.delete('/block/:blockedId', unblockUserValidator, validate, friendController.unblockUser);

// ----- Hủy kết bạn -----
router.delete('/:friendshipId', friendController.unfriend);

module.exports = router;
