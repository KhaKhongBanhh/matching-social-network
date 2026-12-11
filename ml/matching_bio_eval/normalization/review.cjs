'use strict';

const assert = require('node:assert/strict');
const { join } = require('node:path');
const { readJson } = require('../evaluate.cjs');
const { rankFixture } = require('../inventory/pool.cjs');
const { rankBySharedInterests } = require('../../../server/modules/dating/helpers/sharedInterestRanking');
const { normalizeBioInterests, withNormalizedSharedInterests, maxBatch } =
  require('../../../server/modules/dating/helpers/bioInterestNormalization');
const { createGeminiRequest, model } = require('../../../server/modules/dating/helpers/bioGeminiRequest');

async function run({ reviewSet = 1, request, stats = () => undefined } = {}) {
  assert.ok([1, 2].includes(reviewSet), 'Review set must be 1 or 2.');
  const input = readJson(join(__dirname, `../../../.local-run/matching-gemini/top5-review-v${reviewSet}.json`));
  const { queries } = input.document;
  const profiles = new Map();
  for (const q of queries) {
    assert.deepEqual(Object.keys(q.human_shared_counts).sort(), q.candidates.map(p => p.id).sort());
    assert.ok(Object.values(q.human_shared_counts).every(count => Number.isInteger(count) && count >= 0));
    for (const p of [q.viewer, ...q.candidates]) {
      if (profiles.has(p.id)) assert.equal(profiles.get(p.id).bio, p.bio);
      profiles.set(p.id, { id: p.id, bio: p.bio });
    }
  }
  const rows = request ? [...profiles.values()] : [];
  const normalized = new Map();
  const calls = [];
  for (let start = 0; start < rows.length; start += maxBatch) {
    const batch = rows.slice(start, start + maxBatch);
    let diagnostic;
    const result = await normalizeBioInterests(batch, {
      request, onStatus: value => { diagnostic = value.error; },
    });
    if (result) for (const [id, value] of result) normalized.set(id, value);
    const call = { ids: batch.map(p => p.id), valid: !!result, diagnostic, ...stats() };
    calls.push(call);
    console.error(`Batch ${calls.length}: ${result ? 'valid' : 'declared tags fallback'}`);
    if (!result) console.error(JSON.stringify(call));
    if (call.http_status >= 400 && call.http_status < 500) break;
  }
  function score(ranked, labels) {
    const order = ranked.map(e => ({
      id: e.candidate.id, name: e.candidate.name,
      shared_interests: e.features.normalizedSharedTags ?? e.features.sharedTags,
      human_count: labels[e.candidate.id],
    }));
    let inversions = 0;
    for (let i = 0; i < order.length; i++) {
      for (let j = i + 1; j < order.length; j++) {
        if (order[i].human_count < order[j].human_count) inversions++;
      }
    }
    return { order, hits: order.slice(0, 5).filter(p => p.human_count > 0).length,
      positions: Math.min(5, order.length), inversions,
      matching_counts: order.filter(p => p.shared_interests.length === p.human_count).length };
  }
  const per_query = queries.map(q => {
    const viewer = { ...q.viewer, dating_goal: 'get_to_know' };
    const candidates = q.candidates.map(p => ({ ...p, dating_goal: 'get_to_know' }));
    const ranked = rankFixture(q.id, viewer, candidates);
    const before = rankBySharedInterests(ranked);
    const result = { id: q.id, corrections: q.corrections ?? [],
      declared: score(before, q.human_shared_counts) };
    if (request) {
      const after = rankBySharedInterests(withNormalizedSharedInterests(viewer, ranked, normalized));
      result.normalized = score(after, q.human_shared_counts);
      result.all_bios_normalized = [q.viewer, ...q.candidates].every(p => normalized.has(p.id));
    }
    return result;
  });
  function total(method) {
    const hits = per_query.reduce((sum, q) => sum + q[method].hits, 0);
    const positions = per_query.reduce((sum, q) => sum + q[method].positions, 0);
    return { hits, positions, precision_at_5: hits / positions };
  }
  return { review_set: reviewSet, model: request ? model : null, input_sha256: input.sha256, calls,
    coverage: { profiles: profiles.size, valid_profiles: normalized.size },
    extracted: Object.fromEntries(normalized),
    summary: { declared: total('declared'), ...(request && { normalized: total('normalized') }) },
    per_query };
}

if (require.main === module) {
  const key = process.env.MATCHING_GEMINI_QA_KEY?.trim();
  if (!key) throw new Error('Run normalization/run.ps1 -Review to enter the key privately.');
  const gateway = createGeminiRequest({ key, interval: 13000, timeout: 20000, maxOutputTokens: 1800 });
  const reviewSet = Number(process.argv[2] ?? 1);
  run({ reviewSet, request: gateway.send, stats: gateway.stats }).then(r => console.log(JSON.stringify(r, null, 2))).catch(e => {
    console.error(e.message);
    process.exitCode = 1;
  });
}

module.exports = { run };
