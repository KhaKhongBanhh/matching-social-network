const express = require('express');
const { body } = require('express-validator');
const router = express.Router();
const aiConsentController = require('../controllers/aiConsent.controller');
const { authenticate } = require('../../../middlewares/auth.middleware');
const validate = require('../../../middlewares/validate.middleware');

const updateConsentValidator = [
  body('is_consented')
    .exists().withMessage('is_consented là bắt buộc')
    .bail()
    .isBoolean({ strict: true }).withMessage('is_consented phải là true/false'),
];

router.use(authenticate);

router.get('/', aiConsentController.getConsent);
router.put('/', updateConsentValidator, validate, aiConsentController.updateConsent);
router.get('/scopes', aiConsentController.getMatchingScopes);
router.put('/scopes', aiConsentController.updateMatchingScope);
router.get('/interests', aiConsentController.getMatchingInterests);
router.put('/interests', aiConsentController.updateMatchingInterest);

module.exports = router;

