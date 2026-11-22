const express = require('express');
const router = express.Router();
const postController = require('../controllers/post.controller');
const { authenticate } = require('../../../middlewares/auth.middleware');
const validate = require('../../../middlewares/validate.middleware');
const upload = require('../../../middlewares/upload.middleware');
const {
  createPostValidator,
  updatePostValidator,
  reactionValidator,
  listReactionsValidator,
  sharePostValidator,
  feedValidator,
  paginationValidator,
} = require('../validators/post.validator');
const { createCommentValidator } = require('../validators/comment.validator');
const { MAX_POST_MEDIA } = require('../helpers/content.helper');

// ===== PROTECTED ROUTES (tất cả đều cần đăng nhập) =====
router.use(authenticate);

// ----- Static routes (đặt trước /:postId) -----
router.post('/', upload.array('media', MAX_POST_MEDIA), createPostValidator, validate, postController.createPost);
router.get('/feed', feedValidator, validate, postController.getFeed);
router.get('/saved', paginationValidator, validate, postController.getSavedPosts);
router.get('/users/:userId', paginationValidator, validate, postController.getUserPosts);

// ----- Bài viết -----
router.get('/:postId', postController.getPost);
router.put('/:postId', upload.array('media', MAX_POST_MEDIA), updatePostValidator, validate, postController.updatePost);
router.delete('/:postId', postController.deletePost);

// ----- Reactions -----
router.post('/:postId/reactions', reactionValidator, validate, postController.toggleReaction);
router.delete('/:postId/reactions', postController.removeReaction);
router.get('/:postId/reactions', listReactionsValidator, validate, postController.getReactions);

// ----- Comments -----
router.post('/:postId/comments', createCommentValidator, validate, postController.createComment);
router.get('/:postId/comments', paginationValidator, validate, postController.getComments);

// ----- Lưu & chia sẻ -----
router.post('/:postId/save', postController.toggleSave);
router.put('/:postId/save', postController.setSaved);
router.delete('/:postId/save', postController.setSaved);
router.post('/:postId/share', sharePostValidator, validate, postController.sharePost);

module.exports = router;
