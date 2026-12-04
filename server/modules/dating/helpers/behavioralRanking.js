'use strict';

const { behavioral } = require('../../../config/matchingRankingPolicy');
const { catalogInterestTags } = require('./datingCatalog');

function readyScores(interests) {
  return new Map(interests.filter(row => row.affinity_ready && Number.isFinite(row.effective_score)
    && row.effective_score > 0).map(row => [row.topic_id, Math.min(row.effective_score, 1)]));
}

function buildBehavioralScorer(profile) {
  if (!profile) return null;
  const social = readyScores(profile.learned_social_interests);
  const dating = readyScores(profile.learned_dating_preferences);
  if (!social.size && !dating.size) return null;
  return candidate => {
    let socialAffinity = 0;
    let datingAffinity = 0;
    let greatestContribution = 0;
    let topic = null;
    for (const tag of catalogInterestTags(candidate.interest_tags).sort()) {
      const socialScore = social.get(tag) ?? 0;
      const datingScore = dating.get(tag) ?? 0;
      socialAffinity = Math.max(socialAffinity, socialScore);
      datingAffinity = Math.max(datingAffinity, datingScore);
      const contribution = Math.max(
        behavioral.socialBonusWeight * socialScore, behavioral.datingBonusWeight * datingScore,
      );
      if (contribution > greatestContribution) {
        greatestContribution = contribution;
        topic = tag;
      }
    }
    const behaviorBonus = Math.min(behavioral.maximumBonus,
      behavioral.socialBonusWeight * socialAffinity + behavioral.datingBonusWeight * datingAffinity,
    );
    return { socialAffinity, datingAffinity, behaviorBonus, topic };
  };
}

module.exports = { buildBehavioralScorer };
