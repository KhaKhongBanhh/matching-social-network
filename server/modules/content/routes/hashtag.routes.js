const express = require('express');
const router = express.Router();
const hashtagController = require('../controllers/hashtag.controller');
const { authenticate } = require('../../../middlewares/auth.middleware');
const validate = require('../../../middlewares/validate.middleware');
const { trendingValidator } = require('../validators/story.validator');
const { paginationValidator } = require('../validators/post.validator');

// ===== PROTECTED ROUTES =====
router.use(authenticate);

router.get('/trending', trendingValidator, validate, hashtagController.getTrending);
router.get('/:hashtagName/posts', paginationValidator, validate, hashtagController.getPostsByHashtag);

module.exports = router;
