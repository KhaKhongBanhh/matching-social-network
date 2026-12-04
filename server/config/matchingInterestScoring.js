'use strict';

function numeric(env, key, fallback, min, max, whole = false) {
  const raw = env[key];
  const result = raw === undefined ? fallback : Number(raw);
  if ((raw !== undefined && !/^\d+(\.\d+)?$/.test(raw)) || !Number.isFinite(result) || result < min || result > max
    || (whole && !Number.isInteger(result))) {
    throw new Error(key + ' outside the configured interest policy bounds');
  }
  return result;
}

function readInterestScoring(env = process.env) {
  const version = env.MATCHING_INTEREST_SCORING_VERSION ?? 'interest-v1';
  if (!/^[a-zA-Z0-9._-]{1,50}$/.test(version)) throw new Error('Invalid interest scoring version');
  return {
    version,
    halfLifeDays: numeric(env, 'MATCHING_INTEREST_HALF_LIFE_DAYS', 30, 1, 365),
    smoothingConstant: numeric(env, 'MATCHING_INTEREST_SMOOTHING', 3, 0.01, 100),
    minimumIndependentSources: numeric(env, 'MATCHING_INTEREST_MIN_SOURCES', 2, 2, 20, true),
    reducedMultiplier: 0.5,
    sources: {
      saved_public_post: {
        weight: numeric(env, 'MATCHING_INTEREST_SAVE_WEIGHT', 2, 0, 2),
        dayLimit: numeric(env, 'MATCHING_INTEREST_SAVE_DAILY_CAP', 3, 1, 20, true),
      },
      public_hashtag: {
        weight: numeric(env, 'MATCHING_INTEREST_HASHTAG_WEIGHT', 1, 0, 1),
        dayLimit: numeric(env, 'MATCHING_INTEREST_HASHTAG_DAILY_CAP', 3, 1, 20, true),
      },
      dating_swipe: {
        weight: numeric(env, 'MATCHING_INTEREST_DATING_WEIGHT', 1, 0, 1),
        dayLimit: numeric(env, 'MATCHING_INTEREST_DATING_DAILY_CAP', 3, 1, 20, true),
      },
    },
  };
}

module.exports = { readInterestScoring };
