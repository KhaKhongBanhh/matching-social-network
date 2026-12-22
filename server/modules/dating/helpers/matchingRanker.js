'use strict';

const { createHash } = require('node:crypto');
const { hybrid } = require('../../../config/matchingRankingPolicy');
const { datingCatalog, goalCompatibility } = require('./datingCatalog');

const knownTags = new Set(datingCatalog.interest_groups.flatMap(group => group.tags.map(tag => tag.id)));

function featureExtractor(viewer) {
  const viewerTags = new Set((viewer.interest_tags ?? []).filter(id => knownTags.has(id)));
  return candidate => ({
    // A→B already passed the hard gate. The reciprocal result is true, false,
    // or null when the required declarations/evidence are unavailable.
    reversePreference: candidate.reciprocal_fit,
    goalCompatibility: goalCompatibility(viewer.dating_goal, candidate.dating_goal),
    sharedTags: [...new Set((candidate.interest_tags ?? []).filter(id => viewerTags.has(id)))].sort(),
  });
}

function scoreDeclaredMatching(features, { goalPoints, interests, preference, twoSided } = hybrid) {
  const goal = goalPoints[features.goalCompatibility];
  const interest = Math.min(interests.maxPoints, features.sharedTags.length * interests.pointsPerTag);
  const reciprocal = features.reversePreference;
  const forward = reciprocal == null ? preference.unknownEachSide : preference.pass;
  const reverse = reciprocal == null ? preference.unknownEachSide : reciprocal ? preference.pass : preference.fail;
  const aToB = goal + interest + forward;
  const bToA = goal + interest + reverse;
  const combined = twoSided.minimum * Math.min(aToB, bToA) + twoSided.mean * ((aToB + bToA) / 2);
  return { goal, interest, forwardPreference: forward, reversePreference: reverse, aToB, bToA, combined };
}

function seededDigest(seed, domain, value) {
  return createHash('sha256').update(JSON.stringify([seed, domain, value])).digest();
}

function explorationIndex(seed, size) {
  // Rejection sampling keeps the documented 1/size conditional probability
  // exact under a uniform hash, even when size does not divide 2^32.
  const range = 2 ** 32;
  const ceiling = range - (range % size);
  for (let counter = 0; ; counter++) {
    const sample = seededDigest(seed, 'explore', counter).readUInt32BE();
    if (sample < ceiling) return sample % size;
  }
}

function rankCandidates(viewer, candidates, { limit, seed, compatibility, enrichFeatures, score = scoreDeclaredMatching, behavioralScorer }) {
  const getFeatures = featureExtractor(viewer);
  const entries = candidates.map((candidate, index) => {
    const declared = getFeatures(candidate);
    // An extension can add scorer inputs. Only the current discovery query
    // supplies the reciprocal evidence and only declarations support v2 reasons.
    const features = enrichFeatures ? { ...enrichFeatures(viewer, candidate), ...declared } : declared;
    return { candidate, position: index + 1, features, scores: score(features, hybrid),
      tie: seededDigest(seed, 'tie', candidate.dating_profile_id) };
  });
  // Ties keep the original two-sided and behavioral ranking.
  const compare = (a, b) =>
    (compatibility ? compatibility.get(b.candidate.user_id) - compatibility.get(a.candidate.user_id) : 0) ||
    Number(b.features.reversePreference === true) - Number(a.features.reversePreference === true) ||
    b.scores.combined - a.scores.combined ||
    Buffer.compare(a.tie, b.tie);
  const baselineRanked = entries.sort(compare);
  let ranked = baselineRanked;
  if (behavioralScorer) {
    ranked = baselineRanked.map((entry, baselineIndex) => {
      const { topic, ...bonus } = behavioralScorer(entry.candidate);
      return { ...entry, baselineIndex, behaviorTopic: topic, scores: {
        ...entry.scores, ...bonus, combined: entry.scores.combined + bonus.behaviorBonus,
      } };
    }).sort(compare);
    ranked.forEach((entry, index) => { entry.behaviorPromoted = index < entry.baselineIndex; });
  }
  const selected = selectRankedCandidates(ranked, { limit, seed, compatibility });
  return { ranked, selected, ...(behavioralScorer && { baselineRanked }) };
}

function selectRankedCandidates(ranked, { limit, seed, compatibility }) {
  const reserved = !compatibility && limit >= hybrid.exploration.minimumLimit && ranked.length > limit ? hybrid.exploration.slots : 0;
  const exploitCount = limit - reserved;
  const selected = ranked.slice(0, exploitCount).map(entry => ({
    ...entry, selection: { kind: 'ranked', conditionalProbability: 1 },
  }));
  if (reserved) {
    const tailSize = ranked.length - exploitCount;
    selected.push({
      ...ranked[exploitCount + explorationIndex(seed, tailSize)],
      selection: { kind: 'exploration', conditionalProbability: 1 / tailSize, poolSize: tailSize },
    });
  }
  return selected;
}

function explainMatch(entry) {
  if (entry.selection.kind !== 'ranked') return [];
  const header = { schema_version: 2, surface: 'DISCOVER' };
  const reasons = [];
  if (entry.behaviorPromoted && entry.behaviorTopic && entry.scores.behaviorBonus > 0) {
    reasons.push({ schema_version: 3, surface: 'DISCOVER', code: 'LEARNED_INTEREST_MATCH', interest_tag_id: entry.behaviorTopic });
  }
  if (entry.scores.goal > 0 && entry.features.goalCompatibility === 'aligned') {
    reasons.push({ ...header, code: 'COMPATIBLE_GOALS' });
  }
  if (entry.scores.interest > 0) {
    const { sharedTags } = entry.features;
    reasons.push({
      ...header, code: 'SHARED_INTERESTS', count: sharedTags.length,
      ...(sharedTags.length === 1 && { interest_tag_id: sharedTags[0] }),
    });
  }
  return reasons.slice(0, hybrid.maximumReasons);
}

module.exports = { rankCandidates, scoreDeclaredMatching, selectRankedCandidates, explainMatch };
