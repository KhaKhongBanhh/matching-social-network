const express = require('express');
const router = express.Router();
const storyController = require('../controllers/story.controller');
const { authenticate } = require('../../../middlewares/auth.middleware');
const validate = require('../../../middlewares/validate.middleware');
const upload = require('../../../middlewares/upload.middleware');
const { createStoryValidator } = require('../validators/story.validator');
const { paginationValidator } = require('../validators/post.validator');

// ===== PROTECTED ROUTES =====
router.use(authenticate);

router.post('/', upload.single('media'), createStoryValidator, validate, storyController.createStory);
router.get('/feed', storyController.getStoryFeed);
router.get('/users/:userId', storyController.getUserStories);
router.post('/:storyId/view', storyController.markViewed);
router.get('/:storyId/viewers', paginationValidator, validate, storyController.getViewers);
router.delete('/:storyId', storyController.deleteStory);

module.exports = router;
