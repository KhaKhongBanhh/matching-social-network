'use strict';

const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { rankCandidates } = require('../../server/modules/dating/helpers/matchingRanker');
const { datingCatalog } = require('../../server/modules/dating/helpers/datingCatalog');

const k = 5;
const seed = 'matching-bio-eval-v1';
const goalIds = new Set(datingCatalog.goals.map(goal => goal.id));
const tagIds = new Set(datingCatalog.interest_groups.flatMap(group => group.tags.map(tag => tag.id)));
const splits = ['development', 'check'];
const suite = process.env.MATCHING_BIO_EVAL_SUITE ?? 'original';
if (!['original', 'expanded', 'inventory'].includes(suite)) throw new Error(`Unknown benchmark suite: ${suite}`);
const benchmarkDir = suite === 'original' ? __dirname : join(__dirname, suite);

function requireCondition(condition, message) {
  if (!condition) throw new Error(message);
}

function readJson(path) {
  const data = readFileSync(path);
  return { document: JSON.parse(data.toString('utf8').replace(/^\uFEFF/, '')), sha256: createHash('sha256').update(data).digest('hex') };
}

function sameIds(actual, expected) {
  return actual.length === expected.size
    && new Set(actual).size === actual.length
    && actual.every(id => expected.has(id));
}

function loadBenchmark(name = suite) {
  if (name === 'inventory') return require('./inventory/pool.cjs').loadInventory(loadBenchmark('expanded'));
  const dir = name === 'original' ? __dirname : join(__dirname, name);
  const { document: fixtures, sha256: fixturesHash } = readJson(join(dir, 'fixtures.json'));
  const { document: labels, sha256: labelsHash } = readJson(join(dir, 'labels.json'));
  requireCondition(fixtures.version === 1 && labels.version === 1, 'Unsupported benchmark version');

  const profileIds = new Set();
  const groupIds = new Set();
  const queries = new Map();
  for (const group of fixtures.groups) {
    requireCondition(splits.includes(group.split), `Invalid split for ${group.id}`);
    requireCondition(!groupIds.has(group.id), `Duplicate group ${group.id}`);
    groupIds.add(group.id);
    requireCondition(group.candidates.length > k && group.viewers.length > 0, `Invalid pool ${group.id}`);
    for (const profile of [...group.viewers, ...group.candidates]) {
      requireCondition(typeof profile.id === 'string' && profile.id.length && !profileIds.has(profile.id),
        `Invalid or duplicate profile ID ${profile.id}`);
      requireCondition(typeof profile.bio === 'string' && goalIds.has(profile.dating_goal),
        `Invalid bio or goal in ${profile.id}`);
      const tags = profile.interest_tags;
      requireCondition(Array.isArray(tags) && tags.length <= datingCatalog.max_interest_tags
        && new Set(tags).size === tags.length && tags.every(tag => tagIds.has(tag)),
      `Invalid interest tags in ${profile.id}`);
      profileIds.add(profile.id);
    }
    const candidateIds = new Set(group.candidates.map(candidate => candidate.id));
    for (const viewer of group.viewers) {
      const judgment = labels.judgments[viewer.id];
      requireCondition(judgment && sameIds(Object.keys(judgment), candidateIds),
        `Incomplete judgments for ${viewer.id}`);
      requireCondition(Object.values(judgment).every(value => [0, 1, 2].includes(value)),
        `Invalid relevance score for ${viewer.id}`);
      queries.set(viewer.id, {
        viewer, candidates: group.candidates, candidateIds, judgment,
        split: group.split, scenario: group.scenario,
      });
    }
  }
  requireCondition(sameIds(Object.keys(labels.judgments), new Set(queries.keys())), 'Unexpected judgments');
  const expectedSplits = name === 'expanded' ? ['check'] : splits;
  requireCondition(expectedSplits.length === new Set([...queries.values()].map(query => query.split)).size
    && expectedSplits.every(split => [...queries.values()].some(query => query.split === split)), 'Unexpected or empty split');
  return { queries, fixturesHash, labelsHash, splits: expectedSplits };
}

function baselineOrder(viewer, candidates) {
  // All fixtures represent an already eligible pool with compatible reverse
  // preferences. Evaluate the ranked list before the exploration slot is drawn.
  const rows = candidates.map(candidate => ({
    ...candidate, dating_profile_id: candidate.id, reciprocal_fit: true,
  }));
  const { ranked } = rankCandidates(viewer, rows, { limit: rows.length, seed: `${seed}:${viewer.id}` });
  return ranked.map(entry => entry.candidate.id);
}

function discountedGain(values) {
  return values.reduce((sum, value, index) => sum + (2 ** value - 1) / Math.log2(index + 2), 0);
}

function metrics(order, judgment) {
  const top = order.slice(0, k).map(id => judgment[id]);
  const ideal = discountedGain(Object.values(judgment).sort((a, b) => b - a).slice(0, k));
  return {
    precision_at_5: top.filter(value => value === 2).length / k,
    ndcg_at_5: ideal ? discountedGain(top) / ideal : null,
  };
}

function mean(values) {
  const defined = values.filter(value => value !== null);
  return defined.length ? defined.reduce((a, b) => a + b, 0) / defined.length : null;
}

function evaluate(benchmark, prediction) {
  const { queries, fixturesHash, labelsHash } = benchmark;
  if (prediction) {
    requireCondition(typeof prediction.model === 'string' && prediction.model.trim() && prediction.model !== 'matching-v2',
      'Provide a distinct model name');
    requireCondition(prediction.fixtures_sha256 === fixturesHash, 'Ranking was made for different fixtures');
    requireCondition(prediction.rankings && sameIds(Object.keys(prediction.rankings), new Set(queries.keys())),
      'Provide one ranking for every viewer');
  }

  const perQuery = [];
  for (const [id, { viewer, candidates, candidateIds, judgment, split, scenario }] of queries) {
    const order = prediction ? prediction.rankings[id] : baselineOrder(viewer, candidates);
    requireCondition(Array.isArray(order) && sameIds(order, candidateIds), `Invalid candidate order for ${id}`);
    perQuery.push({
      viewer: id, split, scenario, candidates: candidates.length,
      ...metrics(order, judgment), order,
    });
  }

  return {
    model: prediction?.model ?? 'matching-v2',
    fixtures_sha256: fixturesHash,
    labels_sha256: labelsHash,
    splits: Object.fromEntries(benchmark.splits.map(split => {
      const rows = perQuery.filter(row => row.split === split);
      return [split, {
        queries: rows.length,
        precision_at_5: mean(rows.map(row => row.precision_at_5)),
        ndcg_at_5: mean(rows.map(row => row.ndcg_at_5)),
      }];
    })),
    per_query: perQuery,
  };
}

if (require.main === module) {
  const args = process.argv.slice(2);
  requireCondition(args.length === 0 || (args.length === 2 && args[0] === '--ranking'),
    'Usage: node ml/matching_bio_eval/evaluate.cjs [--ranking path/to/ranking.json]');
  const prediction = args.length ? readJson(args[1]).document : null;
  requireCondition(!args.length || (prediction && typeof prediction === 'object' && !Array.isArray(prediction)),
    'Ranking file must contain an object');
  console.log(JSON.stringify(evaluate(loadBenchmark(), prediction), null, 2));
}

module.exports = { seed, suite, benchmarkDir, readJson, loadBenchmark, evaluate, metrics, mean };
