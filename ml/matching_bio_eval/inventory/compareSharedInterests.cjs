'use strict';

const assert = require('node:assert/strict');
const { basename, join } = require('node:path');
const { readJson, loadBenchmark } = require('../evaluate.cjs');
const { rankFixture } = require('./pool.cjs');
const { rankBySharedInterests } = require('../../../server/modules/dating/helpers/sharedInterestRanking');
const { withNormalizedSharedInterests, normalizeBioInterests, maxBatch } =
  require('../../../server/modules/dating/helpers/bioInterestNormalization');
const { createGeminiRequest, model } = require('../../../server/modules/dating/helpers/bioGeminiRequest');
const { datingCatalog } = require('../../../server/modules/dating/helpers/datingCatalog');

const reportDir = join(__dirname, '../../../.local-run/matching-gemini');
const referencePath = join(reportDir, 'report-inventory-evidence-20261209-134734.json');
const k = 5;

async function extract(queries, gateway) {
  const profiles = new Map();
  for (const { viewer, candidates } of queries.values()) {
    for (const p of [viewer, ...candidates]) {
      if (profiles.has(p.id)) assert.equal(profiles.get(p.id).bio, p.bio);
      if (p.bio.trim()) profiles.set(p.id, { id: p.id, bio: p.bio });
    }
  }
  const rows = [...profiles.values()];
  const normalized = new Map();
  const calls = [];
  for (let i = 0; i < rows.length; i += maxBatch) {
    const batch = rows.slice(i, i + maxBatch);
    let diagnostic;
    const result = await normalizeBioInterests(batch, {
      request: gateway.send, onStatus: value => { diagnostic = value.error; },
    });
    if (result) for (const [id, value] of result) normalized.set(id, value);
    const { http_status } = gateway.stats() ?? {};
    calls.push({ ids: batch.map(p => p.id), valid: !!result, http_status, diagnostic });
    console.error(`Batch ${calls.length}/${Math.ceil(rows.length / maxBatch)}: ${result ? 'valid' : 'declared tags fallback'} (HTTP ${http_status ?? 'unknown'})`);
    if (http_status >= 400 && http_status < 500) break;
  }
  return { normalized, coverage: { eligible_profiles: rows.length, valid_profiles: normalized.size, calls } };
}

function measure(order, shared) {
  const top = order.slice(0, k).map(id => ({ id, shared: shared.get(id) }));
  const dcg = counts => counts.reduce((sum, count, index) => sum + count / Math.log2(index + 2), 0);
  const ideal = dcg([...shared.values()].map(tags => tags.length).sort((a, b) => b - a).slice(0, k));
  return { top, hits: top.filter(p => p.shared.length > 0).length,
    ndcg_at_5: ideal ? dcg(top.map(p => p.shared.length)) / ideal : 0,
    shared_count: top.reduce((sum, p) => sum + p.shared.length, 0) };
}

async function compare({ gateway, reference = referencePath } = {}) {
  const benchmark = loadBenchmark('inventory');
  const gold = readJson(join(__dirname, 'shared-interest-labels.json'));
  const old = readJson(reference);
  assert.equal(gold.document.fixtures_sha256, benchmark.fixturesHash);
  assert.equal(old.document.fixtures_sha256, benchmark.fixturesHash);
  const queryIds = [...benchmark.queries.keys()].sort();
  assert.deepEqual(Object.keys(gold.document.shared_by_query).sort(), queryIds);
  assert.deepEqual(old.document.per_query.map(r => r.viewer).sort(), queryIds);
  const tags = new Set(datingCatalog.interest_groups.flatMap(g => g.tags.map(t => t.id)));
  const extraction = gateway ? await extract(benchmark.queries, gateway) : null;
  const per_query = old.document.per_query.map(({ viewer: id, order }) => {
    const q = benchmark.queries.get(id);
    assert.deepEqual(order.slice().sort(), [...q.candidateIds].sort());
    const entries = new Map(rankFixture(id, q.viewer, q.candidates).map(e => [e.candidate.id, e]));
    const oldOrder = order.map(cid => entries.get(cid));
    function rerank(normalized) {
      return rankBySharedInterests(withNormalizedSharedInterests(q.viewer, oldOrder, normalized)).map(e => e.candidate.id);
    }
    const declaredOrder = rerank();
    const semanticOrder = extraction && rerank(extraction.normalized);
    // Labels are used only to score completed orders. Keep the fallback query in the reference.
    const shared = new Map(order.map(cid => [cid, []]));
    for (const [tag, ids] of Object.entries(gold.document.shared_by_query[id])) {
      assert.ok(tags.has(tag));
      assert.equal(new Set(ids).size, ids.length);
      for (const cid of ids) {
        assert.ok(shared.has(cid));
        shared.get(cid).push(tag);
      }
    }
    return { viewer: id, pairs: order.length, ceiling_hits: Math.min(k, [...shared.values()].filter(v => v.length).length),
      old: measure(order, shared), declared: measure(declaredOrder, shared),
      ...(semanticOrder && { normalized: measure(semanticOrder, shared) }) };
  });
  const slots = per_query.length * k;
  function totals(key) {
    const hits = per_query.reduce((sum, q) => sum + q[key].hits, 0);
    return { hits, precision_at_5: hits / slots,
      ndcg_at_5: per_query.reduce((sum, q) => sum + q[key].ndcg_at_5, 0) / per_query.length,
      shared_interests_in_top5: per_query.reduce((sum, q) => sum + q[key].shared_count, 0),
      improved_queries: per_query.filter(q => q[key].hits > q.old.hits).length,
      tied_queries: per_query.filter(q => q[key].hits === q.old.hits).length,
      worse_queries: per_query.filter(q => q[key].hits < q.old.hits).length };
  }
  return { reference: basename(reference), reference_sha256: old.sha256, labels_sha256: gold.sha256,
    fixtures_sha256: benchmark.fixturesHash, rubric: gold.document.rubric,
    extraction: extraction && { model, ...extraction.coverage },
    summary: { queries: per_query.length, slots, pairs: per_query.reduce((s, q) => s + q.pairs, 0),
      ceiling_hits: per_query.reduce((s, q) => s + q.ceiling_hits, 0),
      old: totals('old'), declared: totals('declared'), ...(extraction && { normalized: totals('normalized') }) }, per_query };
}

if (require.main === module) {
  const live = process.argv.includes('--live');
  const key = process.env.MATCHING_GEMINI_QA_KEY;
  if (live && !key) throw new Error('Run normalization/run.ps1 -Inventory to enter the key privately.');
  const gateway = live ? createGeminiRequest({ key, interval: 13000, timeout: 20000, maxOutputTokens: 1800 }) : undefined;
  compare({ gateway }).then(report => console.log(JSON.stringify(report, null, 2))).catch(e => {
    console.error(e.message);
    process.exitCode = 1;
  });
}

module.exports = { compare };
