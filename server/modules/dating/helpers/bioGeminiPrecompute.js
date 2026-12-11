'use strict';

const { createHash } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const { createGeminiRequest } = require('./bioGeminiRequest');
const { llmWindow, getLlmPositions, applyLlmPositions } = require('./bioLlmRanking');

const timeout = 20_000;
const ttl = 5 * 60_000;
const retryDelay = 15_000;

// The QA embedding gate enables only one fixture viewer at a time.
let cached;
let pending = false;
let retryAfter = 0;

function precomputeGeminiRanking(viewer, text, ranked, bios, apiKey) {
  const window = ranked.slice(0, llmWindow).filter(({ candidate }) => bios.has(candidate.dating_profile_id))
    .sort((a, b) => String(a.candidate.dating_profile_id).localeCompare(String(b.candidate.dating_profile_id)));
  if (window.length < 2) return null;
  const inputs = window.map(({ candidate }) => [candidate.dating_profile_id, candidate.dating_goal,
    bios.get(candidate.dating_profile_id)]);
  const key = createHash('sha256').update(JSON.stringify([viewer.user_id, text, viewer.dating_goal, inputs])).digest('hex');
  const now = performance.now();
  if (cached?.key === key && now < cached.expiresAt) return applyLlmPositions(ranked, cached.positions);
  if (pending || now < retryAfter) return null;

  pending = true;
  const { send } = createGeminiRequest({ key: apiKey, timeout });
  void getLlmPositions(text, viewer.dating_goal, window, bios, { request: send, timeout })
    .then(positions => {
      if (positions) cached = { key, positions, expiresAt: performance.now() + ttl };
      else retryAfter = performance.now() + retryDelay;
    })
    .catch(() => { retryAfter = performance.now() + retryDelay; })
    .finally(() => { pending = false; });
  return null;
}

module.exports = { precomputeGeminiRanking };
