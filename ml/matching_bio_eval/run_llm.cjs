'use strict';

const { performance } = require('node:perf_hooks');
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { rankCandidates } = require('../../server/modules/dating/helpers/matchingRanker');
const { rankBySharedInterests } = require('../../server/modules/dating/helpers/sharedInterestRanking');
const { profileText } = require('../../server/modules/dating/helpers/bioEmbeddingRanking');
const { llmWindow, llmTimeout, rankWithLlm } = require('../../server/modules/dating/helpers/bioLlmRanking');
const { seed, suite, benchmarkDir, readJson, loadBenchmark, evaluate } = require('./evaluate.cjs');

async function runLlmBenchmark({
  model = 'embedding + Gemma 3 270M',
  timeout = llmTimeout,
  port = Number(process.env.MATCHING_BIO_LLM_QA_PORT ?? 8767),
  request,
  prioritizeSharedInterests = false,
  onCall = () => {},
} = {}) {
  const benchmark = loadBenchmark();
  const { document: embedding } = readJson(join(benchmarkDir, 'embedding-results.json'));
  assert.equal(embedding.fixtures_sha256, benchmark.fixturesHash);
  assert.equal(embedding.labels_sha256, benchmark.labelsHash);
  const baseOrders = new Map(embedding.per_query.map(row => [row.viewer, row.order]));
  const rankings = {};
  const calls = [];
  const window = suite === 'inventory' ? 20 : llmWindow;
  for (const [id, query] of benchmark.queries) {
    const { viewer, candidates } = query;
    const rows = candidates.map(candidate => ({
      ...candidate, dating_profile_id: candidate.id, reciprocal_fit: true,
    }));
    const { ranked } = rankCandidates(viewer, rows, { limit: rows.length, seed: `${seed}:${viewer.id}` });
    const entries = new Map(ranked.map(entry => [entry.candidate.dating_profile_id, entry]));
    const before = baseOrders.get(id);
    assert.equal(before.length, entries.size);
    assert.equal(new Set(before).size, entries.size);
    const restoredOrder = before.map(candidate => {
      assert.ok(entries.has(candidate));
      return entries.get(candidate);
    });
    const order = prioritizeSharedInterests ? rankBySharedInterests(restoredOrder) : restoredOrder;
    const bios = new Map(candidates.map(candidate => [candidate.id, profileText(candidate.bio, candidate.interest_tags)]));
    const start = performance.now();
    const inputOrder = suite === 'inventory' ? require('./inventory/pool.cjs').compatibleGoalBands(order) : order;
    const result = await rankWithLlm(profileText(viewer.bio, viewer.interest_tags), viewer.dating_goal,
      inputOrder, bios, { port, timeout, request, window });
    const milliseconds = performance.now() - start;
    const output = result ?? order;
    rankings[id] = (prioritizeSharedInterests ? rankBySharedInterests(output) : output)
      .map(entry => entry.candidate.dating_profile_id);
    const call = {
      viewer: id, split: query.split, status: result ? 'llm' : 'embedding_fallback',
      moved: before.filter((candidate, index) => candidate !== rankings[id][index]).length,
      milliseconds,
    };
    calls.push(call);
    onCall(call);
  }
  const input = { model, fixtures_sha256: benchmark.fixturesHash, rankings };
  return { window, timeout_ms: timeout, prioritize_shared_interests: prioritizeSharedInterests,
    calls, ...evaluate(benchmark, input) };
}

if (require.main === module) {
  runLlmBenchmark().then(report => console.log(JSON.stringify(report, null, 2)))
    .catch(error => { console.error(error.message); process.exitCode = 1; });
}

module.exports = { runLlmBenchmark };
