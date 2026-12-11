'use strict';

// M1 reads the operational values. Consent and label windows are contract
// defaults for future consumers and do not enable event collection.
module.exports = Object.freeze({
  version: 'matching-v1',
  positiveDirections: Object.freeze(['RIGHT', 'SUPER']),
  suggestions: Object.freeze({
    minimumAge: 18,
    defaultLimit: 10,
    maxLimit: 30,
    candidatePoolMultiplier: 5,
    fallbackRadiusKm: 100,
    viewerPreferences: 'HARD',
    reversePreferences: 'RANK_ONLY',
  }),
  consentDefaults: Object.freeze({
    dating_personalization: false,
    social_personalization: false,
    evaluation_training: false,
    dating_bio_gemini: false,
  }),
  labelWindows: Object.freeze({
    matchDaysFromFirstView: 7,
    conversationDaysFromMatch: 7,
  }),
});
