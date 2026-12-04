'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createRequire } = require('node:module');
const path = require('node:path');
const { discoveryPolicy, hybrid, legacy } = require('../config/matchingRankingPolicy');
const { BATCH_TOKEN_PATTERN, createMatchingBatch } = require('../modules/dating/helpers/matchingBatch');
const { rankCandidates, scoreDeclaredMatching, explainMatch } = require('../modules/dating/helpers/matchingRanker');

const viewer = { dating_goal: 'long_term', interest_tags: ['photography', 'reading', 'music'] };
const candidate = (id, reverse, goal, tags = []) => ({
  dating_profile_id: id, reciprocal_fit: reverse, dating_goal: goal, interest_tags: tags,
});
const rank = (candidates, limit, seed = 'test-only-ranking') => rankCandidates(viewer, candidates, { limit, seed });
const ids = rows => rows.map(row => row.candidate.dating_profile_id);

test('discovery policy is hybrid by default and legacy remains selectable', () => {
  assert.equal(discoveryPolicy({}), 'hybrid');
  assert.equal(discoveryPolicy({ MATCHING_DISCOVERY_POLICY: 'legacy' }), 'legacy');
  assert.equal(hybrid.version, 'matching-v2');
  assert.equal(legacy.version, 'matching-v1');
});

test('declared contributions are symmetric and capped while directional evidence changes the pair score', () => {
  const declared = { goalCompatibility: 'aligned', sharedTags: ['photography', 'reading', 'music'] };
  const full = scoreDeclaredMatching({ ...declared, reversePreference: true });
  assert.deepEqual(full, {
    goal: 2, interest: 2, forwardPreference: 1, reversePreference: 1, aToB: 5, bToA: 5, combined: 5,
  });
  const mismatch = scoreDeclaredMatching({ ...declared, reversePreference: false });
  assert.deepEqual(mismatch, {
    goal: 2, interest: 2, forwardPreference: 1, reversePreference: 0, aToB: 5, bToA: 4, combined: 4.25,
  });
  const unknown = scoreDeclaredMatching({ ...declared, reversePreference: null });
  assert.deepEqual(unknown, {
    goal: 2, interest: 2, forwardPreference: 0.5, reversePreference: 0.5, aToB: 4.5, bToA: 4.5, combined: 4.5,
  });
});

test('ranking prefers reciprocal fit and orders scored declarations inside its tier', () => {
  const rows = [
    candidate('incompatible-with-tag', true, 'friendship', ['reading']),
    candidate('no-reverse-fit-high-content', false, 'marriage', ['photography', 'music']),
    candidate('compatible-strong', true, 'marriage', ['reading']),
    candidate('compatible-open-shared', true, 'get_to_know', ['reading']),
  ];
  const result = rank(rows, rows.length);
  assert.deepEqual(ids(result.ranked), [
    'compatible-strong', 'compatible-open-shared', 'incompatible-with-tag', 'no-reverse-fit-high-content',
  ]);
  assert.deepEqual(result.ranked.map(entry => entry.scores.combined), [4, 3, 2, 4.25]);
  assert.deepEqual(explainMatch(result.selected[1]), [{
    schema_version: 2, surface: 'DISCOVER', code: 'SHARED_INTERESTS', count: 1, interest_tag_id: 'reading',
  }]);
});

test('cold start and empty or tiny pools yield only supported reasons with no reserved slot', () => {
  assert.deepEqual(rank([], 5), { ranked: [], selected: [] });
  const cold = candidate('cold', null, null);
  for (const limit of [1, 2]) {
    const [selected] = rank([cold], limit).selected;
    assert.equal(selected.scores.combined, 0.5);
    assert.deepEqual(explainMatch(selected), []);
    assert.equal(selected.selection.kind, 'ranked');
  }
});

test('extension features can inform a scorer without replacing reciprocal evidence or declarations', () => {
  const preferred = candidate('preferred', true, 'long_term');
  const inLowerTier = candidate('lower-tier', false, 'marriage');
  const options = {
    limit: 2, seed: 'extension-unit',
    enrichFeatures: (_viewer, row) => ({
      additionalScore: row === inLowerTier ? 100 : 0, reversePreference: true, sharedTags: ['music'],
    }),
    score: (features, policy) => ({
      ...scoreDeclaredMatching(features, policy), combined: features.additionalScore,
    }),
  };
  const { ranked } = rankCandidates(viewer, [inLowerTier, preferred], options);
  assert.deepEqual(ids(ranked), ['preferred', 'lower-tier']);
  assert.equal(ranked[1].features.reversePreference, false);
  assert.deepEqual(ranked[1].features.sharedTags, []);
  assert.equal(ranked[1].scores.combined, 100);
});

test('batch replays and rotation respect unique cards and expose only a conditional exploration probability', () => {
  const rows = Array.from({ length: 20 }, (_, index) => candidate(`eligible-${index}`, true, 'marriage', ['music']));
  const a = rank(rows, 4, 'session-first');
  const replay = rank(rows.slice().reverse(), 4, 'session-first');
  assert.deepEqual(ids(a.selected), ids(replay.selected));
  assert.notDeepEqual(ids(a.selected), ids(rank(rows, 4, 'session-next').selected));
  assert.equal(new Set(ids(a.selected)).size, 4);
  const exploration = a.selected[3];
  assert.deepEqual(exploration.selection, { kind: 'exploration', conditionalProbability: 1 / 17, poolSize: 17 });
  assert.deepEqual(explainMatch(exploration), []);
  assert.equal(rank(rows, 1).selected[0].selection.kind, 'ranked');
});

test('batch tokens are user-bound and rotation tokens can be replayed', () => {
  const secret = 'unit-test-only';
  const a = createMatchingBatch('viewer-a', { seed: 'fixture', secret });
  assert.match(a.batch, BATCH_TOKEN_PATTERN);
  assert.notEqual(a.batch, a.nextBatch);
  assert.deepEqual(createMatchingBatch('viewer-a', { token: a.batch, secret }), a);
  assert.equal(createMatchingBatch('viewer-a', { token: a.nextBatch, secret }).batch, a.nextBatch);
  assert.notEqual(createMatchingBatch('viewer-b', { token: a.batch, secret }).batch, a.batch);
  assert.notEqual(createMatchingBatch('viewer-a', { token: a.batch, secret: 'rotated-test-key' }).batch, a.batch);
});

test('reason v2 exposes actual shared count and rejects extra private fields', () => {
  const clientRequire = createRequire(path.resolve(__dirname, '../../client/package.json'));
  const eslintRequire = createRequire(clientRequire.resolve('eslint/package.json'));
  const Ajv = eslintRequire('ajv');
  const validate = new Ajv().compile(require('../../contracts/matching/v2/reasons.json'));
  const scored = rank([candidate('strong', true, 'marriage', ['photography', 'reading', 'music'])], 1).selected[0];
  const [goal, share] = explainMatch(scored);
  assert.deepEqual(goal, { schema_version: 2, surface: 'DISCOVER', code: 'COMPATIBLE_GOALS' });
  assert.deepEqual(share, { schema_version: 2, surface: 'DISCOVER', code: 'SHARED_INTERESTS', count: 3 });
  assert.ok(validate(goal) && validate(share));
  for (const invalid of [
    { ...goal, reciprocal_fit: true }, { ...goal, count: 1 }, { ...share, count: 1 },
    { ...share, interest_tag_id: 'music' }, { ...share, count: 6 }, { ...share, surface: 'INCOMING_LIKES' },
  ]) assert.equal(validate(invalid), false);
});
