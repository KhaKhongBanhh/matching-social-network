'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
process.env.MATCHING_BIO_EVAL_SUITE = 'inventory';
const { runLlmBenchmark } = require('../run_llm.cjs');
const { loadBenchmark } = require('../evaluate.cjs');
const { goalCompatibility } = require('../../../server/modules/dating/helpers/datingCatalog');
const baseline = require('./embedding-results.json');
const { withEvidencePrompt } = require('../run_gemini.cjs');

test('evidence trial changes only the system rubric and keeps the original request intact', async () => {
  const payload = { messages: [{ role: 'system', content: 'original instructions' },
    { role: 'user', content: 'anonymous fixture profiles' }], temperature: 0 };
  const initial = { body: JSON.stringify(payload), signal: AbortSignal.timeout(1000) };
  const response = await withEvidencePrompt(async (url, options) => {
    assert.equal(url, 'fixture');
    assert.equal(options.signal, initial.signal);
    const revised = JSON.parse(options.body);
    assert.ok(revised.messages[0].content.startsWith(payload.messages[0].content + ' '));
    assert.match(revised.messages[0].content, /concrete evidence/);
    revised.messages[0].content = payload.messages[0].content;
    assert.deepEqual(revised, payload);
    return { ok: true };
  })('fixture', initial);
  assert.ok(response.ok);
  assert.deepEqual(JSON.parse(initial.body), payload);
});

test('wider synthetic inventory uses a complete ranking or the frozen E5 fallback', async () => {
  const requests = [];
  const report = await runLlmBenchmark({ model: 'mock', request: async (_, options) => {
    const body = JSON.parse(options.body);
    const { candidates } = JSON.parse(body.messages[1].content);
    requests.push(candidates);
    if (requests.length === 1) return { ok: false };
    const content = JSON.stringify({ order: candidates.map(c => c.index).reverse() });
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content } }] }) };
  } });
  const { queries } = loadBenchmark();
  assert.equal(requests.length, queries.size);
  assert.equal(report.calls.filter(r => r.status === 'llm').length, queries.size - 1);
  assert.ok(requests.every(cs => cs.length > 10 && cs.length <= 20 &&
    cs.every(c => Object.keys(c).sort().join() === 'goal,index,profile')));
  assert.deepEqual(report.per_query[0].order, baseline.per_query[0].order);
  for (const [i, row] of report.per_query.entries()) {
    const { viewer, candidates } = queries.get(row.viewer);
    function band(id) {
      const goal = candidates.find(p => p.id === id).dating_goal;
      const match = goalCompatibility(viewer.dating_goal, goal);
      return ['aligned', 'open'].includes(match) ? 'compatible' : match;
    }
    assert.deepEqual(row.order.map(band), baseline.per_query[i].order.map(band));
  }
});

test('interest-first benchmark preserves shared interest priority after Gemini and on fallback', async () => {
  const benchmark = loadBenchmark();
  let count = 0;
  const report = await runLlmBenchmark({ model: 'mock', prioritizeSharedInterests: true,
    request: async (_, options) => {
      if (++count === 1) return { ok: false };
      const { candidates } = JSON.parse(JSON.parse(options.body).messages[1].content);
      return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop',
        message: { content: JSON.stringify({ order: candidates.map(c => c.index).reverse() }) } }] }) };
    },
  });
  assert.equal(report.prioritize_shared_interests, true);
  assert.equal(report.calls[0].status, 'embedding_fallback');
  for (const row of report.per_query) {
    const q = benchmark.queries.get(row.viewer);
    const sharedCount = id => new Set(q.candidates.find(p => p.id === id).interest_tags
      .filter(tag => q.viewer.interest_tags.includes(tag))).size;
    const counts = row.order.map(sharedCount);
    assert.deepEqual(counts, counts.slice().sort((a, b) => b - a));
    assert.deepEqual(new Set(row.order), q.candidateIds);
  }
});
