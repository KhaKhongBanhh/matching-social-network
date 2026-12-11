'use strict';

const { QueryTypes } = require('sequelize');
const { sequelize } = require('../../../utils/modelRegistry');
const { readMatchingRetention } = require('../../../config/matchingRetention');

async function recordWorkerSample(health, failed) {
  await sequelize.query(`INSERT INTO ai_data.matching_tracking_health (kind,worker_healthy,backlog,failed_cycles)
    VALUES('worker_sample',$healthy,$backlog,$fail)`, {
    bind: { healthy: !failed && !health.alerts.length,
      backlog: health.worker.backlog + health.social_worker.backlog, fail: Number(failed) }, logging: false,
  });
}

async function marker(kind) {
  if (!['pause', 'resume'].includes(kind)) throw new Error('Invalid tracking marker');
  await sequelize.query('INSERT INTO ai_data.matching_tracking_health(kind) VALUES($kind)', { bind: { kind }, logging: false });
}

async function trackingStatus() {
  const [status] = await sequelize.query(`WITH samples AS (
    SELECT *,lag(sampled_at) OVER(ORDER BY sampled_at) prior FROM ai_data.matching_tracking_health WHERE kind='worker_sample'
  ) SELECT count(*)::int AS samples,min(sampled_at) AS first_sample,max(sampled_at) AS last_sample,
    count(*) FILTER(WHERE NOT worker_healthy)::int AS unhealthy_samples,
    count(*) FILTER(WHERE sampled_at-prior>interval '2 minutes')::int AS gaps,
    coalesce(sum(failed_cycles),0)::int AS failure_indicators,max(backlog) AS peak_backlog,
    (SELECT kind FROM ai_data.matching_tracking_health WHERE kind IN ('pause','resume') ORDER BY sampled_at DESC LIMIT 1) AS marker
    FROM samples`, { type: QueryTypes.SELECT, logging: false });
  const intervals = await sequelize.query(`WITH changes AS (
    SELECT sampled_at,kind,worker_healthy,backlog,failed_cycles,
      lead(sampled_at) OVER(ORDER BY sampled_at,sample_id) AS next_sample
    FROM ai_data.matching_tracking_health
  ) SELECT sampled_at AS starts_at, least(next_sample,sampled_at+interval '2 minutes') AS ends_at,
    CASE WHEN kind IN ('pause','resume') THEN kind
         WHEN worker_healthy AND backlog=0 THEN 'worker_observed'
         ELSE 'worker_degraded' END AS state
    FROM changes ORDER BY sampled_at DESC LIMIT 20`, { type: QueryTypes.SELECT, logging: false });
  return { ...status, intervals, continuous_tracking_verified: false,
    limitations: 'Worker samples and operator markers do not verify end-to-end or participant consent coverage' };
}

async function purgeTrackingHealth(now, transaction) {
  await sequelize.query('DELETE FROM ai_data.matching_tracking_health WHERE sampled_at<$cutoff', {
    bind: { cutoff: new Date(now - readMatchingRetention().rawBehaviorMs) }, transaction, logging: false,
  });
}

module.exports = { recordWorkerSample, marker, trackingStatus, purgeTrackingHealth };
