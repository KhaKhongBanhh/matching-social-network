'use strict';

const { createHash } = require('node:crypto');
const { Op } = require('sequelize');
const {
  candidateWindow, demoUser, bioEmbeddingEnabled, profileText, getSimilarity, rankWithSimilarity,
} = require('../helpers/bioEmbeddingRanking');
const { rankWithLlm } = require('../helpers/bioLlmRanking');
const { createGeminiRequest } = require('../helpers/bioGeminiRequest');
const { precomputeGeminiRanking } = require('../helpers/bioGeminiPrecompute');
const { rankBySharedInterests } = require('../helpers/sharedInterestRanking');

const localCacheMs = 5 * 60_000;
const localRetryMs = 15_000;
// The QA gate admits only one fixture viewer per process.
let localPending = false;
let localCache;

function localEmbeddingEnabled(userId, env = process.env) {
  return env.MATCHING_BIO_LOCAL_RANKING_QA === '1' && bioEmbeddingEnabled(userId, env);
}

function backgroundSimilarity(viewerText, texts, { port }) {
  const entries = [...texts].sort(([id], [other]) => id.localeCompare(other));
  const key = createHash('sha256').update(JSON.stringify([port, viewerText, entries])).digest('hex');
  if (localCache?.key === key && Date.now() < localCache.expiresAt) return { scores: localCache.scores };
  if (!localPending) {
    localPending = true;
    void getSimilarity(viewerText, entries.map(([, text]) => text), { port }).then(values => {
      const scores = values && new Map(entries.map(([id], index) => [id, values[index]]));
      localCache = { key, scores, expiresAt: Date.now() + (scores ? localCacheMs : localRetryMs) };
    }).finally(() => { localPending = false; });
  }
  return { waiting: true };
}

async function rerankFixtureBios(viewer, ranked, profiles, env = process.env) {
  const text = profileText(viewer.bio, viewer.interest_tags);
  if (!bioEmbeddingEnabled(viewer.user_id, env)) return null;
  const useLocalBackground = localEmbeddingEnabled(viewer.user_id, env);
  const fallback = useLocalBackground ? { order: rankBySharedInterests(ranked), method: 'declared-interests' } : null;
  if (!text || ranked.length < 2) return fallback;
  const port = Number(env.MATCHING_BIO_QA_PORT ?? 8765);
  // Default selected on the development split. Baseline tiers remain fixed.
  const weight = Number(env.MATCHING_BIO_QA_WEIGHT ?? 1);
  if (!Number.isInteger(port) || port < 1024 || port > 65535
    || !Number.isFinite(weight) || weight <= 0 || weight > 1) return fallback;

  const ids = ranked.slice(0, candidateWindow).map(entry => entry.candidate.dating_profile_id);
  const rows = await profiles.findAll({
    attributes: ['dating_profile_id', 'user_id', 'bio'],
    where: { dating_profile_id: ids, user_id: { [Op.like]: 'bio-embedding-fixture-%' }, is_active: true },
    raw: true,
  });
  const bios = new Map(rows.filter(row => demoUser.test(row.user_id)).map(row => [row.dating_profile_id, row.bio]));
  const texts = new Map(ranked.slice(0, candidateWindow).flatMap(({ candidate }) => {
    const bio = profileText(bios.get(candidate.dating_profile_id), candidate.interest_tags);
    return bio ? [[candidate.dating_profile_id, bio]] : [];
  }));
  if (texts.size < 2) return fallback;
  if (useLocalBackground) {
    const { scores, waiting } = backgroundSimilarity(text, texts, { port });
    if (scores) return { order: rankWithSimilarity(ranked, scores, weight), method: 'embedding' };
    return { ...fallback, waiting };
  }
  const scores = await getSimilarity(text, [...texts.values()], { port });
  if (!scores) return null;
  const order = rankWithSimilarity(ranked, new Map([...texts.keys()].map((id, index) => [id, scores[index]])), weight);
  if (env.MATCHING_BIO_LLM_QA === '1') {
    const provider = env.MATCHING_BIO_LLM_QA_PROVIDER ?? 'local';
    if (provider === 'gemini') {
      const key = env.MATCHING_GEMINI_QA_KEY?.trim();
      if (key && env.MATCHING_BIO_GEMINI_PRECOMPUTE_QA === '1') {
        const precomputed = precomputeGeminiRanking(viewer, text, order, texts, key);
        if (precomputed) return { order: precomputed, method: 'embedding-gemini' };
      } else if (key) {
        const { send } = createGeminiRequest({ key });
        const withGemini = await rankWithLlm(text, viewer.dating_goal, order, texts, { request: send });
        if (withGemini) return { order: withGemini, method: 'embedding-gemini' };
      }
    } else if (provider === 'local') {
      const withLlm = await rankWithLlm(text, viewer.dating_goal, order, texts,
        { port: Number(env.MATCHING_BIO_LLM_QA_PORT ?? 8767) });
      if (withLlm) return { order: withLlm, method: 'embedding-llm' };
    }
  }
  return { order, method: 'embedding' };
}

module.exports = { bioEmbeddingEnabled, localEmbeddingEnabled, rerankFixtureBios };
