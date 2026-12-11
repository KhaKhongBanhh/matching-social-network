'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { setTimeout } = require('node:timers/promises');
const { rankWithLlm } = require('../modules/dating/helpers/bioLlmRanking');

function entry(id, goal = 'aligned') {
  return { candidate: { dating_profile_id: id, dating_goal: 'long_term' },
    features: { reversePreference: true, goalCompatibility: goal } };
}

const viewer = 'Thích leo núi và khám phá đường rừng';
const ranked = Array.from({ length: 11 }, (_, index) => entry(`fixture-${index}`, index === 4 ? 'different' : 'aligned'));
const bios = new Map(ranked.filter((_, index) => index !== 6)
  .map(({ candidate }, index) => [candidate.dating_profile_id, `Hồ sơ tiếng Việt ${index}`]));

const mockResponse = (content, finish = 'stop') => ({
  ok: true, json: async () => ({ choices: [{ finish_reason: finish, message: { content } }] }),
});

test('LLM sees anonymous indices and can reorder only eligible slots in the top ten', async () => {
  const result = await rankWithLlm(viewer, 'long_term', ranked, bios, {
    request: async (url, options) => {
      assert.equal(url, 'http://127.0.0.1:8767/v1/chat/completions');
      assert.equal(options.redirect, 'error');
      const body = JSON.parse(options.body);
      const input = JSON.parse(body.messages[1].content);
      assert.equal(input.candidates.length, 9);
      assert.ok(!options.body.includes('fixture-'));
      assert.equal(body.response_format.json_schema.schema.properties.order.maxItems, 9);
      return mockResponse(JSON.stringify({ order: input.candidates.map(row => row.index).reverse() }));
    },
  });
  assert.equal(result[0], ranked[9]);
  assert.equal(result[4], ranked[4]);
  assert.equal(result[6], ranked[6]);
  assert.equal(result[10], ranked[10]);
  assert.deepEqual(new Set(result), new Set(ranked));
});

test('invalid permutations and incomplete responses fall back to embedding', async () => {
  for (const [content, finish] of [
    ['not JSON', 'stop'],
    ['{"order":[0,1,2,3,4,5,6,7,20]}', 'stop'],
    ['{"order":[0,1,2,3,4,5,6,7,7]}', 'stop'],
    ['{"order":[0,1,2,3,4,5,6,7]}', 'stop'],
    ['{"order":[0,1,2,3,4,5,6,7,8],"extra":"text"}', 'stop'],
    ['{"order":[0,1,2,3,4,5,6,7,8]}', 'length'],
  ]) {
    assert.equal(await rankWithLlm(viewer, 'long_term', ranked, bios, {
      request: async () => mockResponse(content, finish),
    }), null);
  }
});

test('a slow request times out and another simultaneous request falls back immediately', async () => {
  const request = rankWithLlm(viewer, 'long_term', ranked, bios, {
    timeout: 15,
    request: async (_url, { signal }) => setTimeout(150, {}, { signal }),
  });
  const concurrent = rankWithLlm(viewer, 'long_term', ranked, bios, {
    request: async () => assert.fail('Concurrent request must not call the model'),
  });
  assert.equal(await concurrent, null);
  assert.equal(await request, null);
  const next = await rankWithLlm(viewer, 'long_term', ranked, bios, {
    request: async () => mockResponse('{"order":[0,1,2,3,4,5,6,7,8]}'),
  });
  assert.deepEqual(next, ranked);
});
