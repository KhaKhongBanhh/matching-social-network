const express = require('express');
const router = express.Router();
const commentController = require('../controllers/comment.controller');
const { authenticate } = require('../../../middlewares/auth.middleware');
const validate = require('../../../middlewares/validate.middleware');
const { updateCommentValidator, listCommentLikesValidator } = require('../validators/comment.validator');
const { paginationValidator } = require('../validators/post.validator');

// ===== PROTECTED ROUTES =====
router.use(authenticate);
router.get('/:commentId', commentController.getComment);

router.put('/:commentId', updateCommentValidator, validate, commentController.updateComment);
router.delete('/:commentId', commentController.deleteComment);
router.post('/:commentId/likes', commentController.toggleLike);
router.get('/:commentId/likes', listCommentLikesValidator, validate, commentController.getLikes);
router.get('/:commentId/replies', paginationValidator, validate, commentController.getReplies);

module.exports = router;
