'use strict';

const { datingCatalog } = require('./datingCatalog');

const candidateWindow = 20;
const demoUser = /^bio-embedding-fixture-[a-z0-9-]{1,32}$/;
const tagLabels = new Map(datingCatalog.interest_groups.flatMap(group =>
  group.tags.map(({ id, label }) => [id, label])));

function isBioQaFixture(userId, env) {
  const databasePort = Number(env.DB_PORT);
  return env.NODE_ENV === 'test' && env.DB_NAME === 'gan_matching_m01_test'
    && env.DB_HOST === '127.0.0.1' && /^\d{5}$/.test(env.DB_PORT ?? '')
    && databasePort >= 10000 && databasePort <= 65535
    && demoUser.test(userId);
}

function bioEmbeddingEnabled(userId, env = process.env) {
  return userId === env.MATCHING_BIO_QA_VIEWER && isBioQaFixture(userId, env);
}

function bioInterestConsentAvailable(userId, env = process.env) {
  return env.MATCHING_BIO_INTEREST_NORMALIZATION_QA === '1' && isBioQaFixture(userId, env);
}

function profileText(bio, tags) {
  const text = typeof bio === 'string' ? bio.trim().slice(0, 1000) : '';
  if (!text) return '';
  const interests = (tags ?? []).map(tag => tagLabels.get(tag)).filter(Boolean).join(', ');
  return interests ? `${text}\nSở thích: ${interests}` : text;
}

async function getSimilarity(viewer, candidates, { port = 8765, timeout = 1000, request = fetch } = {}) {
  try {
    const response = await request(`http://127.0.0.1:${port}/score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ viewer, candidates }),
      signal: AbortSignal.timeout(timeout),
    });
    if (!response.ok) return null;
    const { scores } = await response.json();
    return Array.isArray(scores) && scores.length === candidates.length
      && scores.every(score => Number.isFinite(score) && score >= -1 && score <= 1) ? scores : null;
  } catch {
    return null;
  }
}

function rankWithSimilarity(ranked, scoresById, weight, window = candidateWindow) {
  return reorderComparable(ranked, window,
    entry => Number.isFinite(scoresById.get(entry.candidate.dating_profile_id)),
    comparable => {
      const semantics = comparable.map(({ entry }) => scoresById.get(entry.candidate.dating_profile_id));
      const baselines = comparable.map(({ entry }) => entry.scores.combined);
      const minSemantic = Math.min(...semantics);
      const minBaseline = Math.min(...baselines);
      const semanticRange = Math.max(...semantics) - minSemantic;
      const baselineRange = Math.max(...baselines) - minBaseline;
      if (semanticRange < 1e-6) return comparable;
      const score = ({ entry }) => weight * (scoresById.get(entry.candidate.dating_profile_id) - minSemantic) / semanticRange
        + (1 - weight) * (baselineRange ? (entry.scores.combined - minBaseline) / baselineRange : 0);
      return comparable.slice().sort((a, b) => score(b) - score(a) || a.position - b.position);
    });
}

function reorderComparable(ranked, window, included, order) {
  const groups = new Map();
  const revised = ranked.slice();
  ranked.slice(0, window).forEach((entry, position) => {
    if (!included(entry)) return;
    const group = JSON.stringify([entry.features.reversePreference ?? null, entry.features.goalCompatibility]);
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push({ entry, position });
  });

  for (const comparable of groups.values()) {
    const sorted = order(comparable);
    comparable.forEach(({ position }, index) => { revised[position] = sorted[index].entry; });
  }
  return revised;
}

module.exports = {
  candidateWindow, demoUser, bioEmbeddingEnabled, bioInterestConsentAvailable,
  profileText, getSimilarity, rankWithSimilarity, reorderComparable,
};
