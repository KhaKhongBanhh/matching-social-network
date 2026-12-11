'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { candidateWindow } = require('../../../server/modules/dating/helpers/bioEmbeddingRanking');
const { expandedCandidateWindow, rankBioCandidates } = require('./scoreWindow.cjs');

test('the wider E5 window can promote a comparable candidate and preserves the first batch if the second fails', async () => {
  const ranked = Array.from({ length: 25 }, (_, index) => ({
    candidate: { dating_profile_id: `fixture-${index}` },
    features: { reversePreference: true, goalCompatibility: index === 24 ? 'different' : 'aligned' },
    scores: { combined: 1 },
  }));
  const texts = new Map(ranked.map(({ candidate }) => [candidate.dating_profile_id, candidate.dating_profile_id]));
  const request = async (_url, { body }) => {
    const { candidates } = JSON.parse(body);
    assert.ok(candidates.length <= candidateWindow);
    return Response.json({ scores: candidates.map(id => Number(id.split('-')[1]) / 25) });
  };
  const current = await rankBioCandidates('viewer', ranked, texts, { request, weight: 1 });
  const expanded = await rankBioCandidates('viewer', ranked, texts, { request, weight: 1, window: expandedCandidateWindow });
  assert.equal(current.order[0], ranked[19]);
  assert.equal(expanded.order[0], ranked[23]);
  assert.equal(expanded.order.at(-1), ranked.at(-1));

  let calls = 0;
  const secondBatchUnavailable = async (...args) => ++calls === 1 ? request(...args) : new Response(null, { status: 503 });
  const fallback = await rankBioCandidates('viewer', ranked, texts, {
    request: secondBatchUnavailable, weight: 1, window: expandedCandidateWindow,
  });
  assert.deepEqual(fallback, current);
  assert.equal(calls, 2);
});
