const express = require('express');
const router = express.Router();
const datingProfileController = require('../controllers/datingProfile.controller');
const swipeController = require('../controllers/swipe.controller');
const matchController = require('../controllers/match.controller');
const { authenticate } = require('../../../middlewares/auth.middleware');
const validate = require('../../../middlewares/validate.middleware');
const upload = require('../../../middlewares/upload.middleware');
const {
  upsertProfileValidator,
  preferencesValidator,
  swipeValidator,
  undoSkipValidator,
  suggestionsValidator,
  paginationValidator,
} = require('../validators/dating.validator');

router.use(authenticate);
router.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  next();
});

// ----- Dating profile -----
router.get('/profile', datingProfileController.getMyProfile);
router.get('/regions', datingProfileController.getRegions);
router.get('/catalog', datingProfileController.getCatalog);
router.put(
  '/profile',
  upload.array('media', 6),
  upsertProfileValidator,
  validate,
  datingProfileController.upsertProfile,
);
router.get('/profiles/:userId', datingProfileController.getUserProfile);
router.get('/media/:mediaId', datingProfileController.getMedia);
router.delete('/profile/media/:mediaId', datingProfileController.deleteMedia);
router.put('/profile/media/:mediaId/primary', datingProfileController.setPrimaryMedia);

// ----- Preferences -----
router.get('/preferences', datingProfileController.getPreferences);
router.put('/preferences', preferencesValidator, validate, datingProfileController.updatePreferences);

// ----- Suggestions / Swipe -----
router.get('/suggestions', suggestionsValidator, validate, matchController.getSuggestions);
router.get('/likes', paginationValidator, validate, matchController.getIncomingLikes);
router.post('/events', matchController.recordObservation);
router.post('/swipe', swipeValidator, validate, swipeController.swipe);
router.get('/swipe/:userId', swipeController.status);
router.post('/swipe/:userId/undo', undoSkipValidator, validate, swipeController.undoSkip);

// ----- Matches -----
router.get('/matches', paginationValidator, validate, matchController.getMatches);
router.post('/matches/:matchId/conversation', matchController.openConversation);
router.delete('/matches/:matchId', matchController.unmatch);

module.exports = router;

