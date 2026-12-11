'use strict';

const legacy = require('./matchingPolicy');

const hybrid = Object.freeze({
  version: 'matching-v2',
  goalPoints: Object.freeze({ aligned: 2, open: 1, different: 0, unknown: 0 }),
  interests: Object.freeze({ pointsPerTag: 1, maxPoints: 2 }),
  preference: Object.freeze({ pass: 1, fail: 0, unknownEachSide: 0.5 }),
  twoSided: Object.freeze({ minimum: 0.5, mean: 0.5 }),
  exploration: Object.freeze({ slots: 1, minimumLimit: 2 }),
  maximumReasons: 2,
});

const behavioral = Object.freeze({
  version: 'matching-v3',
  socialBonusWeight: 0.30,
  datingBonusWeight: 0.45,
  maximumBonus: 0.75,
});

function discoveryPolicy(env = process.env) {
  const policy = env.MATCHING_DISCOVERY_POLICY;
  return policy === 'legacy' || policy === 'behavioral' ? policy : 'hybrid';
}

module.exports = { behavioral, hybrid, legacy, discoveryPolicy };
