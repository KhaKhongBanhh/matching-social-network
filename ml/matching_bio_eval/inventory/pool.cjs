'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { join, resolve } = require('node:path');
const { readFileSync, writeFileSync } = require('node:fs');
const { readJson, loadBenchmark, seed, evaluate } = require('../evaluate.cjs');
const { profileText, rankWithSimilarity, reorderComparable } = require('../../../server/modules/dating/helpers/bioEmbeddingRanking');
const { rankCandidates } = require('../../../server/modules/dating/helpers/matchingRanker');
const { goalCompatibility } = require('../../../server/modules/dating/helpers/datingCatalog');
const { weight } = require('../embedding-results.json');

const extraCount = 5;
const digest = data => createHash('sha256').update(data).digest('hex');
function rankFixture(id, viewer, candidates) {
  const rows = candidates.map(p => ({ ...p, dating_profile_id: p.id, reciprocal_fit: true }));
  return rankCandidates(viewer, rows, { limit: rows.length, seed: `${seed}:${id}` }).ranked;
}
// Include word pairs so that concrete activities such as "cầu lông" carry more evidence.
function terms(text) {
  const words = text.toLocaleLowerCase('vi').normalize('NFC').match(/[\p{L}\p{N}]+/gu) ?? [];
  return new Set([...words, ...words.slice(1).map((word, i) => words[i] + ' ' + word)]);
}
function sources() {
  const files = ['../expanded/fixtures.json', '../fixtures.json', '../retrieval/cases.json']
    .map(file => readJson(join(__dirname, file)));
  const byId = new Map();
  for (const { document } of files) {
    for (const group of document.groups ?? document.cases) {
      for (const { id, bio, dating_goal, interest_tags, reciprocal_fit } of group.candidates) {
        assert.ok(!byId.has(id));
        byId.set(id, { id, bio, dating_goal, interest_tags, reciprocal_fit });
      }
    }
  }
  return { byId, hashes: files.map(file => file.sha256) };
}

function prepare() {
  const { byId, hashes } = sources();
  const base = loadBenchmark('expanded');
  const root = resolve(__dirname, '../../..');
  const work = join(root, '.local-run/matching-embedding');
  const model = join(work, 'model/e5-int8.onnx');
  const modelHash = digest(readFileSync(model));
  assert.equal(modelHash, 'dd476dd0c2514e9b9be83aeb3853fac0763e0bdf4a71645407587d77c48a2d88', 'Unexpected E5 weights');
  const profiles = [...byId.values()].filter(p => p.bio.trim());
  const textOf = p => profileText(p.bio, p.interest_tags);
  const vocabulary = new Map(profiles.map(p => [p.id, terms(textOf(p))]));
  const frequencies = new Map();
  for (const tokens of vocabulary.values()) {
    for (const token of tokens) frequencies.set(token, 1 + (frequencies.get(token) ?? 0));
  }
  const viewers = Object.fromEntries([...base.queries].map(([id, q]) => [id, textOf(q.viewer)]));
  const run = spawnSync(process.env.MATCHING_E5_PYTHON ?? join(root, 'ml/.venv/Scripts/python.exe'),
    ['-B', join(__dirname, 'vectors.py'), model], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
      env: { ...process.env, PYTHONPATH: join(work, 'deps') },
      input: JSON.stringify({ viewers, candidates: profiles.map(textOf) }) });
  if (run.error || run.status !== 0) throw new Error(run.error?.message ?? run.stderr);
  const scores = JSON.parse(run.stdout);
  const baseline = new Map(require('../expanded/embedding-results.json').per_query.map(row => [row.viewer, row.order]));
  const pools = {};
  for (const [id, q] of base.queries) {
    assert.equal(scores[id].length, profiles.length);
    const similarities = new Map(profiles.map((p, i) => [p.id, scores[id][i]]));
    const seen = new Set(q.candidates.map(p => p.bio.trim()));
    const extras = [];
    for (const p of profiles.filter(p => !q.candidateIds.has(p.id) && p.reciprocal_fit !== false &&
      p.dating_goal === q.viewer.dating_goal).sort((a, b) => similarities.get(b.id) - similarities.get(a.id)
        || a.id.localeCompare(b.id))) {
      if (seen.has(p.bio.trim())) continue;
      seen.add(p.bio.trim());
      extras.push(p.id);
      if (extras.length === extraCount) break;
    }
    assert.equal(extras.length, extraCount);
    function orderWith(ids) {
      const candidates = [...q.candidates, ...ids.map(x => byId.get(x))];
      const ranked = rankFixture(id, q.viewer, candidates);
      return rankWithSimilarity(ranked, similarities, weight).map(e => e.candidate.id);
    }
    assert.deepEqual(orderWith([]), baseline.get(id), `Original E5 ranking changed for ${id}`);
    const narrow = { extra: extras.slice().sort(), order: orderWith(extras) };
    const eligible = profiles.filter(p => !seen.has(p.bio.trim()) && p.reciprocal_fit !== false &&
      ['aligned', 'open'].includes(goalCompatibility(q.viewer.dating_goal, p.dating_goal)));
    const tokens = [...terms(textOf(q.viewer))];
    const lexical = new Map(eligible.map(p => [p.id, tokens.filter(t => vocabulary.get(p.id).has(t))
      .reduce((sum, t) => sum + Math.log((profiles.length + 1) / frequencies.get(t)), 0)]));
    function ranks(scores) {
      return new Map(eligible.slice().sort((a, b) => scores.get(b.id) - scores.get(a.id) || a.id.localeCompare(b.id))
        .map((p, i) => [p.id, i + 1]));
    }
    const semanticRank = ranks(similarities);
    const lexicalRank = ranks(lexical);
    const fused = p => 1 / (20 + semanticRank.get(p.id)) + 1 / (20 + lexicalRank.get(p.id));
    for (const p of eligible.sort((a, b) => fused(b) - fused(a) || a.id.localeCompare(b.id))) {
      if (seen.has(p.bio.trim())) continue;
      seen.add(p.bio.trim());
      extras.push(p.id);
      if (extras.length === 2 * extraCount) break;
    }
    assert.equal(extras.length, 2 * extraCount);
    pools[id] = { narrow, extra: extras.slice().sort(), order: orderWith(extras) };
  }
  writeFileSync(join(__dirname, 'pools.json'), JSON.stringify({ hashes, modelHash, weight, pools }, null, 2) + '\n');
}

function loadInventory(base) {
  const { byId, hashes } = sources();
  const frozen = readJson(join(__dirname, 'pools.json'));
  const labels = readJson(join(__dirname, 'extra-labels.json'));
  assert.deepEqual(frozen.document.hashes, hashes);
  assert.equal(frozen.document.weight, weight);
  const queries = new Map();
  assert.deepEqual(Object.keys(labels.document).sort(), [...base.queries.keys()].sort());
  assert.deepEqual(Object.keys(frozen.document.pools).sort(), [...base.queries.keys()].sort());
  for (const [id, q] of base.queries) {
    const { extra, order } = frozen.document.pools[id];
    const judged = labels.document[id];
    assert.deepEqual(Object.keys(judged).sort(), extra);
    assert.ok(Object.values(judged).every(n => [0, 1, 2].includes(n)));
    const candidates = [...q.candidates, ...extra.map(x => byId.get(x))];
    const candidateIds = new Set(candidates.map(c => c.id));
    assert.equal(extra.length, 2 * extraCount);
    assert.equal(candidateIds.size, candidates.length);
    assert.equal(order.length, candidates.length);
    assert.deepEqual(new Set(order), candidateIds);
    queries.set(id, { ...q, candidates, candidateIds, judgment: { ...q.judgment, ...judged } });
  }
  return { queries, fixturesHash: frozen.sha256, labelsHash: digest(base.labelsHash + labels.sha256), splits: ['check'] };
}

// Only the offline variant lets two already compatible goal categories exchange positions.
function compatibleGoalBands(ranked) {
  return ranked.map(e => ['aligned', 'open'].includes(e.features.goalCompatibility)
    ? { ...e, features: { ...e.features, goalCompatibility: 'compatible' } } : e);
}

function limits(benchmark, pools) {
  const total = { positions: benchmark.queries.size * 5, narrow_hits: 0, narrow_ideal: 0, pool_ideal: 0,
    best_with_current_tiers: { 10: 0, 15: 0, 20: 0 }, best_with_compatible_goals: 0 };
  for (const [id, q] of benchmark.queries) {
    const p = pools[id];
    const hits = ids => ids.filter(x => q.judgment[x] === 2).length;
    total.narrow_hits += hits(p.narrow.order.slice(0, 5));
    total.narrow_ideal += Math.min(5, hits(p.narrow.order));
    total.pool_ideal += Math.min(5, hits(p.order));
    const entries = new Map(rankFixture(id, q.viewer, q.candidates).map(e => [e.candidate.id, e]));
    const ranked = p.order.map(x => entries.get(x));
    function bestOrder(entries, width) {
      const ideal = reorderComparable(entries, width, e => !!e.candidate.bio.trim(), group =>
        group.slice().sort((a, b) => q.judgment[b.entry.candidate.id] - q.judgment[a.entry.candidate.id]));
      return hits(ideal.slice(0, 5).map(e => e.candidate.id));
    }
    for (const width of [10, 15, 20]) total.best_with_current_tiers[width] += bestOrder(ranked, width);
    total.best_with_compatible_goals += bestOrder(compatibleGoalBands(ranked), 20);
  }
  return total;
}

if (require.main === module) {
  if (process.argv[2] === '--prepare') prepare();
  else if (process.argv[2] === '--score') {
    const benchmark = loadInventory(loadBenchmark('expanded'));
    const { pools } = readJson(join(__dirname, 'pools.json')).document;
    const rankings = Object.fromEntries(Object.entries(pools).map(([id, p]) => [id, p.order]));
    const report = evaluate(benchmark, { model: 'multilingual-e5-small', fixtures_sha256: benchmark.fixturesHash, rankings });
    const ceilings = limits(benchmark, pools);
    writeFileSync(join(__dirname, 'embedding-results.json'), JSON.stringify({ weight, ...report, ceilings }, null, 2) + '\n');
    console.log(report.splits.check, ceilings);
  } else throw new Error('Choose --prepare or --score');
}
module.exports = { sources, loadInventory, compatibleGoalBands, terms, rankFixture };
