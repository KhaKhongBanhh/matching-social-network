'use strict';

const { createHmac, randomBytes, timingSafeEqual } = require('node:crypto');
const { hybrid } = require('../../../config/matchingRankingPolicy');

const BATCH_TOKEN_PATTERN = /^[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43}$/;

function createMatchingBatch(userId, { token, seed: testSeed, secret = process.env.JWT_ACCESS_SECRET } = {}) {
  const digest = (domain, seed) => createHmac('sha256', secret)
    .update(JSON.stringify(['gan-discover', hybrid.version, domain, userId, seed]))
    .digest('base64url');
  const sign = seed => seed + '.' + digest('signature', seed);
  let seed;
  if (testSeed !== undefined) {
    seed = digest('test-seed', testSeed).slice(0, 22);
  } else if (typeof token === 'string' && BATCH_TOKEN_PATTERN.test(token)) {
    const claimedSeed = token.split('.')[0];
    if (timingSafeEqual(Buffer.from(token), Buffer.from(sign(claimedSeed)))) seed = claimedSeed;
  }
  seed ??= randomBytes(16).toString('base64url');
  return {
    seed,
    batch: sign(seed),
    nextBatch: sign(digest('rotation', seed).slice(0, 22)),
  };
}

module.exports = { BATCH_TOKEN_PATTERN, createMatchingBatch };
