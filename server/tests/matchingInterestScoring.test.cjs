'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readInterestScoring } = require('../config/matchingInterestScoring');
const { controlKey, scoreInterestEvidence } = require('../modules/ai_data/services/matchingInterestScoring');
const { validateInterestControl } = require('../modules/ai_data/services/matchingInterestProfile.service');

const now = new Date('2026-03-01T00:00:00Z');
const range = 86400000;
const date = days => new Date(now.getTime() + days * range);
const policy = readInterestScoring({});
const source = (key, {
  type = 'saved_public_post', days = 0, topics = ['photography'], revision = key, expiry = 89, delay = 0,
} = {}) => ({
  source_type: type, source_key: key, revision, occurred_at: date(days), available_at: date(days + delay),
  expires_at: date(expiry), topic_ids: topics, consent_epoch: 1, taxonomy_version: 1,
});
const score = (rows, at = now, actions = [], group = 'social') => scoreInterestEvidence('qa-user', group, rows,
  new Map(actions.map(([topic, action]) => [controlKey(group, topic), action])), at, policy);

test('interest mass uses one smoothing, separate confidence and time decay', () => {
  assert.deepEqual(score([]), []);
  const rows = [source('saved-1'), source('own-2', { type: 'public_hashtag' })];
  const [fresh] = score(rows);
  assert.equal(fresh.interest_score, 3 / 6);
  assert.equal(fresh.confidence, 2 / 4);
  assert.equal(fresh.affinity_ready, true);
  assert.equal(fresh.evidence_count, 2);
  assert.equal(fresh.independent_source_count, 2);
  const [older] = score(rows, date(30));
  assert.equal(older.interest_score, 1.5 / 4.5);
  assert.equal(older.confidence, fresh.confidence);
  assert.equal(score(rows.slice(0, 1))[0].affinity_ready, false);
});

test('each post and candidate count once, daily caps and allocation are deterministic', () => {
  const rows = [
    source('a'), source('b'), source('c'), source('d'),
    source('a', { revision: 'retry' }), source('b', { type: 'public_hashtag' }),
    source('separate-day', { days: -1 }),
  ];
  assert.deepEqual(score(rows), score(rows.toReversed()));
  assert.equal(score(rows)[0].independent_source_count, 4);
  const twice = [
    source('candidate', { topics: ['cooking', 'photography'], type: 'dating_swipe' }),
    source('candidate', { topics: ['cooking', 'photography'], type: 'dating_swipe', revision: 'retry' }),
  ];
  const split = score(twice, now, [], 'dating');
  assert.equal(split.length, 2);
  assert.ok(split.every(topic => topic.interest_score === 0.5 / 3.5 && topic.evidence_count === 1));
});

test('suppression, re-enable cutoff, retention, availability and downweight stay independent', () => {
  const rows = [source('old', { days: -1 }), source('new'), source('delayed', { delay: 1 }), source('expired', { expiry: 0 })];
  const reduced = score(rows, now, [['photography', { state: 'reduced' }]])[0];
  assert.equal(reduced.effective_score, reduced.interest_score / 2);
  assert.equal(reduced.evidence_count, 2);
  assert.deepEqual(score(rows, now, [['photography', { state: 'suppressed' }]]), []);
  const restored = score(rows, now, [['photography', { state: 'normal', ignore_before: date(-0.5) }]])[0];
  assert.equal(restored.evidence_count, 1);
  assert.equal(restored.affinity_ready, false);
});

test('control input, M3 topic and bounded policy config are strict', () => {
  const input = { source: 'dating', topic_id: 'cooking', state: 'suppressed' };
  assert.deepEqual(validateInterestControl(input), { source: 'dating', topic: 'cooking', state: 'suppressed' });
  for (const change of [{ user_id: 'other' }, { topic_id: 'unknown' }, { state: 'delete' }, { source: 'evaluation_training' }]) {
    assert.throws(() => validateInterestControl({ ...input, ...change }), { statusCode: 400 });
  }
  assert.throws(() => readInterestScoring({ MATCHING_INTEREST_DATING_WEIGHT: '1.01' }), /DATING_WEIGHT/);
  assert.throws(() => readInterestScoring({ MATCHING_INTEREST_MIN_SOURCES: '1' }), /MIN_SOURCES/);
});
