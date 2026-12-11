'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rankCandidates } = require('../modules/dating/helpers/matchingRanker');
const { rankBySharedInterests } = require('../modules/dating/helpers/sharedInterestRanking');
const { rankWithSimilarity } = require('../modules/dating/helpers/bioEmbeddingRanking');
const { rankWithLlm } = require('../modules/dating/helpers/bioLlmRanking');

test('full interest count wins over AI order and retains AI order for equal counts', async () => {
  const tags = ['cycling', 'cooking', 'reading'];
  const viewer = { dating_goal: 'long_term', interest_tags: tags };
  const candidates = [0, 1, 2, 3, 2].map((n, index) => ({
    dating_profile_id: String(index), dating_goal: 'long_term',
    reciprocal_fit: true, interest_tags: tags.slice(0, n),
  }));
  const ranked = rankCandidates(viewer, candidates, { limit: 5, seed: 'interests-test' }).ranked;
  const input = rankBySharedInterests(ranked);
  assert.deepEqual(input.map(e => e.features.sharedTags.length), [3, 2, 2, 1, 0]);
  const semantic = rankWithSimilarity(input, new Map(input.map((e, i) => [e.candidate.dating_profile_id, i / 10])), 1);
  const bios = new Map(candidates.map(c => [c.dating_profile_id, 'Thích đạp xe cùng nhau']));
  const ai = await rankWithLlm('Đạp xe và đọc sách', viewer.dating_goal, semantic, bios, {
    request: async (_, options) => {
      const input = JSON.parse(JSON.parse(options.body).messages[1].content);
      return { ok: true, json: async () => ({ choices: [{
        finish_reason: 'stop',
        message: { content: JSON.stringify({ order: input.candidates.map(c => c.index).reverse() }) },
      }] }) };
    },
  });
  assert.ok(ai);
  const output = rankBySharedInterests(ai);
  assert.deepEqual(output.map(e => e.features.sharedTags.length), [3, 2, 2, 1, 0]);
  assert.deepEqual(output.filter(e => e.features.sharedTags.length === 2),
    ai.filter(e => e.features.sharedTags.length === 2));
  assert.deepEqual(new Set(output), new Set(ranked));
  assert.deepEqual(input.map(e => e.features.sharedTags.length), [3, 2, 2, 1, 0]);
});

test('shared interest ranking preserves reciprocal fit and handles missing, duplicate and unknown tags', () => {
  const viewer = { dating_goal: 'get_to_know', interest_tags: ['cycling', 'reading'] };
  const rows = [
    { dating_profile_id: 'unknown', reciprocal_fit: null },
    { dating_profile_id: 'two', reciprocal_fit: true, interest_tags: ['cycling', 'reading', 'reading', 'unknown-tag'] },
    { dating_profile_id: 'one', reciprocal_fit: true, interest_tags: ['cycling', 'cycling'] },
    { dating_profile_id: 'failed-reverse', reciprocal_fit: false, interest_tags: ['cycling', 'reading'] },
  ];
  const { ranked } = rankCandidates(viewer, rows, { limit: rows.length, seed: 'missing-tags' });
  const output = rankBySharedInterests(ranked);
  assert.deepEqual(output.map(e => e.candidate.dating_profile_id), ['two', 'one', 'failed-reverse', 'unknown']);
  assert.deepEqual(output.map(e => e.features.sharedTags.length), [2, 1, 2, 0]);
  assert.deepEqual(rankBySharedInterests([]), []);
});
