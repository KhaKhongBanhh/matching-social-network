'use strict';

const { randomBytes, randomUUID } = require('node:crypto');
const { performance } = require('node:perf_hooks');

async function benchmarkOutcomes({ sequelize, models, measure, seedPool, clearPool, stats }) {
  const { QueryTypes } = require('sequelize');
  const { captureEvents } = require('../modules/ai_data/services/behavioralEvents.service');
  const { runWorkerOnce } = require('../modules/ai_data/services/matchingEventWorker.service');
  if (await models.Account.count()) throw new Error('Outcome benchmark requires empty disposable QA');
  const prefix = 'm6bench-' + randomBytes(6).toString('hex') + '-';
  const query = (sql, bind) => sequelize.query(sql, { bind, type: QueryTypes.SELECT, logging: false });
  const pending = async () => (await query(`SELECT count(*)::int n FROM ai_data.matching_event_outbox
    WHERE processed_at IS NULL AND actor_id LIKE $prefix || '%'`, { prefix }))[0].n;
  const lockSamples = [];
  const starts = new WeakMap();
  const count = 250;
  const modes = [
    { name: 'single_worker_disjoint_pairs', workers: 1, sharedPair: false },
    { name: 'two_workers_disjoint_pairs', workers: 2, sharedPair: false },
    { name: 'two_workers_shared_pair', workers: 2, sharedPair: true },
  ];
  await seedPool(sequelize, prefix, 99);
  sequelize.addHook('beforeQuery', 'm6-lock-start', (_, statement) => { starts.set(statement, performance.now()); });
  sequelize.addHook('afterQuery', 'm6-lock-end', (_, statement) => {
    if (statement.sql?.includes('FOR UPDATE OF u') && starts.has(statement)) {
      lockSamples.push(performance.now() - starts.get(statement));
    }
  });
  try {
    await query(`INSERT INTO ai_data.matching_consents
      (user_id,scope,granted,epoch,granted_at,created_at,updated_at)
      SELECT user_id,'evaluation_training',true,1,now(),now(),now() FROM account.users
      WHERE user_id LIKE $prefix || '%'`, { prefix });
    const results = [];
    for (const mode of modes) {
      const captures = [];
      const backlog = [await pending()];
      const enqueueAt = performance.now();
      for (let batch = 0; batch < 5; batch++) {
        const events = Array.from({ length: 50 }, (_, index) => {
          const participant = mode.sharedPair ? 0 : (batch * 50 + index) % 50 * 2;
          const matchID = randomUUID();
          return { event_type: 'unmatched', actor_id: prefix + participant, subject_id: prefix + (participant + 1),
            occurred_at: new Date(), business_key: 'unmatched:' + matchID, payload: { match_id: matchID, revision: 1 } };
        });
        captures.push(await measure(() => sequelize.transaction(transaction => captureEvents(events, transaction))));
        backlog.push(await pending());
      }
      const enqueueMs = performance.now() - enqueueAt;
      if (backlog.at(-1) !== count) throw new Error('Missing benchmark rows');
      lockSamples.length = 0;
      const batches = [];
      let remaining = count;
      const workerAt = performance.now();
      while (remaining > 0) {
        const run = await Promise.all(Array.from({ length: mode.workers }, () => measure(() => runWorkerOnce({ limit: 25 }))));
        batches.push(...run.filter(sample => sample.value.claimed));
        const next = await pending();
        if (next >= remaining) throw new Error('Benchmark worker made no progress');
        remaining = next;
      }
      const processingMs = performance.now() - workerAt;
      const latest = (await query(`SELECT
          percentile_cont(.50) WITHIN GROUP (ORDER BY extract(epoch FROM available_at-received_at)*1000) AS p50,
          percentile_cont(.95) WITHIN GROUP (ORDER BY extract(epoch FROM available_at-received_at)*1000) AS p95
        FROM (SELECT available_at,received_at FROM ai_data.matching_event_ledger
          WHERE actor_id LIKE $prefix || '%' ORDER BY received_at DESC LIMIT $count) events`, { prefix, count }))[0];
      results.push({ mode: mode.name, count, backlog_during_pause: backlog,
        backlog_growth_rows_per_second: +(count * 1000 / enqueueMs).toFixed(2),
        enqueue_batch_ms: stats(captures.map(sample => sample.duration)),
        enqueue_batch_queries: stats(captures.map(sample => sample.queries)),
        worker_rows_per_second: +(count * 1000 / processingMs).toFixed(2),
        worker_batch_queries: stats(batches.map(sample => sample.queries)),
        worker_batch_ms: stats(batches.map(sample => sample.duration)),
        processing_latency_ms: latest,
        row_lock_statement_ms: lockSamples.length ? stats(lockSamples) : null,
        retry_rate: batches.reduce((sum, item) => sum + item.value.errors, 0) / count });
    }
    return results;
  } finally {
    sequelize.removeHook('beforeQuery', 'm6-lock-start');
    sequelize.removeHook('afterQuery', 'm6-lock-end');
    await clearPool(sequelize, prefix);
  }
}

module.exports = { benchmarkOutcomes };
