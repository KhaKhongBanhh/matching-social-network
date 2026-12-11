'use strict';

const { randomUUID } = require('node:crypto');
const { sequelize } = require('../../../utils/modelRegistry');
const { readMatchingRetention } = require('../../../config/matchingRetention');
const { query, lockPeople, consentRows, currentEpochs } = require('./behavioralEvents.service');
const { EVENT_TYPES } = require('./behavioralEventValidation');

function bounded(value, min, max, name) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) throw new TypeError('Invalid ' + name);
  return parsed;
}
function workerConfig(env = process.env) {
  return {
    limit: bounded(env.MATCHING_WORKER_BATCH ?? 16, 1, 100, 'MATCHING_WORKER_BATCH'),
    leaseMs: bounded(env.MATCHING_WORKER_LEASE_MS ?? 30000, 1, 3600000, 'MATCHING_WORKER_LEASE_MS'),
    pollMs: bounded(env.MATCHING_WORKER_POLL_MS ?? 1000, 50, 60000, 'MATCHING_WORKER_POLL_MS'),
    cleanupMs: bounded(env.MATCHING_CLEANUP_INTERVAL_MS ?? 3600000, 1000, 86400000, 'MATCHING_CLEANUP_INTERVAL_MS'),
    backlogAlert: bounded(env.MATCHING_BACKLOG_ALERT ?? 1000, 1, 1000000000, 'MATCHING_BACKLOG_ALERT'),
    ageAlertMs: bounded(env.MATCHING_BACKLOG_AGE_MS ?? 300000, 1000, 86400000, 'MATCHING_BACKLOG_AGE_MS'),
    heartbeatAlertMs: bounded(env.MATCHING_HEARTBEAT_ALERT_MS ?? 120000, 1000, 86400000, 'MATCHING_HEARTBEAT_ALERT_MS'),
  };
}

async function claimEvents({ limit = 16, leaseMs = 30000 } = {}) {
  // One short statement/transaction. No user data is decoded at claim time.
  const bind = { limit: bounded(limit, 1, 100, 'limit'), ms: bounded(leaseMs, 1, 3600000, 'leaseMs'), token: randomUUID() };
  return query(`WITH due AS (
    SELECT event_id,consent_scope FROM ai_data.matching_event_outbox
    WHERE processed_at IS NULL AND next_attempt_at<=clock_timestamp() AND expires_at>clock_timestamp()
      AND (lease_until IS NULL OR lease_until<=clock_timestamp())
    ORDER BY next_attempt_at,received_at,event_id,consent_scope LIMIT $limit FOR UPDATE SKIP LOCKED
  ) UPDATE ai_data.matching_event_outbox o SET lease_token=$token, attempts=attempts+1,
    lease_until=clock_timestamp()+$ms::int*interval '1 millisecond' FROM due
    WHERE o.event_id=due.event_id AND o.consent_scope=due.consent_scope
    RETURNING o.event_id,o.consent_scope,o.lease_token`, bind);
}

const claimKey = 'event_id=$id AND consent_scope=$scope AND lease_token=$token AND lease_until>clock_timestamp()';
function claimBind(claim) {
  return { id: claim.event_id, scope: claim.consent_scope, token: claim.lease_token };
}

async function processClaim(claim) {
  const bind = claimBind(claim);
  return sequelize.transaction(async transaction => {
    const [identity] = await query(`SELECT actor_id,subject_id FROM ai_data.matching_event_outbox WHERE ${claimKey}`, bind, transaction);
    if (!identity) return 'lost_lease';
    // Revoke follows users -> outbox -> ledger as well. Never hold an outbox
    // lock while waiting for participant locks, including after lease reclaim.
    const people = [identity.actor_id, identity.subject_id];
    await lockPeople(people, transaction);
    const [row] = await query(`SELECT * FROM ai_data.matching_event_outbox WHERE ${claimKey} FOR UPDATE`, bind, transaction);
    if (!row) return 'lost_lease';
    const now = new Date();
    const retention = readMatchingRetention();
    const expired = row.expires_at <= now || row.occurred_at.getTime() <= now.getTime() - retention.rawBehaviorMs;
    const epochs = { [row.consent_scope]: [row.consent_epoch, row.subject_consent_epoch] };
    const grants = await consentRows(people, transaction);
    if (expired || !currentEpochs(grants, ...people, row.consent_scope, row.occurred_at, epochs)) {
      await query('DELETE FROM ai_data.matching_event_outbox WHERE event_id=$id AND consent_scope=$scope', bind, transaction);
      await query(expired ? 'UPDATE ai_data.matching_event_metrics SET expired_outbox=expired_outbox+1'
        : 'UPDATE ai_data.matching_event_metrics SET consent_rejections=consent_rejections+1', {}, transaction);
      return expired ? 'expired' : 'revoked';
    }
    const common = `event_id,occurrence_id,consent_scope,schema_version,event_type,actor_id,subject_id,pair_id,
      consent_epoch,subject_consent_epoch,occurred_at,received_at,expires_at,event_data`;
    const inserted = await query(`INSERT INTO ai_data.matching_event_ledger(${common},available_at)
      SELECT ${common},GREATEST(clock_timestamp(),received_at) FROM ai_data.matching_event_outbox
      WHERE event_id=$id AND consent_scope=$scope ON CONFLICT DO NOTHING RETURNING event_id`, bind, transaction);
    if (inserted.length && row.snapshot) {
      const { features, expires_at: snapshotExpiry } = row.snapshot;
      const expires = new Date(Math.min(row.expires_at.getTime(), Date.parse(snapshotExpiry),
        Date.parse(features.ranked_at) + retention.behavioralEvidenceMaxMs));
      if (expires > now) await query(`INSERT INTO ai_data.matching_feature_snapshots(event_id,consent_scope,features,expires_at)
        VALUES ($id,$scope,$snapshot::jsonb,$expires) ON CONFLICT DO NOTHING`, {
        ...bind, snapshot: JSON.stringify(features), expires,
      }, transaction);
    }
    await query(`UPDATE ai_data.matching_event_outbox SET processed_at=clock_timestamp(),lease_token=NULL,
      lease_until=NULL,event_data=NULL,snapshot=NULL,last_error=NULL WHERE event_id=$id AND consent_scope=$scope`, bind, transaction);
    return 'processed';
  });
}

async function retryClaim(claim) {
  // Keep failure descriptions categorical. Never serialize the failing query or payload.
  await sequelize.transaction(async transaction => {
    const changed = await query(`UPDATE ai_data.matching_event_outbox SET lease_token=NULL,lease_until=NULL,
      next_attempt_at=clock_timestamp()+least(300, power(2,least(8,attempts))) * interval '1 second',
      last_error='processing_error' WHERE event_id=$id AND consent_scope=$scope AND lease_token=$token
      RETURNING event_id`, claimBind(claim), transaction);
    if (changed.length) await query('UPDATE ai_data.matching_event_metrics SET worker_errors=worker_errors+1', {}, transaction);
  });
}

async function runWorkerOnce(options = workerConfig()) {
  await query('UPDATE ai_data.matching_event_metrics SET last_heartbeat=clock_timestamp()', {});
  const claims = await claimEvents(options);
  let processed = 0;
  let errors = 0;
  for (const claim of claims) {
    try {
      if (await processClaim(claim) === 'processed') processed++;
    } catch {
      errors++;
      await retryClaim(claim);
    }
  }
  return { claimed: claims.length, processed, errors };
}

function workerAlerts(worker, config) {
  const alerts = [];
  if (worker.heartbeat_age_ms === null || worker.heartbeat_age_ms > config.heartbeatAlertMs) alerts.push('worker_heartbeat_stale');
  if (worker.backlog >= config.backlogAlert || worker.oldest_ms >= config.ageAlertMs) alerts.push('outbox_backlog');
  if (worker.retrying) alerts.push('processing_errors');
  return alerts;
}

async function getWorkerHealth(config = workerConfig()) {
  // No event/feature scan or user-specific data on the health probe.
  const { getSocialWorkerHealth } = require('./matchingSocialEvidence.service');
  const [[row], social] = await Promise.all([query(`SELECT last_heartbeat,
    (extract(epoch FROM clock_timestamp()-last_heartbeat)*1000)::float8 AS heartbeat_age_ms, q.*
    FROM ai_data.matching_event_metrics CROSS JOIN LATERAL (
      SELECT count(*)::int AS backlog,count(*) FILTER (WHERE lease_until>clock_timestamp())::int AS leased,
        count(*) FILTER (WHERE last_error IS NOT NULL)::int AS retrying,
        count(*) FILTER (WHERE expires_at<=clock_timestamp())::int AS expired_pending,
        coalesce(extract(epoch FROM clock_timestamp()-min(received_at))*1000,0)::float8 AS oldest_ms
        FROM ai_data.matching_event_outbox WHERE processed_at IS NULL
    ) q`, {}), getSocialWorkerHealth()]);
  const alerts = workerAlerts(row, config);
  if (social.backlog >= config.backlogAlert || social.oldest_ms >= config.ageAlertMs) alerts.push('social_outbox_backlog');
  if (social.retrying) alerts.push('social_processing_errors');
  return { worker: row, social_worker: social, alerts };
}

async function getEventStats() {
  const { getSocialEvidenceStats } = require('./matchingSocialEvidence.service');
  const [types, [state], health, [ledger], social, [claims]] = await Promise.all([
    query(`SELECT event_type,count(DISTINCT occurrence_id)::int AS total,count(*)::int AS scope_rows FROM ai_data.matching_event_ledger
      GROUP BY event_type`, {}),
    query('SELECT * FROM ai_data.matching_event_metrics', {}), getWorkerHealth(),
    query(`SELECT count(DISTINCT occurrence_id) FILTER (WHERE event_data->'payload'->>'attribution'='unknown')::int AS unknown,
      count(DISTINCT occurrence_id) FILTER (WHERE s.event_id IS NOT NULL)::int AS snapshots,
      count(DISTINCT occurrence_id) FILTER (WHERE event_type='slate_served' AND event_data->>'surface'='DISCOVER')::int AS ranked_serves,
      percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM available_at-received_at)*1000) AS p50,
      percentile_cont(0.95) WITHIN GROUP (ORDER BY extract(epoch FROM available_at-received_at)*1000) AS p95
      FROM ai_data.matching_event_ledger l LEFT JOIN ai_data.matching_feature_snapshots s USING(event_id,consent_scope)`, {}),
    getSocialEvidenceStats(),
    query(`SELECT coalesce(sum(attempts),0)::float8 AS total,
      coalesce(sum(greatest(attempts-1,0)),0)::float8 AS retried
      FROM ai_data.matching_event_outbox`, {}),
  ]);
  const counts = Object.fromEntries(EVENT_TYPES.map(type => [type, types.find(row => row.event_type === type)?.total ?? 0]));
  return {
    schema_version: 2, schema_versions: [2, 3], event_counts: counts,
    scope_row_counts: Object.fromEntries(EVENT_TYPES.map(type => [type, types.find(row => row.event_type === type)?.scope_rows ?? 0])),
    impression_count: counts.card_impression,
    duplicate_scope_deliveries: Number(state.duplicate_count), consent_scope_rejections: Number(state.consent_rejections),
    unknown_attribution_count: ledger.unknown, worker_errors: Number(state.worker_errors),
    retained_outbox_claims: { ...claims, retry_rate: claims.total ? claims.retried / claims.total : 0 },
    ...health,
    processing_latency_ms: { p50: ledger.p50, p95: ledger.p95 },
    expired_records: { outbox: Number(state.expired_outbox), ledger: Number(state.expired_ledger), snapshots: Number(state.expired_snapshots) },
    feature_snapshot_coverage: { with_snapshot: ledger.snapshots, ranked_serves: ledger.ranked_serves },
    last_cleanup: state.last_cleanup, social_evidence: social,
  };
}

module.exports = { workerConfig, workerAlerts, claimEvents, processClaim, retryClaim, runWorkerOnce, getEventStats, getWorkerHealth };
