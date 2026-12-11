const { Op, fn, literal, where } = require('sequelize');
const { sequelize, models } = require('../../../utils/modelRegistry');
const { readMatchingRetention } = require('../../../config/matchingRetention');

const { RecommendationCache, RecommendationLog, UserBehaviorLog } = models;
const datingBehaviorActions = ['VIEW_DATING_PROF', 'SWIPE_RIGHT'];

// Legacy Dating records share their storage with other purposes.
const datingStore = {
  async revoke(userId, transaction) {
    const options = { transaction };
    await RecommendationLog.destroy({
      ...options,
      where: { type: 'DATING', [Op.or]: [{ user_id: userId }, { recommended_id: userId }] },
    });
    // The legacy cache stores parallel users/scores arrays. Invalidate the
    // whole result when a candidate appears in it.
    await RecommendationCache.destroy({
      ...options,
      where: {
        type: 'DATING',
        [Op.or]: [
          { user_id: userId },
          where(fn('jsonb_exists', literal('"recommendations" -> \'users\''), userId), true),
        ],
      },
    });
    await UserBehaviorLog.destroy({
      ...options,
      where: {
        action: datingBehaviorActions,
        [Op.or]: [{ user_id: userId }, { entity_type: 'USER', entity_id: userId }],
      },
    });
  },

  async expire(now, cutoff, transaction) {
    const oldest = { [Op.lte]: cutoff };
    return {
      recommendationLogs: await RecommendationLog.destroy({
        where: { type: 'DATING', createdAt: oldest }, transaction,
      }),
      recommendationCaches: await RecommendationCache.destroy({
        where: { type: 'DATING', [Op.or]: [{ expires_at: { [Op.lte]: now } }, { createdAt: oldest }] }, transaction,
      }),
      behaviorLogs: await UserBehaviorLog.destroy({
        where: { action: datingBehaviorActions, createdAt: oldest }, transaction,
      }),
    };
  },
};

const deletionAdapters = new Map([['dating_personalization', datingStore]]);

async function revokeMatchingData(userId, scope, transaction) {
  if (!transaction) throw new Error('Revocation cleanup requires a transaction');
  await deletionAdapters.get(scope)?.revoke(userId, transaction);
  if (scope === 'social_personalization') {
    const { revokeSocialEvidence } = require('./matchingSocialEvidence.service');
    await revokeSocialEvidence(userId, transaction);
  }
  if (!['dating_personalization', 'evaluation_training'].includes(scope)) return;
  if (scope === 'evaluation_training') {
    const { invalidateDatasets } = require('./matchingDatasetLifecycle');
    await invalidateDatasets('revoke', { userId }, transaction);
  }
  for (const table of ['matching_event_outbox', 'matching_event_ledger']) {
    // The ledger FK cascades to its immutable snapshot in this same transaction.
    await sequelize.query(`DELETE FROM ai_data.${table} WHERE consent_scope=$scope
      AND (actor_id=$userId OR subject_id=$userId)`, { bind: { scope, userId }, transaction, logging: false });
  }
  if (scope === 'evaluation_training') {
    await sequelize.query(`DELETE FROM ai_data.matching_conversation_attributions
      WHERE actor_id=$userId OR subject_id=$userId`, { bind: { userId }, transaction, logging: false });
  }
  if (scope === 'dating_personalization') {
    const { revokeDatingInterestEvidence } = require('./matchingInterestProfile.service');
    await revokeDatingInterestEvidence(userId, transaction);
  }
}

async function purgeExpiredMatchingData(now = new Date(), { ifDueMs } = {}) {
  const retention = readMatchingRetention();
  const cutoff = new Date(now.getTime() - retention.rawBehaviorMs);
  if (!Number.isFinite(cutoff.getTime())) throw new TypeError('Invalid retention cutoff');
  return sequelize.transaction(async transaction => {
    // Multiple worker instances and the one-shot retention command can coexist.
    await sequelize.query('SELECT pg_advisory_xact_lock(32619, 21)', { transaction, logging: false });
    if (ifDueMs !== undefined) {
      if (!Number.isSafeInteger(ifDueMs) || ifDueMs <= 0) throw new TypeError('Invalid cleanup interval');
      const [[schedule]] = await sequelize.query(`SELECT last_cleanup IS NULL OR
        last_cleanup + $ms::float8 * interval '1 millisecond' <= clock_timestamp() AS due
        FROM ai_data.matching_event_metrics`, { bind: { ms: ifDueMs }, transaction, logging: false });
      if (!schedule.due) return null;
    }
    const expired = await datingStore.expire(now, cutoff, transaction);
    const { invalidateDatasets } = require('./matchingDatasetLifecycle');
    expired.datasets = await invalidateDatasets('expiry', { now }, transaction);
    const { purgeTrackingHealth } = require('./matchingTrackingHealth');
    await purgeTrackingHealth(now, transaction);
    const options = { transaction, logging: false, bind: {
      now, cutoff, done: new Date(now.getTime() - retention.processedOutboxMs),
      evidence: new Date(now.getTime() - retention.behavioralEvidenceMaxMs),
    } };
    async function count(sql) {
      const [rows] = await sequelize.query(sql, options);
      return Number(rows[0].n);
    }
    expired.eventOutbox = await count(`WITH d AS (DELETE FROM ai_data.matching_event_outbox
      WHERE expires_at <= $now OR occurred_at <= $cutoff OR processed_at <= $done RETURNING 1)
      SELECT count(*) AS n FROM d`);
    expired.pendingSnapshots = await count(`WITH d AS (UPDATE ai_data.matching_event_outbox SET snapshot=NULL
      WHERE snapshot IS NOT NULL AND ((snapshot->>'expires_at')::timestamptz <= $now
        OR (snapshot->'features'->>'ranked_at')::timestamptz <= $evidence) RETURNING 1)
      SELECT count(*) AS n FROM d`);
    // Count snapshots before FK cascade. Apply both write-time and current lifetime limits.
    expired.featureSnapshots = await count(`SELECT count(*) AS n FROM ai_data.matching_feature_snapshots s
      JOIN ai_data.matching_event_ledger l USING(event_id,consent_scope)
      WHERE s.expires_at <= $now OR (s.features->>'ranked_at')::timestamptz <= $evidence
         OR l.expires_at <= $now OR l.occurred_at <= $cutoff`);
    expired.eventLedger = await count(`WITH d AS (DELETE FROM ai_data.matching_event_ledger
      WHERE expires_at <= $now OR occurred_at <= $cutoff RETURNING 1) SELECT count(*) AS n FROM d`);
    await sequelize.query(`DELETE FROM ai_data.matching_feature_snapshots WHERE expires_at <= $now
      OR (features->>'ranked_at')::timestamptz <= $evidence`, options);
    expired.conversationAttributions = await count(`WITH d AS (DELETE FROM ai_data.matching_conversation_attributions
      WHERE expires_at <= $now OR matched_at <= $cutoff RETURNING 1) SELECT count(*) AS n FROM d`);
    const { purgeExpiredSocialEvidence } = require('./matchingSocialEvidence.service');
    expired.social = await purgeExpiredSocialEvidence(now, cutoff, transaction);
    const { purgeDatingInterestEvidence } = require('./matchingInterestProfile.service');
    expired.datingInterestEvidence = await purgeDatingInterestEvidence(now, transaction);
    await sequelize.query(`UPDATE ai_data.matching_event_metrics SET expired_outbox=expired_outbox+$outbox,
      expired_ledger=expired_ledger+$ledger,expired_snapshots=expired_snapshots+$snapshots,last_cleanup=clock_timestamp()`, {
      bind: { outbox: expired.eventOutbox, ledger: expired.eventLedger, snapshots: expired.featureSnapshots },
      transaction, logging: false,
    });
    return expired;
  });
}

module.exports = { revokeMatchingData, purgeExpiredMatchingData };
