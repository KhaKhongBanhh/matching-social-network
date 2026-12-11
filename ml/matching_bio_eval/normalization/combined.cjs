'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { join, resolve } = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');
const { readJson } = require('../evaluate.cjs');
const { rankFixture } = require('../inventory/pool.cjs');
const { datingCatalogPatch } = require('../../../server/modules/dating/helpers/datingCatalog');
const { profileText, rankWithSimilarity } = require('../../../server/modules/dating/helpers/bioEmbeddingRanking');
const { maxBatch, canRetryBioInterestBatch, normalizeBioInterests, withNormalizedSharedInterests } =
  require('../../../server/modules/dating/helpers/bioInterestNormalization');
const { rankBySharedInterests } = require('../../../server/modules/dating/helpers/sharedInterestRanking');
const { createGeminiRequest, model } = require('../../../server/modules/dating/helpers/bioGeminiRequest');

const root = resolve(__dirname, '../../..');
const fixturesPath = join(__dirname, 'combined-fixtures.json');
const labelsPath = join(root, '.local-run/matching-gemini/combined-review-labels.json');
const geminiTimeout = 2500;
const topSize = 5;
const initialCandidateCount = maxBatch - 1;

function loadFixtures() {
  const { document, sha256 } = readJson(fixturesPath);
  assert.equal(new Set(document.queries.map(query => query.id)).size, document.queries.length);
  const queries = document.queries.map(query => {
    assert.ok(query.candidates.length >= topSize);
    assert.equal(new Set(query.candidates.map(profile => profile.id)).size, query.candidates.length);
    assert.ok(!query.candidates.some(profile => profile.id === query.id));
    function profileWithGoal(profile) {
      assert.ok(profile.bio.trim() && profile.bio.length <= 1000);
      return { ...profile, ...datingCatalogPatch({ ...profile, dating_goal: 'get_to_know' }) };
    }
    return {
      id: query.id,
      viewer: profileWithGoal({ ...query.viewer, id: query.id }),
      candidates: query.candidates.map(profileWithGoal),
    };
  });
  return { queries, fixturesHash: sha256 };
}

function validateLabels(queries, labels) {
  assert.deepEqual(Object.keys(labels).sort(), queries.map(query => query.id).sort());
  for (const { id, candidates, viewer } of queries) {
    assert.deepEqual(Object.keys(labels[id]).sort(), candidates.map(profile => profile.id).sort());
    assert.ok(Object.values(labels[id]).every(n => Number.isInteger(n) && n >= 0 && n <= 3),
      `Expected a count from 0 to 3 for each candidate of ${viewer.name}`);
  }
}

function getE5Scores(queries) {
  const embeddingRoot = join(root, '.local-run/matching-embedding');
  const text = profile => profileText(profile.bio, profile.interest_tags);
  const candidates = queries.flatMap(query => query.candidates.map(text));
  const python = spawnSync(process.env.MATCHING_E5_PYTHON ?? join(root, 'ml/.venv/Scripts/python.exe'),
    ['-B', join(__dirname, '../inventory/vectors.py'), join(embeddingRoot, 'model/e5-int8.onnx')], {
      input: JSON.stringify({
        viewers: Object.fromEntries(queries.map(({ id, viewer }) => [id, text(viewer)])),
        candidates,
      }),
      encoding: 'utf8',
      env: { ...process.env, PYTHONPATH: join(embeddingRoot, 'deps') },
    });
  if (python.error || python.status !== 0) throw new Error(python.error?.message ?? python.stderr);
  const scores = JSON.parse(python.stdout);
  let offset = 0;
  return new Map(queries.map(({ id, candidates: cohort }) => {
    assert.equal(scores[id].length, candidates.length);
    const batch = cohort.map((profile, index) => {
      const value = scores[id][offset + index];
      assert.ok(Number.isFinite(value) && value >= -1 && value <= 1);
      return [profile.id, value];
    });
    offset += cohort.length;
    return [id, new Map(batch)];
  }));
}

function score(ranked, labels) {
  const order = ranked.map(({ candidate }) => candidate.id);
  const counts = order.map(id => labels[id]);
  const top = counts.slice(0, topSize);
  const ideal = Object.values(labels).sort((a, b) => b - a).slice(0, topSize);
  const dcg = values => values.reduce((sum, value, i) => sum + value / Math.log2(i + 2), 0);
  let inversions = 0;
  for (const [i, count] of counts.entries()) {
    inversions += counts.slice(i + 1).filter(later => later > count).length;
  }
  return { order, hits: top.filter(n => n > 0).length, inversions,
    ndcg_at_5: dcg(ideal) > 0 ? dcg(top) / dcg(ideal) : null };
}

async function evaluate({ request, stats = () => ({}), interval = 0,
  candidateCount = initialCandidateCount, retryFailedBatch = false, labels = readJson(labelsPath) } = {}) {
  assert.ok([initialCandidateCount, 7].includes(candidateCount), 'Choose 5 or 7 candidates.');
  const { queries, fixturesHash } = loadFixtures();
  assert.ok(queries.every(query => query.candidates.length >= candidateCount));
  const { document, sha256: labelsHash } = labels;
  assert.equal(document.fixtures_sha256, fixturesHash, 'Ratings must match the study fixtures.');
  validateLabels(queries, document.counts);
  const e5Scores = getE5Scores(queries);
  const perQuery = [];
  let sentBatch = false;
  async function attemptBatch(profiles) {
    if (sentBatch && interval) await delay(interval);
    sentBatch = true;
    let failure;
    const tags = await normalizeBioInterests(profiles, {
      request, timeout: geminiTimeout, onStatus: value => { failure = value.error; },
    });
    return { tags, status: { profiles: profiles.length, valid: !!tags, failure, ...stats() } };
  }

  async function normalizeBatch(profiles) {
    const first = await attemptBatch(profiles);
    const { status } = first;
    const retryable = !first.tags && canRetryBioInterestBatch(status);
    const result = retryFailedBatch && retryable ? await attemptBatch(profiles) : first;
    return {
      firstTags: first.tags,
      tags: result.tags,
      status: { ...result.status, attempts: result === first ? [status] : [status, result.status] },
    };
  }

  const byId = (a, b) => a.id.localeCompare(b.id);
  for (const { id, viewer, candidates } of queries) {
    const humanCounts = document.counts[id];
    const ranked = rankFixture(id, viewer, candidates);
    const e5 = rankWithSimilarity(ranked, e5Scores.get(id), 1);
    const shortlist = e5.slice(0, candidateCount).map(({ candidate }) => candidate);
    const batches = [];
    let normalized;
    let firstAttemptTags;
    if (request) {
      const first = await normalizeBatch([viewer, ...shortlist.slice(0, initialCandidateCount).sort(byId)]);
      batches.push(first.status);
      normalized = first.tags;
      firstAttemptTags = first.firstTags;
      const extra = shortlist.slice(initialCandidateCount).sort(byId);
      if (normalized && extra.length) {
        const second = await normalizeBatch(extra);
        batches.push(second.status);
        if (second.tags) normalized = new Map([...normalized, ...second.tags]);
        if (firstAttemptTags && second.firstTags) {
          firstAttemptTags = new Map([...firstAttemptTags, ...second.firstTags]);
        }
      }
    }
    const covered = normalized ? normalized.size - 1 : 0;
    if (request) console.error(`${id}: ${covered ? `Gemini ${covered}/${candidateCount} candidates` : 'E5 fallback'}`);
    const refine = tags => tags ? rankBySharedInterests(withNormalizedSharedInterests(viewer, e5, tags)) : e5;
    const shortlistIds = new Set(shortlist.map(candidate => candidate.id));
    const relevant = Object.keys(humanCounts).filter(candidateId => humanCounts[candidateId] > 0);
    perQuery.push({
      id,
      top5_ceiling: Math.min(topSize, relevant.length),
      shortlist: [...shortlistIds],
      relevant_outside_shortlist: relevant.filter(candidateId => !shortlistIds.has(candidateId)),
      tags: score(rankBySharedInterests(ranked), humanCounts),
      e5: score(e5, humanCounts),
      ...(request && {
        combined: score(refine(normalized), humanCounts),
        ...(retryFailedBatch && { combined_first_attempt: score(refine(firstAttemptTags), humanCounts) }),
        gemini: { ...batches[0], applied: !!normalized, normalized_candidates: covered,
          first_attempt_candidates: firstAttemptTags ? firstAttemptTags.size - 1 : 0, batches },
      }),
    });
  }

  const positions = queries.length * topSize;
  const sum = values => values.reduce((a, b) => a + b, 0);
  const methods = request ? ['tags', 'e5', 'combined'] : ['tags', 'e5'];
  if (request && retryFailedBatch) methods.push('combined_first_attempt');
  const batches = perQuery.flatMap(query => query.gemini?.batches ?? []);
  const networkRetries = batches.filter(batch =>
    batch.attempts.length > 1 && batch.attempts[0].error === 'network_error');
  const summary = Object.fromEntries(methods.map(method => {
    const scores = perQuery.map(query => query[method]);
    const hits = sum(scores.map(result => result.hits));
    const ndcg = scores.map(result => result.ndcg_at_5).filter(value => value !== null);
    return [method, { hits, precision_at_5: hits / positions,
      ndcg_at_5: ndcg.length ? sum(ndcg) / ndcg.length : null,
      inversions: sum(scores.map(result => result.inversions)) }];
  }));
  return {
    fixtures_sha256: fixturesHash, labels_sha256: labelsHash, positions,
    candidate_count: candidateCount,
    retry_failed_batch: retryFailedBatch,
    ceiling_hits: sum(perQuery.map(query => query.top5_ceiling)),
    gemini_model: request ? model : null,
    gemini_applied: perQuery.filter(query => query.gemini?.applied).length,
    gemini_complete: perQuery.filter(query => query.gemini?.normalized_candidates === candidateCount).length,
    ...(request && {
      gemini_e5_fallback: perQuery.filter(query => !query.gemini.applied).length,
      gemini_first_attempt_e5_fallback: perQuery.filter(query => query.gemini.first_attempt_candidates === 0).length,
      gemini_first_attempt_complete: perQuery.filter(query => query.gemini.first_attempt_candidates === candidateCount).length,
      gemini_requests: sum(batches.map(batch => batch.attempts.length)),
      gemini_network_retries: networkRetries.length,
      gemini_network_recoveries: networkRetries.filter(batch => batch.valid).length,
    }),
    relevant_outside_shortlist: sum(perQuery.map(query => query.relevant_outside_shortlist.length)),
    summary,
    per_query: perQuery,
  };
}

async function main() {
  const candidateArg = process.argv.indexOf('--candidates');
  const candidateCount = candidateArg < 0 ? initialCandidateCount : Number(process.argv[candidateArg + 1]);
  if (process.argv.includes('--prepare')) {
    const { queries, fixturesHash } = loadFixtures();
    const e5 = getE5Scores(queries);
    assert.equal(e5.size, queries.length);
    console.log(JSON.stringify({ fixtures_sha256: fixturesHash, queries: e5.size,
      pairs: queries.reduce((count, query) => count + query.candidates.length, 0) }));
    return;
  }
  if (!process.argv.includes('--live')) {
    console.log(JSON.stringify(await evaluate({ candidateCount }), null, 2));
    return;
  }
  const key = process.env.MATCHING_GEMINI_QA_KEY?.trim();
  if (!key) throw new Error('Run normalization/run.ps1 -Combined to enter the Gemini key privately.');
  const gateway = createGeminiRequest({ key, timeout: geminiTimeout, maxOutputTokens: 1800 });
  console.log(JSON.stringify(await evaluate({
    request: gateway.send, stats: gateway.stats, interval: 13000, candidateCount,
    retryFailedBatch: process.argv.includes('--retry-failed-batch'),
  }), null, 2));
}

if (require.main === module) main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});

module.exports = { evaluate };
