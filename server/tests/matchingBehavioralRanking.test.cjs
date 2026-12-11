'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { behavioral, discoveryPolicy } = require('../config/matchingRankingPolicy');
const { buildBehavioralScorer } = require('../modules/dating/helpers/behavioralRanking');
const { rankCandidates, explainMatch } = require('../modules/dating/helpers/matchingRanker');

const viewer = { dating_goal: null, interest_tags: [] };
const candidate = (id, tags, reciprocal = null) => ({
  dating_profile_id: id, interest_tags: tags, reciprocal_fit: reciprocal,
});
const interests = (social, dating) => ({
  learned_social_interests: social,
  learned_dating_preferences: dating,
});
const topic = (id, score, options = {}) => ({
  topic_id: id, affinity_ready: true, interest_score: score, effective_score: score, ...options,
});

test('explicit behavioral rollout leaves legacy and hybrid policy selection compatible', () => {
  assert.equal(discoveryPolicy({}), 'hybrid');
  assert.equal(discoveryPolicy({ MATCHING_DISCOVERY_POLICY: 'legacy' }), 'legacy');
  assert.equal(discoveryPolicy({ MATCHING_DISCOVERY_POLICY: 'hybrid' }), 'hybrid');
  assert.equal(discoveryPolicy({ MATCHING_DISCOVERY_POLICY: 'behavioral' }), 'behavioral');
});

test('behavior only uses supported and ready viewer evidence with bounded max per source', () => {
  const scorer = buildBehavioralScorer(interests(
    [topic('photography', 0.8, { effective_score: 0.2 }), topic('cooking', 0.9, { affinity_ready: false })],
    [topic('music', 0.6), topic('photography', 0.7)],
  ));
  const score = scorer(candidate('1', ['music', 'cooking', 'photography', 'photography']));
  assert.equal(score.socialAffinity, 0.2);
  assert.equal(score.datingAffinity, 0.7);
  assert.equal(score.behaviorBonus, 0.3 * 0.2 + 0.45 * 0.7);
  assert.equal(score.topic, 'photography');
  assert.equal(scorer(candidate('2', ['cooking'])).behaviorBonus, 0);
  assert.equal(scorer({ ...candidate('3', []), learned_preferences: ['music'] }).behaviorBonus, 0);
  const maximum = buildBehavioralScorer(interests([topic('reading', 1.5)], [topic('music', 2)]));
  assert.equal(maximum(candidate('maximum', ['reading', 'music'])).behaviorBonus, behavioral.maximumBonus);
  assert.equal(buildBehavioralScorer(interests([], [topic('music', 0.9, { affinity_ready: false })])), null);
});

test('qualified history changes ranking without reversing eligibility strata or replacing exploration', () => {
  const pool = [
    candidate('reciprocal', ['travel'], true),
    candidate('one', ['music']),
    candidate('two', ['photography']),
    candidate('three', ['cooking']),
  ];
  const options = { limit: 3, seed: 'deterministic-qa' };
  const before = rankCandidates(viewer, pool, options);
  const baseline = before.ranked.map(entry => entry.candidate.dating_profile_id);
  const target = before.ranked.at(-1).candidate;
  const scorer = buildBehavioralScorer(interests([], [topic(target.interest_tags[0], 0.5)]));
  const after = rankCandidates(viewer, pool, { ...options, behavioralScorer: scorer });
  assert.deepEqual(after.baselineRanked.map(entry => entry.candidate.dating_profile_id), baseline);
  assert.equal(after.selected[0].candidate.dating_profile_id, 'reciprocal');
  assert.equal(after.selected[1].candidate.dating_profile_id, target.dating_profile_id);
  assert.deepEqual(explainMatch(after.selected[1]), [{
    code: 'LEARNED_INTEREST_MATCH', interest_tag_id: target.interest_tags[0], schema_version: 3, surface: 'DISCOVER',
  }]);
  assert.equal(after.selected[2].selection.kind, 'exploration');
  assert.deepEqual(explainMatch(after.selected[2]), []);
  const first = buildBehavioralScorer(interests([topic('travel', 0.9)], []));
  assert.deepEqual(explainMatch(rankCandidates(viewer, pool, { ...options, behavioralScorer: first }).selected[0]), []);
});
