'use strict';

const { createHmac, randomUUID } = require('node:crypto');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { QueryTypes } = require('sequelize');
const { sequelize, models } = require('../utils/modelRegistry');
const { lockDatasets, retainedPredicate, datasetRetentionBindings } = require('../modules/ai_data/services/matchingDatasetLifecycle');
const { readMatchingRetention } = require('../config/matchingRetention');
const { getWorkerHealth } = require('../modules/ai_data/services/matchingEventWorker.service');

const evaluation = 'evaluation_training';
const root = path.resolve(__dirname, '../..');
const select = (sql, bind, transaction) => sequelize.query(sql, { type: QueryTypes.SELECT, bind, transaction, logging: false });
const fields = (data, allow) => Object.fromEntries(allow.filter(key => Object.hasOwn(data, key)).map(key => [key, data[key]]));
const participants = `SELECT u.user_id,c.epoch,c.granted_at FROM ai_data.matching_dataset_enrollment enrollment
  JOIN account.users u USING(user_id) JOIN account.accounts a USING(account_id)
  JOIN ai_data.matching_consents c USING(user_id)
  WHERE a.is_active AND a.is_email_verified AND c.scope='evaluation_training' AND c.granted
    AND greatest(enrollment.verified_at,c.granted_at) <= $asOf`;
const allowed = `${participants}
    AND a.email !~* '(@example\\.(test|com|org|net)$|\\.(test|invalid|localhost)$|^(qa|demo|fixture|synthetic|mock|seed)[+._-])'
    AND a.username !~* '(^|[._-])(qa|demo|fixture|synthetic|mock|seed)([._-]|[0-9]|$)'`;
const qaAllowed = `${participants} AND a.email LIKE '%@example.test' AND a.username LIKE 'qa-m9-%'`;

function project(row, key, id) {
  const token = (domain, value) => value == null ? undefined
    : createHmac('sha256', key).update(JSON.stringify([id, domain, value])).digest('hex');
  const context = row.event_data;
  const p = context.payload;
  const snapshot = row.features;
  return {
    key: token('event', row.occurrence_id), type: row.event_type,
    actor: token('participant', row.actor_id), subject: token('participant', row.subject_id),
    pair: token('pair', row.pair_id), occurred_at: row.occurred_at, available_at: row.available_at,
    expires_at: row.source_expiry, authorized: true,
    // Without a complete original slate count, conservatively skip grouped ranking metrics.
    slate_size: 0, slate_size_unknown: true,
    data: { ...fields(context, ['surface', 'position', 'policy_version']),
      slate: token('slate', context.slate_id), presentation: token('presentation', context.presentation_id),
      payload: { ...fields(p, ['direction', 'attribution', 'conversation_origin', 'message_type', 'introduction_at',
        'selection_probability', 'position_probability_given_selection', 'eligible_pool_size', 'exploration_pool_size']),
      match_key: token('match', p.match_id), message_key: token('message', p.message_id),
      presentation: token('presentation', p.presentation_id) } },
    snapshot: snapshot && fields(snapshot, ['ranked_at', 'reverse_preference', 'goal_compatibility', 'shared_interest_count',
      'viewer_interests_missing', 'subject_interests_missing', 'mutual_friends_count']),
  };
}

function python(request) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.MATCHING_PYTHON || (process.platform === 'win32' ? 'python' : 'python3'),
      ['-m', 'ml.gan_matching', '_bridge'], { cwd: root, stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    const output = [];
    let size = 0;
    const cap = 160 * 1024 * 1024;
    child.stdout.on('data', chunk => {
      size += chunk.length;
      if (size > cap) child.kill();
      else output.push(chunk);
    });
    child.stdin.on('error', reject);
    child.on('error', reject);
    child.on('close', code => code === 0 ? resolve(Buffer.concat(output).toString('utf8').trim())
      : reject(new Error('Offline pipeline rejected input or exceeded capacity')));
    child.stdin.end(request, 'utf8');
  });
}

async function exportReal({ qaFixture = false } = {}) {
  if (qaFixture) require('../tests/fixtures/matchingTestDatabase.cjs');
  const key = process.env.MATCHING_DATASET_KEY;
  if (!key || Buffer.byteLength(key) < 32) throw new Error('Set a dedicated MATCHING_DATASET_KEY of at least 32 bytes');
  const health = await getWorkerHealth();
  return sequelize.transaction(async transaction => {
    // Coordinate snapshot publication with revoke and retention.
    await lockDatasets(transaction);
    const asOf = new Date();
    const { rawBehaviorMs, behavioralEvidenceMaxMs } = readMatchingRetention();
    const bind = { asOf, scope: evaluation, rawDaysMs: rawBehaviorMs, evidenceMs: behavioralEvidenceMaxMs,
      rawCutoff: new Date(asOf - rawBehaviorMs), evidenceCutoff: new Date(asOf - behavioralEvidenceMaxMs) };
    const [{ pending, excluded, rows }] = await select(`WITH allowed AS (${qaFixture ? qaAllowed : allowed}), audit AS (SELECT (
        SELECT count(*)::int FROM ai_data.matching_event_outbox q JOIN allowed a ON a.user_id=q.actor_id
        JOIN allowed b ON b.user_id=q.subject_id WHERE q.consent_scope=$scope AND q.processed_at IS NULL
        AND q.occurred_at>$rawCutoff AND q.expires_at>$asOf
      ) AS pending, (
        SELECT count(*)::int FROM ai_data.matching_event_ledger e
        LEFT JOIN allowed a ON a.user_id=e.actor_id AND a.epoch=e.consent_epoch AND a.granted_at<=e.occurred_at
        LEFT JOIN allowed b ON b.user_id=e.subject_id AND b.epoch=e.subject_consent_epoch AND b.granted_at<=e.occurred_at
        WHERE e.consent_scope=$scope AND (a.user_id IS NULL OR b.user_id IS NULL)
      ) AS excluded), eligible AS (
        SELECT e.occurrence_id,e.event_type,e.event_data,e.actor_id,e.subject_id,e.pair_id,e.occurred_at,e.available_at,
          e.consent_epoch,e.subject_consent_epoch,s.features,
          least(e.expires_at,e.occurred_at+$rawDaysMs::double precision*interval '1 millisecond', s.expires_at,
            (s.features->>'ranked_at')::timestamptz+$evidenceMs::double precision*interval '1 millisecond') AS source_expiry
        FROM ai_data.matching_event_ledger e
        JOIN allowed a ON a.user_id=e.actor_id AND a.epoch=e.consent_epoch AND a.granted_at<=e.occurred_at
        JOIN allowed b ON b.user_id=e.subject_id AND b.epoch=e.subject_consent_epoch AND b.granted_at<=e.occurred_at
        LEFT JOIN ai_data.matching_feature_snapshots s ON s.event_id=e.event_id AND s.consent_scope=e.consent_scope
          AND s.expires_at>$asOf AND (s.features->>'ranked_at')::timestamptz>$evidenceCutoff
        WHERE e.consent_scope=$scope AND e.available_at<=$asOf AND e.occurred_at>$rawCutoff AND e.expires_at>$asOf
        ORDER BY e.occurred_at,e.event_id LIMIT 50001
      ) SELECT audit.*,coalesce((SELECT jsonb_agg(eligible ORDER BY occurred_at,occurrence_id) FROM eligible),'[]') rows
      FROM audit`, bind, transaction);
    if ((rows.length || pending) && (pending || health.alerts.includes('worker_heartbeat_stale'))) {
      throw new Error('NOT_READY: pending evaluation events or stale worker heartbeat');
    }
    if (rows.length > 50000) throw new Error('Dataset exceeds current export cap');
    const datasetID = randomUUID();
    const audit = { consent_or_provenance_exclusions: excluded, pending_evaluation: pending,
      worker_alerts: health.alerts, continuous_tracking_verified: false };
    const document = await python(JSON.stringify({ events: rows.map(row => project({
      ...row, occurred_at: new Date(row.occurred_at), available_at: new Date(row.available_at), source_expiry: new Date(row.source_expiry),
    }, key, datasetID)),
      as_of: asOf, dataset_id: datasetID, audit, source_kind: qaFixture ? 'qa_fixture' : 'real' }));
    const { manifest, quality, readiness } = JSON.parse(document);
    if (qaFixture) {
      if (manifest.source_kind !== 'qa_fixture') throw new Error('Invalid QA provenance');
      return { manifest, quality, readiness };
    }
    if (manifest.source_kind !== 'real' || manifest.dataset_id !== datasetID) throw new Error('Invalid dataset provenance');
    if (manifest.retention_expiry && new Date(manifest.retention_expiry) <= Date.now()) throw new Error('Dataset source expired during export');
    const { record_count: count } = manifest;
    await models.AiDataset.create({ dataset_id: datasetID, name: 'Gần Matching ' + datasetID, type: 'matching_real_v1',
      record_count: count }, { transaction });
    await select(`INSERT INTO ai_data.matching_dataset_registry (dataset_id,source_kind,manifest,document,expires_at)
      VALUES($id,'real',$manifest::jsonb,$document,$expiry)`, { id: datasetID, manifest: JSON.stringify(manifest), document,
      expiry: manifest.retention_expiry }, transaction);
    const people = new Map();
    for (const row of rows) {
      people.set(row.actor_id, row.consent_epoch);
      people.set(row.subject_id, row.subject_consent_epoch);
    }
    if (people.size) await select(`INSERT INTO ai_data.matching_dataset_participants
       SELECT $id,user_id,epoch FROM jsonb_to_recordset($people::jsonb) AS p(user_id varchar,epoch integer)`,
    { id: datasetID, people: JSON.stringify([...people].map(([user_id, epoch]) => ({ user_id, epoch }))) }, transaction);
    return { manifest, quality, readiness };
  });
}

async function withDataset(id, work) {
  return sequelize.transaction(async transaction => {
    await lockDatasets(transaction, true);
    const [row] = await select(`WITH allowed AS (${allowed})
      SELECT r.document FROM ai_data.matching_dataset_registry r WHERE r.dataset_id=$id AND r.invalidated_at IS NULL
        AND ${retainedPredicate}
        AND NOT EXISTS(SELECT 1 FROM ai_data.matching_dataset_participants p
          LEFT JOIN allowed a ON a.user_id=p.user_id AND a.epoch=p.consent_epoch
          WHERE p.dataset_id=r.dataset_id AND a.user_id IS NULL) FOR SHARE OF r`,
    { id, asOf: new Date(), ...datasetRetentionBindings() }, transaction);
    if (!row) throw new Error('Dataset unavailable, expired or invalidated');
    return work(row.document);
  });
}

async function main() {
  const [, , action, id] = process.argv;
  if (process.env.NODE_ENV === 'test') require('../tests/fixtures/matchingTestDatabase.cjs');
  if (!['test', 'development'].includes(process.env.NODE_ENV) ||
      !['127.0.0.1', 'localhost', '::1'].includes(sequelize.config.host)) throw new Error('Dataset CLI requires local development or isolated QA');
  if (action === 'export-real' && !id) return exportReal();
  if (!id || !/^[a-f0-9-]{36}$/i.test(id)) throw new Error('Provide registered dataset UUID');
  if (action === 'evaluate' || action === 'validate' || action === 'readiness') {
    return withDataset(id, async document => JSON.parse(await python(`{"operation":"${action}","document":${document}}`)));
  }
  throw new Error('Expected export-real, evaluate, validate or readiness');
}

if (require.main === module) main().then(result => console.log(JSON.stringify(result, null, 2)))
  .catch(error => {
    // Prevent SQL, source IDs or evidence from appearing in tool output.
    console.error(error.name?.startsWith('Sequelize') ? 'Dataset database operation failed' : error.message);
    process.exitCode = 1;
  }).finally(() => sequelize.close());

module.exports = { exportReal, withDataset };
