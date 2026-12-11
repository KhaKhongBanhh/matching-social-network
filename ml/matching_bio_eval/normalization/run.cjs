'use strict';

const assert = require('node:assert/strict');
const { join } = require('node:path');
const { readJson } = require('../evaluate.cjs');
const { createGeminiRequest, model } = require('../../../server/modules/dating/helpers/bioGeminiRequest');
const { normalizeBioInterests, withNormalizedSharedInterests, maxBatch } =
  require('../../../server/modules/dating/helpers/bioInterestNormalization');
const { rankCandidates } = require('../../../server/modules/dating/helpers/matchingRanker');
const { rankBySharedInterests } = require('../../../server/modules/dating/helpers/sharedInterestRanking');
const { datingCatalog } = require('../../../server/modules/dating/helpers/datingCatalog');

async function run({ request, stats = () => undefined } = {}) {
  const { document, sha256 } = readJson(join(__dirname, 'cases.json'));
  assert.equal(document.version, 1);
  const profiles = document.cases;
  assert.equal(new Set(profiles.map(p => p.id)).size, profiles.length);
  const tagIds = new Set(datingCatalog.interest_groups.flatMap(g => g.tags.map(t => t.id)));
  for (const p of profiles) assert.ok(p.expected.every(t => tagIds.has(t)));
  const normalized = new Map();
  const calls = [];
  for (let start = 0; start < profiles.length; start += maxBatch) {
    // Only bio and anonymous fixture IDs reach the model. Expected tags stay local.
    const batch = profiles.slice(start, start + maxBatch).map(({ id, bio }) => ({ id, bio }));
    let diagnostic;
    const result = await normalizeBioInterests(batch, { request, onStatus: status => { diagnostic = status; } });
    calls.push({ profiles: batch.map(p => p.id), valid: !!result, ...diagnostic, ...stats() });
    if (result) for (const [id, value] of result) normalized.set(id, value);
    console.error(`Batch ${calls.length}: ${result ? 'valid' : 'fallback to declared tags'}`);
    const call = calls.at(-1);
    if (!result) console.error(JSON.stringify({ error: call.error, http_status: call.http_status,
      provider_error: call.provider_error, provider_message: call.provider_message }));
    if (call.http_status >= 400 && call.http_status < 500) break;
  }
  const per_profile = profiles.map(p => {
    const result = normalized.get(p.id);
    const predicted = result?.interests.map(t => t.tag) ?? [];
    const truePositive = predicted.filter(t => p.expected.includes(t)).length;
    return { id: p.id, bio: p.bio, expected: p.expected, predicted,
      status: result ? 'model' : 'fallback',
      evidence: result?.interests ?? [],
      true_positive: truePositive, false_positive: predicted.length - truePositive,
      false_negative: p.expected.length - truePositive,
      exact: result ? [...predicted].sort().join() === [...p.expected].sort().join() : null };
  });
  const valid = per_profile.filter(p => p.status === 'model');
  const sums = key => valid.reduce((n, p) => n + p[key], 0);
  const tp = sums('true_positive'), fp = sums('false_positive'), fn = sums('false_negative');
  const fixture = id => ({ ...profiles.find(p => p.id === id), dating_goal: 'get_to_know', interest_tags: [] });
  const viewer = fixture('bio-01');
  const candidates = ['bio-04', 'bio-05', 'bio-03', 'bio-02'].map(id => ({
    ...fixture(id), dating_profile_id: id, reciprocal_fit: true,
  }));
  const { ranked } = rankCandidates(viewer, candidates, { limit: candidates.length, seed: 'bio-normalization-v1' });
  const order = rankBySharedInterests(withNormalizedSharedInterests(viewer, ranked, normalized));
  return { model, normalization_version: 2, cases_sha256: sha256, calls,
    summary: { profiles: profiles.length, valid_profiles: normalized.size,
      tag_precision: tp + fp ? tp / (tp + fp) : null,
      tag_recall: tp + fn ? tp / (tp + fn) : null,
      exact_profiles: valid.filter(p => p.exact).length },
    per_profile, ranking_example: ['bio-01', ...candidates.map(p => p.id)].every(id => normalized.has(id))
      ? order.map(e => ({
      id: e.candidate.id, bio: e.candidate.bio, shared_interests: e.features.normalizedSharedTags,
    })) : null,
  };
}

if (require.main === module) {
  const key = process.env.MATCHING_GEMINI_QA_KEY?.trim();
  if (!key) { console.error('Run normalization/run.ps1 to enter the API key privately.'); process.exitCode = 1; }
  else {
    const gemini = createGeminiRequest({ key, interval: 13000, timeout: 20000, maxOutputTokens: 1800 });
    run({ request: gemini.send, stats: gemini.stats })
      .then(r => console.log(JSON.stringify(r, null, 2)))
      .catch(error => { console.error(error.message); process.exitCode = 1; });
  }
}
module.exports = { run };
