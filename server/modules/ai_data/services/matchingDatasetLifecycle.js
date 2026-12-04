'use strict';

const { sequelize } = require('../../../utils/modelRegistry');
const { readMatchingRetention } = require('../../../config/matchingRetention');

const retainedPredicate = `(expires_at IS NULL OR expires_at>$now)
  AND coalesce((manifest->'source_lineage'->>'oldest_event_at')::timestamptz>$rawCutoff,true)
  AND coalesce((manifest->'source_lineage'->>'oldest_snapshot_at')::timestamptz>$snapshotCutoff,true)`;

function datasetRetentionBindings(now = new Date()) {
  const limits = readMatchingRetention();
  return { now, rawCutoff: new Date(now.getTime() - limits.rawBehaviorMs),
    snapshotCutoff: new Date(now.getTime() - limits.behavioralEvidenceMaxMs) };
}

function lockDatasets(transaction, shared = false) {
  const lock = shared ? 'pg_advisory_xact_lock_shared' : 'pg_advisory_xact_lock';
  return sequelize.query(`SELECT ${lock}(32619,25)`, { transaction, logging: false });
}

async function invalidateDatasets(reason, bind, transaction) {
  await lockDatasets(transaction);
  const filter = reason === 'revoke'
    ? 'dataset_id IN (SELECT dataset_id FROM ai_data.matching_dataset_participants WHERE user_id=$userId)'
    : `NOT (${retainedPredicate})`;
  const parameters = reason === 'revoke' ? bind : datasetRetentionBindings(bind.now);
  const [result] = await sequelize.query(`WITH invalid AS (
    UPDATE ai_data.matching_dataset_registry SET document=NULL,invalidated_at=clock_timestamp(),invalidation_reason=$reason
    WHERE invalidated_at IS NULL AND ${filter} RETURNING dataset_id
  ), erased AS (
    DELETE FROM ai_data.matching_dataset_participants WHERE dataset_id IN (SELECT dataset_id FROM invalid)
  ) SELECT count(*)::int AS n FROM invalid`, { transaction, bind: { ...parameters, reason }, logging: false });
  return result[0].n;
}

module.exports = { lockDatasets, invalidateDatasets, retainedPredicate, datasetRetentionBindings };
