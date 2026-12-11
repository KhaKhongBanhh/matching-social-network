'use strict';

const { performance } = require('node:perf_hooks');
const { rankCandidates } = require('../../server/modules/dating/helpers/matchingRanker');
const { profileText, getSimilarity, rankWithSimilarity } = require('../../server/modules/dating/helpers/bioEmbeddingRanking');
const { seed, suite, loadBenchmark, evaluate, metrics, mean } = require('./evaluate.cjs');
const originalEmbedding = require('./embedding-results.json');

const port = Number(process.env.MATCHING_BIO_QA_PORT ?? 8765);
const model = 'multilingual-e5-small';

function candidateOrder(items) {
  return items.map(entry => entry.candidate.dating_profile_id);
}

async function prepare(viewer, candidates) {
  const rows = candidates.map(candidate => ({
    ...candidate, dating_profile_id: candidate.id, reciprocal_fit: true,
  }));
  const { ranked } = rankCandidates(viewer, rows, { limit: rows.length, seed: `${seed}:${viewer.id}` });
  const texts = ranked.map(({ candidate }) => [candidate.dating_profile_id, profileText(candidate.bio, candidate.interest_tags)])
    .filter(([, text]) => text);
  const start = performance.now();
  const scores = await getSimilarity(profileText(viewer.bio, viewer.interest_tags),
    texts.map(([, text]) => text), { port, timeout: 1000 });
  if (!scores) throw new Error(`Embedding service unavailable for ${viewer.id}`);
  return {
    ranked, similarities: new Map(texts.map(([id], index) => [id, scores[index]])),
    milliseconds: performance.now() - start,
  };
}

async function main() {
  const benchmark = loadBenchmark();
  const development = [];
  for (const [id, query] of benchmark.queries) {
    if (query.split !== 'development') continue;
    development.push({ id, query, ...await prepare(query.viewer, query.candidates) });
  }
  const trials = (suite === 'original' ? [0.25, 0.5, 0.75, 1] : []).map(weight => {
    const rows = development.map(({ ranked, similarities, query }) =>
      metrics(candidateOrder(rankWithSimilarity(ranked, similarities, weight)), query.judgment));
    return {
      weight,
      precision_at_5: mean(rows.map(row => row.precision_at_5)),
      ndcg_at_5: mean(rows.map(row => row.ndcg_at_5)),
    };
  });
  const [best] = trials.slice().sort((a, b) =>
    b.precision_at_5 - a.precision_at_5 || b.ndcg_at_5 - a.ndcg_at_5 || a.weight - b.weight);
  const weight = best?.weight ?? originalEmbedding.weight;
  const prepared = development.slice();
  for (const [id, query] of benchmark.queries) {
    if (query.split === 'check') prepared.push({ id, query, ...await prepare(query.viewer, query.candidates) });
  }
  const rankings = Object.fromEntries(prepared.map(({ id, ranked, similarities }) =>
    [id, candidateOrder(rankWithSimilarity(ranked, similarities, weight))]));
  const input = { model, fixtures_sha256: benchmark.fixturesHash, rankings };
  const latencies = prepared.map(row => ({ viewer: row.id, milliseconds: row.milliseconds }));
  console.log(JSON.stringify({ weight, development_trials: trials, latencies, ...evaluate(benchmark, input) }, null, 2));
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
