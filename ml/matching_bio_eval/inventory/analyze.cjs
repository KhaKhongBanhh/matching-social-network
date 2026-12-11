'use strict';

const assert = require('node:assert/strict');
const { readJson, loadBenchmark, evaluate } = require('../evaluate.cjs');
const { terms, sources, rankFixture, compatibleGoalBands } = require('./pool.cjs');
const { reorderComparable } = require('../../../server/modules/dating/helpers/bioEmbeddingRanking');

function checkedReport(path, benchmark) {
  const report = readJson(path).document;
  assert.equal(report.fixtures_sha256, benchmark.fixturesHash, 'Candidate pool changed');
  assert.equal(report.labels_sha256, benchmark.labelsHash, 'Labels changed');
  const rankings = Object.fromEntries(report.per_query.map(r => [r.viewer, r.order]));
  const scored = evaluate(benchmark, { ...report, rankings });
  assert.deepEqual(scored.splits, report.splits);
  return { ...scored, calls: report.calls };
}

function lexicalScorer(profiles) {
  const df = new Map();
  for (const profile of profiles.values()) {
    for (const t of terms(profile.bio)) df.set(t, (df.get(t) ?? 0) + 1);
  }
  return (viewer, candidate) => {
    const query = terms(viewer.bio);
    const doc = terms(candidate.bio);
    let overlap = 0;
    for (const t of query) {
      if (doc.has(t)) overlap += Math.log((profiles.size + 1) / (1 + df.get(t)));
    }
    return overlap / Math.sqrt(Math.max(1, doc.size));
  };
}

function replayLexical(benchmark, live) {
  const score = lexicalScorer(sources().byId);
  const rankings = {};
  const calls = new Map(live.calls.map(c => [c.viewer, c.status]));
  for (const { viewer: id, order } of live.per_query) {
    if (calls.get(id) !== 'llm') { rankings[id] = order; continue; }
    const q = benchmark.queries.get(id);
    const entries = new Map(compatibleGoalBands(rankFixture(id, q.viewer, q.candidates)).map(e => [e.candidate.id, e]));
    const ranked = order.map(x => entries.get(x));
    const revised = reorderComparable(ranked, 20, e => !!e.candidate.bio.trim(), group => {
      const scores = new Map(group.map(item => [item, score(q.viewer, item.entry.candidate)]));
      const lexical = group.slice().sort((a, b) => scores.get(b) - scores.get(a));
      const fused = new Map(group.map((item, i) => [item, 2 / (11 + i) + 1 / (11 + lexical.indexOf(item))]));
      return group.slice().sort((a, b) => fused.get(b) - fused.get(a));
    });
    rankings[id] = revised.map(e => e.candidate.id);
  }
  return evaluate(benchmark, { model: 'Gemini + lexical replay', fixtures_sha256: benchmark.fixturesHash, rankings });
}

function summary(benchmark, before, after) {
  const previous = new Map(before.per_query.map(r => [r.viewer, r]));
  const result = { queries: after.per_query.length, hits: 0, ideal_hits: 0, at_ceiling: 0,
    improved: 0, tied: 0, worse: 0, precision_at_5: after.splits.check.precision_at_5,
    ndcg_at_5: after.splits.check.ndcg_at_5, shortfalls: [] };
  for (const row of after.per_query) {
    const q = benchmark.queries.get(row.viewer);
    const ideal = Math.min(5, Object.values(q.judgment).filter(n => n === 2).length);
    const hits = Math.round(5 * row.precision_at_5);
    result.hits += hits;
    result.ideal_hits += ideal;
    if (hits === ideal) result.at_ceiling++;
    else result.shortfalls.push({ viewer: row.viewer, hits, ideal });
    const delta = hits - Math.round(5 * previous.get(row.viewer).precision_at_5);
    if (delta > 0) result.improved++;
    else if (delta < 0) result.worse++;
    else result.tied++;
  }
  return result;
}

if (require.main === module) {
  const [beforePath, afterPath] = process.argv.slice(2);
  const b = loadBenchmark('inventory');
  const before = checkedReport(beforePath, b);
  const after = afterPath ? checkedReport(afterPath, b) : replayLexical(b, before);
  console.log(JSON.stringify({ baseline: summary(b, before, before), compared_model: after.model,
    comparison: summary(b, before, after) }, null, 2));
}
