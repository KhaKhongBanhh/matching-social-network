'use strict';

const { AsyncLocalStorage } = require('node:async_hooks');
const { randomBytes } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const { parseArgs } = require('node:util');
const { benchmarkOutcomes } = require('./matchingOutcomeBenchmark.cjs');
const { benchmarkInterests } = require('./matchingInterestBenchmark.cjs');

const options = parseArgs({
  allowPositionals: true,
  options: {
    limit: { type: 'string', default: '10' },
    policy: { type: 'string', default: 'hybrid' },
    seed: { type: 'string' },
    sizes: { type: 'string', default: '100,1000,10000' },
    warmup: { type: 'string', default: '3' },
    runs: { type: 'string', default: '24' },
  },
});

function integer(value, min, max, option) {
  const n = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(n) || n < min || n > max) {
    throw new Error(option + ' must be an integer from ' + min + ' to ' + max);
  }
  return n;
}

function percentile(values, fraction) {
  return values.toSorted((a, b) => a - b)[Math.ceil(fraction * values.length) - 1];
}

function stats(values) {
  return { p50: Number(percentile(values, 0.50).toFixed(2)), p95: Number(percentile(values, 0.95).toFixed(2)) };
}

async function seedPool(sequelize, prefix, size) {
  const bind = { prefix, size };
  await sequelize.transaction(async transaction => {
    const inserts = [
      `INSERT INTO account.accounts
        (account_id, username, email, password_hash, role, is_active, is_email_verified, created_at, updated_at)
        SELECT $prefix || i::text, $prefix || i::text, $prefix || i::text || '@example.test',
               'qa-only-invalid-password-hash', 'USER', true, true, NOW(), NOW()
        FROM generate_series(0, CAST($size AS integer)) AS i`,
      `INSERT INTO account.users (user_id, account_id, full_name, date_of_birth, gender, created_at, updated_at)
        SELECT $prefix || i::text, $prefix || i::text, 'Synthetic QA profile ' || i::text,
               DATE '1997-04-12', 'OTHER', NOW(), NOW()
        FROM generate_series(0, CAST($size AS integer)) AS i`,
      `INSERT INTO dating.dating_profiles
        (dating_profile_id, user_id, is_active, region_code, dating_goal, interest_tags, created_at, updated_at)
        SELECT $prefix || i::text, $prefix || i::text, true, '01',
               CASE WHEN i <= 1 THEN 'long_term' END,
               CASE WHEN i <= 1 THEN ARRAY['coffee','photography'] ELSE ARRAY[]::text[] END, NOW(), NOW()
        FROM generate_series(0, CAST($size AS integer)) AS i`,
      `INSERT INTO dating.dating_preferences
        (dating_profile_id, min_age, max_age, preferred_gender, max_distance_km, distance_filter_enabled, created_at, updated_at)
        SELECT $prefix || i::text, 18, 100, 'ANY', 100, false, NOW(), NOW()
        FROM generate_series(0, CAST($size AS integer)) AS i`,
    ];
    for (const sql of inserts) await sequelize.query(sql, { bind, transaction });
  });
}

async function clearPool(sequelize, prefix) {
  const bind = { prefix };
  await sequelize.transaction(async transaction => {
    await sequelize.query("DELETE FROM dating.dating_profiles WHERE user_id LIKE $prefix || '%'", { bind, transaction });
    await sequelize.query("DELETE FROM account.accounts WHERE account_id LIKE $prefix || '%'", { bind, transaction });
  });
}

async function benchmark({ sequelize, models, inspect, sizes, warmup, runs, limit }) {
  if (await models.Account.count() || await models.DatingProfile.count()) throw new Error('Benchmark requires an empty disposable QA database');
  const results = [];
  for (const size of sizes) {
    const prefix = 'm4bench-' + randomBytes(6).toString('hex') + '-';
    await seedPool(sequelize, prefix, size);
    try {
      await sequelize.query('ANALYZE account.accounts, account.users, dating.dating_profiles, dating.dating_preferences');
      for (const policy of ['legacy', 'hybrid']) {
        const durations = [];
        const queries = [];
        const candidateSizes = [];
        let policyVersion;
        let bestInResponse = 0;
        let bestInPool = 0;
        for (let trial = -warmup; trial < runs; trial++) {
          const report = await inspect(prefix + '0', { limit, policy, seed: 'benchmark-' + trial });
          if (report.eligibleCount !== size) throw new Error('Unexpected eligible pool size for ' + policy);
          if (trial < 0) continue;
          durations.push(report.execution_ms);
          queries.push(report.query_count);
          candidateSizes.push(report.candidate_pool_size);
          policyVersion = report.policyVersion;
          if (report.selected_ids.includes(prefix + '1')) bestInResponse++;
          if (report.candidate_ids.includes(prefix + '1')) bestInPool++;
        }
        results.push({
          size, policy, policy_version: policyVersion, warmup, runs, limit,
          execution_ms: stats(durations),
          query_count: stats(queries),
          candidate_pool_size: stats(candidateSizes),
          best_in_pool: bestInPool,
          best_in_response: bestInResponse,
        });
      }
    } finally {
      await clearPool(sequelize, prefix);
    }
  }
  return results;
}

async function benchmarkTracking({ sequelize, models, measure, sizes, warmup, runs, limit }) {
  const matching = require('../modules/dating/services/match.service');
  const { runWorkerOnce } = require('../modules/ai_data/services/matchingEventWorker.service');
  if (await models.Account.count() || await models.DatingProfile.count()) throw new Error('Benchmark requires an empty disposable QA database');
  const results = [];
  for (const size of sizes) {
    const prefix = 'm5bench-' + randomBytes(6).toString('hex') + '-';
    const viewer = prefix + '0';
    await seedPool(sequelize, prefix, size);
    try {
      await sequelize.query('ANALYZE account.accounts, account.users, dating.dating_profiles, dating.dating_preferences');
      for (const mode of ['ranking_only', 'tracking_consent_off', 'tracking_both_scopes']) {
        if (mode === 'tracking_both_scopes') {
          await sequelize.query(`
            INSERT INTO ai_data.matching_consents (user_id, scope, granted, epoch, granted_at, created_at, updated_at)
            SELECT u.user_id, scope, true, 1, now(), now(), now() FROM account.users u
            CROSS JOIN unnest(ARRAY['dating_personalization','evaluation_training']) scope
            WHERE u.user_id LIKE $prefix || '%'`, { bind: { prefix } });
        }
        const durations = [], queries = [];
        for (let trial = -warmup; trial < runs; trial++) {
          const observation = await measure(() => mode === 'ranking_only'
            ? matching.hybridSuggestions(viewer, limit)
            : matching.getSuggestionBatch(viewer, { limit }));
          if (observation.value.items.length !== Math.min(size, limit)) throw new Error('Incomplete benchmark slate');
          if (trial >= 0) {
            durations.push(observation.duration);
            queries.push(observation.queries);
          }
        }
        const elapsed = durations.reduce((sum, n) => sum + n, 0);
        results.push({ mode, size, limit, warmup, runs, execution_ms: stats(durations), query_count: stats(queries),
          requests_per_second: Number((runs * 1000 / elapsed).toFixed(2)) });
      }
      const countPending = async () => Number((await sequelize.query(
        'SELECT count(*) n FROM ai_data.matching_event_outbox WHERE processed_at IS NULL',
        { type: require('sequelize').QueryTypes.SELECT }))[0].n);
      const pending = await countPending();
      if (!pending) throw new Error('No consented outbox records in benchmark');
      const batchMs = [], batchQueries = [];
      let remaining = pending;
      const started = performance.now();
      while (remaining) {
        const sample = await measure(() => runWorkerOnce({ limit: 50 }));
        batchMs.push(sample.duration);
        batchQueries.push(sample.queries);
        const next = await countPending();
        if (next >= remaining) throw new Error('Worker did not drain the synthetic backlog');
        remaining = next;
      }
      results.push({ mode: 'worker', size, scope_rows: pending, batches: batchMs.length,
        batch_ms: stats(batchMs), queries_per_batch: stats(batchQueries),
        scope_rows_per_second: Number((pending * 1000 / (performance.now() - started)).toFixed(2)) });
    } finally {
      await clearPool(sequelize, prefix);
    }
  }
  return results;
}

async function main() {
  const { values, positionals: [command, userId, ...extra] } = options;
  const userCommand = ['inspect', 'inspect-interests'].includes(command);
  if (extra.length || !['inspect', 'inspect-interests', 'interests', 'benchmark', 'benchmark-tracking', 'benchmark-outcomes', 'benchmark-interests', 'events', 'outcomes'].includes(command) || userCommand !== Boolean(userId)) {
    throw new Error('Usage: matching:debug -- events | outcomes | interests | inspect <userId> | inspect-interests <fixtureUserId> | benchmark | benchmark-tracking | benchmark-outcomes | benchmark-interests');
  }
  if (!['test', 'development'].includes(process.env.NODE_ENV)) throw new Error('Matching debug is limited to explicit development or test environments');
  if (command === 'inspect-interests' && process.env.NODE_ENV !== 'test') {
    throw new Error('Personalized detail requires the isolated test database');
  }
  if (command.startsWith('benchmark') || process.env.NODE_ENV === 'test') require('../tests/fixtures/matchingTestDatabase.cjs');
  process.env.DOTENV_CONFIG_QUIET = 'true';
  const { models, sequelize } = require('../utils/modelRegistry');
  try {
    if (!['127.0.0.1', 'localhost', '::1'].includes(sequelize.config.host)) throw new Error('Matching debug only connects to a local database');
    sequelize.options.logging = false;
    if (command === 'events' || command === 'outcomes') {
      const { getEventStats } = require('../modules/ai_data/services/matchingEventWorker.service');
      const events = await getEventStats();
      if (command === 'events') console.log(JSON.stringify(events, null, 2));
      else {
        const { getOutcomeStats } = require('../modules/ai_data/services/matchingOutcome.service');
        const { getSocialEvidenceStats } = require('../modules/ai_data/services/matchingSocialEvidence.service');
        console.log(JSON.stringify({ outcomes: await getOutcomeStats(), social: await getSocialEvidenceStats(), events }, null, 2));
      }
      return;
    }
    const MatchService = require('../modules/dating/services/match.service');
    const context = new AsyncLocalStorage();
    sequelize.addHook('beforeQuery', 'matching-debug', () => {
      const counters = context.getStore();
      if (counters) counters.queries++;
    });
    const measure = work => context.run({ queries: 0 }, async () => {
      const start = performance.now();
      const value = await work();
      return { value, queries: context.getStore().queries, duration: performance.now() - start };
    });
    const inspect = (viewer, params) => context.run({ queries: 0 }, async () => {
      const started = performance.now();
      const { items, diagnostics } = await MatchService.inspectSuggestions(viewer, params);
      const candidateIds = diagnostics.candidates.map(candidate => candidate.id);
      return {
        ...diagnostics,
        candidate_pool_size: candidateIds.length,
        candidate_ids: candidateIds,
        selected_ids: items.map(card => card.dating_profile_id),
        explanations: items.map(card => ({ id: card.dating_profile_id, reasons: card.match_reasons ?? [] })),
        query_count: context.getStore().queries,
        execution_ms: performance.now() - started,
      };
    });
    const limit = integer(values.limit, 1, 30, 'limit');
    if (command === 'benchmark-outcomes') {
      const result = await benchmarkOutcomes({ sequelize, models, measure, seedPool, clearPool, stats });
      console.log(JSON.stringify(result, null, 2));
      return;
    }
    if (command === 'interests' || command === 'inspect-interests') {
      const { getInterestStats, withMatchingInterests } = require('../modules/ai_data/services/matchingInterestProfile.service');
      if (command === 'interests') {
        const { getEventStats } = require('../modules/ai_data/services/matchingEventWorker.service');
        const [profile, operational] = await Promise.all([getInterestStats(), getEventStats()]);
        console.log(JSON.stringify({ profile, worker: operational.worker, social_worker: operational.social_worker,
          consent_rejections: { pair: operational.consent_scope_rejections, social: operational.social_evidence?.consent_rejections },
          retention: { pair: operational.expired_records, social: operational.social_evidence?.expired_revisions,
            last_cleanup: operational.last_cleanup }, alerts: operational.alerts }, null, 2));
      } else {
        if (userId.length > 50 || values.seed?.length > 100) throw new Error('Invalid inspect-interests arguments');
        const profile = await measure(() => withMatchingInterests(userId, value => value));
        const ranking = await inspect(userId, { limit, policy: 'behavioral', seed: values.seed });
        console.log(JSON.stringify({ profile: profile.value, profile_read_ms: profile.duration,
          profile_query_count: profile.queries, ranking }, null, 2));
      }
      return;
    }
    if (command === 'inspect') {
      if (userId.length > 50 || !['legacy', 'hybrid', 'behavioral'].includes(values.policy) || values.seed?.length > 100) {
        throw new Error('Invalid inspect arguments');
      }
      if (values.policy === 'behavioral' && process.env.NODE_ENV !== 'test') throw new Error('Behavioral detail requires isolated QA');
      console.log(JSON.stringify(await inspect(userId, { limit, policy: values.policy, seed: values.seed }), null, 2));
    } else {
      const sizes = [...new Set(values.sizes.split(',').map(value => integer(value, 1, 10000, 'sizes')))];
      const runs = integer(values.runs, 1, 100, 'runs');
      const warmup = integer(values.warmup, 0, 20, 'warmup');
      const run = { 'benchmark-tracking': benchmarkTracking, 'benchmark-interests': benchmarkInterests }[command] ?? benchmark;
      console.log(JSON.stringify(await run({ sequelize, models, inspect, measure, sizes, runs, warmup, limit, seedPool, clearPool, stats }), null, 2));
    }
  } finally {
    await sequelize.close();
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
