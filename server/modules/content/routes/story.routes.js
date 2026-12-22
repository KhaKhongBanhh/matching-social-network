const express = require('express');
const router = express.Router();
const storyController = require('../controllers/story.controller');
const { authenticate } = require('../../../middlewares/auth.middleware');
const ApiError = require('../../../utils/ApiError');
const validate = require('../../../middlewares/validate.middleware');
const upload = require('../../../middlewares/upload.middleware');
const { createStoryValidator } = require('../validators/story.validator');
const { paginationValidator } = require('../validators/post.validator');

// ===== PROTECTED ROUTES =====
router.use((req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
router.use(authenticate, (req, res, next) => {
  if (!req.user.userId) return next(ApiError.forbidden('Tài khoản chưa có hồ sơ người dùng'));
  next();
});

router.post('/', upload.single('media'), createStoryValidator, validate, storyController.createStory);
router.get('/feed', storyController.getStoryFeed);
router.get('/users/:userId', storyController.getUserStories);
router.get('/:storyId/media', storyController.getStoryMedia);
router.get('/:storyId/preview', storyController.getStoryPreview);
router.post('/:storyId/view', storyController.markViewed);
router.post('/:storyId/replies', storyController.replyToStory);
router.get('/:storyId/viewers', paginationValidator, validate, storyController.getViewers);
router.delete('/:storyId', storyController.deleteStory);

module.exports = router;
