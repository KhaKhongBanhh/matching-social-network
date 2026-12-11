'use strict';

const { candidateWindow, getSimilarity, rankWithSimilarity } =
  require('../../../server/modules/dating/helpers/bioEmbeddingRanking');

const expandedCandidateWindow = 40;

async function rankBioCandidates(viewerText, ranked, texts, { weight, window = candidateWindow, request } = {}) {
  const scoresById = new Map();
  let scoredWindow = 0;
  const limit = Math.min(window, ranked.length);
  for (let start = 0; start < limit; start += candidateWindow) {
    const end = Math.min(start + candidateWindow, limit);
    const ids = ranked.slice(start, end).map(({ candidate }) => candidate.dating_profile_id).filter(id => texts.has(id));
    if (ids.length > 0) {
      const scores = await getSimilarity(viewerText, ids.map(id => texts.get(id)), { request, timeout: 5000 });
      if (!scores) break;
      ids.forEach((id, index) => scoresById.set(id, scores[index]));
    }
    scoredWindow = end;
  }
  if (scoresById.size < 2) return null;
  return { order: rankWithSimilarity(ranked, scoresById, weight, scoredWindow), scoredWindow };
}

module.exports = { expandedCandidateWindow, rankBioCandidates };
