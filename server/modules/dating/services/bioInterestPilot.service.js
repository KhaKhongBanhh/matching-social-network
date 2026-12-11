'use strict';

const { createHash } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { models, sequelize } = require('../../../utils/modelRegistry');
const { lockPeople } = require('../../ai_data/services/behavioralEvents.service');
const { bioEmbeddingEnabled, bioInterestConsentAvailable, candidateWindow, demoUser } = require('../helpers/bioEmbeddingRanking');
const { createGeminiRequest } = require('../helpers/bioGeminiRequest');
const { bioHash, canRetryBioInterestBatch, normalizeBioInterests, withNormalizedSharedInterests, maxBatch } =
  require('../helpers/bioInterestNormalization');
const { rankBySharedInterests } = require('../helpers/sharedInterestRanking');
const { localEmbeddingEnabled } = require('./bioEmbeddingQA.service');

const scope = 'dating_bio_gemini';
const standardGeminiTimeoutMs = 2500;
const previewGeminiTimeoutMs = 5000;
const cacheLifetime = 5 * 60_000;
const retryDelay = 15_000;
const firstBatchSize = maxBatch - 1;
const combinedCandidateLimit = 7;
// The QA gate selects only one fixture viewer per process.
let pending = false;
let cached;

function bioInterestPilotEnabled(userId, env = process.env) {
  return bioInterestConsentAvailable(userId, env) && bioEmbeddingEnabled(userId, env);
}

async function consentedUsers(userIds, transaction) {
  const grants = await models.MatchingConsent.findAll({
    attributes: ['user_id', 'epoch'], where: { user_id: userIds, scope, granted: true }, transaction, raw: true,
  });
  return new Map(grants.map(grant => [grant.user_id, grant.epoch]));
}

function canNormalize(bio) {
  return typeof bio === 'string' && bio.length <= 1000 && bio.trim().length > 0;
}

async function loadSources(viewer, window, loadEligibleBios, limit, transaction) {
  const viewerId = viewer.user_id;
  const grants = await consentedUsers([viewerId, ...window.map(candidate => candidate.user_id)], transaction);
  if (!grants.has(viewerId)) return null;
  const consented = window.filter(candidate => grants.has(candidate.user_id));
  if (!consented.length) return null;

  const [currentViewer, eligibleRows] = await Promise.all([
    models.DatingProfile.findOne({
      attributes: ['bio'], where: { dating_profile_id: viewer.dating_profile_id, user_id: viewerId, is_active: true },
      transaction, raw: true,
    }),
    loadEligibleBios(consented.map(candidate => candidate.dating_profile_id), transaction),
  ]);
  if (!currentViewer) return null;
  const rowsById = new Map(eligibleRows.filter(row => demoUser.test(row.user_id)
    && grants.has(row.user_id) && canNormalize(row.bio)).map(row => [row.dating_profile_id, row]));
  const eligible = consented.map(candidate => rowsById.get(candidate.dating_profile_id)).filter(Boolean).slice(0, limit);
  if (!eligible.length) return null;
  const bios = new Map(eligible.map(row => [row.dating_profile_id, row.bio]));
  const byId = (a, b) => a.dating_profile_id.localeCompare(b.dating_profile_id);
  const groups = [eligible.slice(0, firstBatchSize).sort(byId), eligible.slice(firstBatchSize).sort(byId)];
  const batches = groups.map(rows => rows.map(row => ({ id: row.dating_profile_id, bio: row.bio })));
  const viewerBio = currentViewer.bio;
  if (canNormalize(viewerBio)) batches[0].unshift({ id: viewerId, bio: viewerBio });
  const identity = [[viewerId, grants.get(viewerId), bioHash(viewerBio ?? '')],
    ...groups.map(rows => rows.map(row => [row.dating_profile_id, row.user_id, grants.get(row.user_id), bioHash(row.bio)]))];
  return { key: createHash('sha256').update(JSON.stringify(identity)).digest('hex'), batches, eligible, bios, viewerBio };
}

async function refreshInBackground(viewer, initial, loadEligibleBios, apiKey, limit, env) {
  let normalized = null;
  let complete = false;
  const previewMode = env.MATCHING_PREVIEW_GEMINI_LIVE;
  const previewAttempts = previewMode === '0' || previewMode === '1' ? [] : null;
  const timeout = previewAttempts ? previewGeminiTimeoutMs : standardGeminiTimeoutMs;
  const gateway = createGeminiRequest({ key: apiKey, timeout, maxOutputTokens: 1800 });
  const interval = previewMode === '1' ? 13_000 : 0;
  const retryEnabled = limit === combinedCandidateLimit;
  let nextRequestAt = 0;
  async function attempt(batch) {
    const wait = nextRequestAt - Date.now();
    if (wait > 0) await delay(wait);
    return sequelize.transaction(async transaction => {
      // Recheck eligibility and consent before every send, including retries.
      await lockPeople([viewer.user_id, ...initial.eligible.map(p => p.user_id)], transaction);
      const current = await loadSources(viewer, initial.eligible, loadEligibleBios, limit, transaction);
      if (current?.key !== initial.key || !bioInterestPilotEnabled(viewer.user_id, env)) return { tags: null };
      let extractionStatus;
      nextRequestAt = Date.now() + interval;
      const startedAt = performance.now();
      const tags = await normalizeBioInterests(current.batches[batch], {
        request: gateway.send, timeout, discardInvalidInterests: !!previewAttempts,
        onStatus: value => { extractionStatus = value; },
      });
      const { error: failure, discarded_interests } = extractionStatus ?? {};
      const { http_status, error } = gateway.stats() ?? {};
      previewAttempts?.push({
        batch: batch + 1, valid: !!tags, http_status, error, failure, discarded_interests,
        elapsed_ms: Math.round(performance.now() - startedAt),
      });
      return { tags, retryable: !tags && canRetryBioInterestBatch({ http_status, error, failure }) };
    });
  }
  async function normalizeBatch(batch) {
    const first = await attempt(batch);
    if (retryEnabled && first.retryable) return (await attempt(batch)).tags;
    return first.tags;
  }
  try {
    normalized = await normalizeBatch(0);
    if (!normalized) return;
    const extra = initial.batches[1].length ? await normalizeBatch(1) : new Map();
    complete = !!extra;
    if (extra?.size) normalized = new Map([...normalized, ...extra]);
  } catch {
    // Provider and database errors leave the earlier ranking available.
  } finally {
    const interests = normalized && new Map([...normalized].map(([id, result]) => [id, {
      bio_sha256: result.bio_sha256,
      interests: result.interests.map(({ tag }) => ({ tag })),
    }]));
    cached = { key: initial.key, interests, expiresAt: Date.now() + (complete ? cacheLifetime : retryDelay) };
    pending = false;
    if (previewAttempts) {
      console.info('Discover Gemini ' + JSON.stringify({
        mode: previewMode === '1' ? 'live' : 'simulated',
        timeout_ms: timeout,
        eligible_candidates: initial.eligible.length,
        normalized_candidates: initial.eligible.filter(row => interests?.has(row.dating_profile_id)).length,
        used_gemini: !!interests,
        attempts: previewAttempts,
      }));
    }
  }
}

async function rankFixtureInterests(viewer, ranked, loadEligibleBios, env = process.env) {
  if (!bioInterestPilotEnabled(viewer.user_id, env)) return null;
  const fallback = { order: rankBySharedInterests(ranked), method: 'declared-interests' };
  const apiKey = env.MATCHING_GEMINI_QA_KEY?.trim();
  if (!apiKey || !ranked.length) return fallback;
  const limit = localEmbeddingEnabled(viewer.user_id, env) ? combinedCandidateLimit : firstBatchSize;

  try {
    const window = ranked.slice(0, candidateWindow).map(entry => entry.candidate)
      .filter(candidate => demoUser.test(candidate.user_id));
    const input = await loadSources(viewer, window, loadEligibleBios, limit);
    if (!input || !bioInterestPilotEnabled(viewer.user_id, env)) return fallback;
    if (cached?.key === input.key && Date.now() < cached.expiresAt) {
      if (!cached.interests) return fallback;
      const entries = ranked.map(entry => ({
        ...entry, candidate: { ...entry.candidate, bio: input.bios.get(entry.candidate.dating_profile_id) },
      }));
      return { order: rankBySharedInterests(withNormalizedSharedInterests(
        { user_id: viewer.user_id, interest_tags: viewer.interest_tags, bio: input.viewerBio }, entries, cached.interests,
      )), method: 'gemini-interests' };
    }
    if (!pending) {
      pending = true;
      void refreshInBackground(viewer, input, loadEligibleBios, apiKey, limit, env);
    }
    return { ...fallback, waiting: true };
  } catch {
    return fallback;
  }
}

module.exports = { bioInterestPilotEnabled, rankFixtureInterests, combinedCandidateLimit, previewGeminiTimeoutMs };
