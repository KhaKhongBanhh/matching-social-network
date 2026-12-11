'use strict';

const assert = require('node:assert/strict');
const { join } = require('node:path');
const { rankCandidates } = require('../../../server/modules/dating/helpers/matchingRanker');
const { datingCatalog } = require('../../../server/modules/dating/helpers/datingCatalog');
const { llmWindow } = require('../../../server/modules/dating/helpers/bioLlmRanking');
const { candidateWindow, profileText } = require('../../../server/modules/dating/helpers/bioEmbeddingRanking');
const { expandedCandidateWindow, rankBioCandidates } = require('./scoreWindow.cjs');
const { mean, metrics, readJson, seed } = require('../evaluate.cjs');
const { weight } = readJson(join(__dirname, '..', 'embedding-results.json')).document;
const blendWeights = [0.25, 0.5, 0.75];
const diagnosticShortlist = 15;

const validGoals = new Set(datingCatalog.goals.map(goal => goal.id));
const validTags = new Set(datingCatalog.interest_groups.flatMap(group => group.tags.map(tag => tag.id)));
const candidateId = ({ candidate }) => candidate.dating_profile_id;

function checkProfile(profile) {
  assert.equal(typeof profile.bio, 'string');
  assert.ok(validGoals.has(profile.dating_goal));
  assert.ok(Array.isArray(profile.interest_tags) && profile.interest_tags.every(tag => validTags.has(tag)));
}

function measure(order, texts, labels) {
  const shortlist = new Set(order.slice(0, llmWindow).map(candidateId).filter(id => texts.has(id)));
  const relevant = Object.keys(labels).filter(id => labels[id] === 2);
  return {
    shortlisted_relevant: relevant.filter(id => shortlist.has(id)).length,
    relevant_in_first_15: order.slice(0, diagnosticShortlist).map(candidateId)
      .filter(id => texts.has(id) && labels[id] === 2).length,
    missed_relevant: order.flatMap((entry, index) => {
      const id = candidateId(entry);
      return labels[id] === 2 && !shortlist.has(id) ? [{ id, rank: index + 1, has_bio: texts.has(id) }] : [];
    }),
    ...metrics(order.map(candidateId), labels),
  };
}

async function evaluateCase({ id, split, viewer, candidates }) {
  assert.ok(['development', 'check'].includes(split));
  checkProfile(viewer);
  for (const profile of candidates) {
    checkProfile(profile);
    assert.ok(typeof profile.id === 'string' && profile.id.length > 0 && [0, 1, 2].includes(profile.label));
  }
  const labels = Object.fromEntries(candidates.map(({ id, label }) => [id, label]));
  const relevant = candidates.filter(({ label }) => label === 2).length;
  assert.ok(relevant > 0 && candidates.length > llmWindow && Object.keys(labels).length === candidates.length);
  const eligible = candidates.map(({ label, ...candidate }) => ({
    ...candidate, dating_profile_id: candidate.id, reciprocal_fit: candidate.reciprocal_fit ?? true,
  }));
  const { ranked } = rankCandidates(viewer, eligible, { limit: eligible.length, seed: `${seed}:${id}` });
  const texts = new Map(eligible.map(candidate => [candidate.id, profileText(candidate.bio, candidate.interest_tags)])
    .filter(([, text]) => text));
  const viewerText = profileText(viewer.bio, viewer.interest_tags);
  const current = await rankBioCandidates(viewerText, ranked, texts, { weight });
  const expanded = await rankBioCandidates(viewerText, ranked, texts, { weight, window: expandedCandidateWindow });
  const blends = {};
  for (const trialWeight of blendWeights) {
    const result = await rankBioCandidates(viewerText, ranked, texts, { weight: trialWeight });
    assert.equal(result?.scoredWindow, Math.min(candidateWindow, ranked.length), `Incomplete blended E5 scoring for ${id}`);
    blends[trialWeight] = measure(result.order, texts, labels);
  }
  assert.equal(current?.scoredWindow, Math.min(candidateWindow, ranked.length), `Incomplete current E5 scoring for ${id}`);
  assert.equal(expanded?.scoredWindow, Math.min(expandedCandidateWindow, ranked.length), `Incomplete expanded E5 scoring for ${id}`);
  for (const { order } of [current, expanded]) {
    assert.deepEqual(new Set(order.map(candidateId)), new Set(ranked.map(candidateId)));
    for (const [index, entry] of order.entries()) {
      assert.equal(entry.features.reversePreference, ranked[index].features.reversePreference);
      assert.equal(entry.features.goalCompatibility, ranked[index].features.goalCompatibility);
    }
  }
  return {
    id, split, candidates: candidates.length, relevant,
    outside_current_window: ranked.slice(candidateWindow).filter(entry => labels[candidateId(entry)] === 2).length,
    rules: measure(ranked, texts, labels),
    current: measure(current.order, texts, labels),
    expanded: measure(expanded.order, texts, labels),
    blends,
  };
}

function summarizeMethod(rows, result) {
  const metrics = rows.map(result);
  return {
    shortlisted_relevant: metrics.reduce((sum, row) => sum + row.shortlisted_relevant, 0),
    recall_at_10: mean(metrics.map((row, index) => row.shortlisted_relevant / rows[index].relevant)),
    diagnostic_recall_at_15: mean(metrics.map((row, index) => row.relevant_in_first_15 / rows[index].relevant)),
    precision_at_5: mean(metrics.map(row => row.precision_at_5)),
    ndcg_at_5: mean(metrics.map(row => row.ndcg_at_5)),
  };
}

function summarize(rows) {
  assert.ok(rows.length > 0);
  const relevant = rows.reduce((sum, row) => sum + row.relevant, 0);
  const measures = Object.fromEntries(['rules', 'current', 'expanded'].map(method =>
    [method, summarizeMethod(rows, row => row[method])]));
  return { queries: rows.length, relevant, ...measures };
}

async function main() {
  const { document, sha256 } = readJson(join(__dirname, 'cases.json'));
  assert.equal(document.version, 1);
  assert.equal(new Set(document.cases.map(row => row.id)).size, document.cases.length);
  const rows = [];
  for (const item of document.cases) rows.push(await evaluateCase(item));
  const developmentRows = rows.filter(row => row.split === 'development');
  const checkRows = rows.filter(row => row.split === 'check');
  const development = summarize(developmentRows);
  const check = summarize(checkRows);
  const trials = blendWeights.map(weight => ({ weight, ...summarizeMethod(developmentRows, row => row.blends[weight]) }));
  const chosen = trials.filter(trial => trial.recall_at_10 >= development.current.recall_at_10)
    .sort((a, b) => b.precision_at_5 - a.precision_at_5 || b.ndcg_at_5 - a.ndcg_at_5 || b.weight - a.weight)[0];
  if (chosen) {
    development.blended = chosen;
    check.blended = { weight: chosen.weight, ...summarizeMethod(checkRows, row => row.blends[chosen.weight]) };
  }
  console.log(JSON.stringify({
    cases_sha256: sha256,
    e5_weight: weight,
    e5_windows: [candidateWindow, expandedCandidateWindow],
    gemini_window: llmWindow,
    development_blend_trials: trials,
    development,
    check,
    per_query: rows,
  }, null, 2));
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
