const express = require('express');
const router = express.Router();
const { authenticate } = require('../../../middlewares/auth.middleware');
const aiGraphRagController = require('../controllers/aiGraphRag.controller');

router.get('/status', aiGraphRagController.getHubStatus);

router.use(authenticate);
router.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'private, no-store');
  next();
});

router.get('/rag/insight/:targetUserId', aiGraphRagController.getPairInsight);
router.get('/rag/icebreakers/:targetUserId', aiGraphRagController.getIcebreakers);
router.get('/rag/recommendations', aiGraphRagController.getRecommendations);

module.exports = router;
