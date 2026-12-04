'use strict';

const { createHash } = require('node:crypto');
const { QueryTypes } = require('sequelize');
const { models, sequelize } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { readMatchingRetention } = require('../../../config/matchingRetention');
const { readInterestScoring } = require('../../../config/matchingInterestScoring');
const { withSocialEvidence, lockSocialActor } = require('./matchingSocialEvidence.service');
const { controlKey, scoreInterestEvidence, validTopic } = require('./matchingInterestScoring');

const datingScope = 'dating_personalization';
const controlsTable = 'ai_data.matching_interest_controls';
const evidenceTable = 'ai_data.matching_dating_interest_evidence';
const states = ['normal', 'reduced', 'suppressed'];
const sources = ['social', 'dating'];
const query = (sql, bind, transaction) => sequelize.query(sql, { type: QueryTypes.SELECT, bind, transaction, logging: false });

async function readDatingEvidence(userId, at, transaction) {
  return query(`
    SELECT e.swipe_id AS revision,e.subject_id AS source_key,e.topic_ids,e.taxonomy_version,
      e.consent_epoch,e.occurred_at,e.available_at,e.expires_at,'dating_swipe' AS source_type
      FROM ${evidenceTable} e
      JOIN ai_data.matching_consents a ON a.user_id=e.actor_id AND a.scope=$scope AND a.granted
        AND a.epoch=e.consent_epoch AND a.granted_at<=e.occurred_at
      JOIN ai_data.matching_consents b ON b.user_id=e.subject_id AND b.scope=$scope AND b.granted
        AND b.epoch=e.subject_consent_epoch AND b.granted_at<=e.occurred_at
      JOIN account.users au ON au.user_id=e.actor_id JOIN account.accounts aa ON aa.account_id=au.account_id AND aa.is_active
      JOIN account.users u ON u.user_id=e.subject_id JOIN account.accounts ac ON ac.account_id=u.account_id AND ac.is_active
      WHERE e.actor_id=$user AND e.expires_at>$at AND e.occurred_at>$cutoff AND e.available_at<=statement_timestamp()
      ORDER BY e.swipe_id FOR SHARE OF e
  `, { user: userId, scope: datingScope, at, cutoff: new Date(at.getTime() - readMatchingRetention().behavioralEvidenceMaxMs) }, transaction);
}

function evidenceRevision(policy, social, dating, controls) {
  const rows = group => group.map(e => [e.source_type, e.source_key, e.revision, e.consent_epoch]).sort();
  const actions = controls.map(row => [row.source, row.topic_id, row.state, row.ignore_before]);
  return createHash('sha256').update(JSON.stringify([policy, rows(social), rows(dating), actions])).digest('base64url');
}

async function withMatchingInterests(userId, use, options = {}) {
  const { transaction, includeDeclared = true, asOf } = options;
  const policy = readInterestScoring();
  return withSocialEvidence(userId, async (socialRows, tx) => {
    const now = new Date();
    const calculatedAt = asOf ?? now;
    const social = socialRows.map(row => ({ ...row, revision: row.source_revision, topic_ids: [row.topic_id] }));
    const dating = await readDatingEvidence(userId, now, tx);
    const rows = await query(`SELECT source,topic_id,state,ignore_before FROM ${controlsTable}
      WHERE user_id=$user ORDER BY source,topic_id`, { user: userId }, tx);
    const controls = new Map(rows.map(row => [controlKey(row.source, row.topic_id), row]));
    let declared = [];
    if (includeDeclared) {
      const profile = await models.DatingProfile.findOne({
        attributes: ['interest_tags'], where: { user_id: userId }, transaction: tx,
      });
      declared = (profile?.interest_tags ?? []).filter(validTopic);
    }
    const profile = {
      version: 1,
      scoring_version: policy.version,
      calculated_at: calculatedAt,
      declared_interests: declared,
      learned_social_interests: scoreInterestEvidence(userId, 'social', social, controls, calculatedAt, policy),
      learned_dating_preferences: scoreInterestEvidence(userId, 'dating', dating, controls, calculatedAt, policy),
      controls: rows.filter(row => row.state !== 'normal').map(({ source, topic_id, state }) => ({ source, topic_id, state })),
    };
    return use(profile, tx, { revision: evidenceRevision(policy, social, dating, rows) });
  }, { transaction });
}

function validateInterestControl(body) {
  const { source, topic_id: topic, state } = body || {};
  if (!sources.includes(source) || !validTopic(topic) || !states.includes(state) || Object.keys(body).length !== 3) {
    throw ApiError.badRequest('Cần nguồn, chủ đề và lựa chọn sở thích hợp lệ.');
  }
  return { source, topic, state };
}

async function updateInterestControl(userId, body) {
  const input = validateInterestControl(body);
  return sequelize.transaction(async transaction => {
    if (!await lockSocialActor(userId, transaction)) throw ApiError.notFound('Không tìm thấy người dùng.');
    await query(`
      INSERT INTO ${controlsTable} AS c (user_id,source,topic_id,state,ignore_before)
        VALUES ($user,$source,$topic,$state,CASE WHEN $state='suppressed' THEN clock_timestamp() END)
      ON CONFLICT (user_id,source,topic_id) DO UPDATE
        SET state=EXCLUDED.state,updated_at=clock_timestamp(),
          ignore_before=CASE WHEN c.state='suppressed' OR EXCLUDED.state='suppressed'
            THEN clock_timestamp() ELSE c.ignore_before END
        WHERE c.state<>EXCLUDED.state
    `, { user: userId, ...input }, transaction);
    return withMatchingInterests(userId, profile => profile, { transaction });
  });
}

async function revokeDatingInterestEvidence(userId, transaction) {
  await query(`DELETE FROM ${evidenceTable} WHERE actor_id=$user OR subject_id=$user`, { user: userId }, transaction);
}

async function purgeDatingInterestEvidence(now, transaction) {
  const [{ count }] = await query(`WITH removed AS (DELETE FROM ${evidenceTable}
    WHERE expires_at<=$now OR occurred_at<=$cutoff RETURNING 1) SELECT count(*)::int FROM removed`,
  { now, cutoff: new Date(now.getTime() - readMatchingRetention().behavioralEvidenceMaxMs) }, transaction);
  return count;
}

async function getInterestStats() {
  const policy = readInterestScoring();
  const cutoff = new Date(Date.now() - readMatchingRetention().behavioralEvidenceMaxMs);
  const [scopes, controlRows] = await Promise.all([
    query(`
      WITH social AS (
        SELECT e.source_type,e.user_id,e.source_key,e.occurred_at,e.available_at
        FROM ai_data.matching_social_evidence_records e
        JOIN ai_data.matching_consents c ON c.user_id=e.user_id AND c.scope='social_personalization'
          AND c.granted AND c.epoch=e.consent_epoch AND c.granted_at<=e.occurred_at
        JOIN content.posts p ON p.post_id=e.source_key AND p.visibility='PUBLIC' AND NOT p.is_deleted
        WHERE e.expires_at>clock_timestamp() AND e.occurred_at>$cutoff
      ), dating AS (
        SELECT 'dating_swipe' AS source_type,e.actor_id AS user_id,e.subject_id AS source_key,e.occurred_at,e.available_at
        FROM ${evidenceTable} e
        JOIN ai_data.matching_consents a ON a.user_id=e.actor_id AND a.scope='dating_personalization'
          AND a.granted AND a.epoch=e.consent_epoch AND a.granted_at<=e.occurred_at
        JOIN ai_data.matching_consents s ON s.user_id=e.subject_id AND s.scope='dating_personalization'
          AND s.granted AND s.epoch=e.subject_consent_epoch AND s.granted_at<=e.occurred_at
        WHERE e.expires_at>clock_timestamp() AND e.occurred_at>$cutoff
      )
      SELECT source_type,count(*)::int AS evidence_count,count(DISTINCT user_id)::int AS user_count,
        count(DISTINCT (user_id,source_key))::int AS independent_source_count,max(occurred_at) AS newest_evidence_at,
        extract(epoch FROM statement_timestamp()-max(occurred_at))::float8 AS newest_evidence_age_seconds,
        percentile_cont(.5) WITHIN GROUP (ORDER BY extract(epoch FROM available_at-occurred_at)*1000) AS availability_p50_ms,
        percentile_cont(.95) WITHIN GROUP (ORDER BY extract(epoch FROM available_at-occurred_at)*1000) AS availability_p95_ms
      FROM (SELECT * FROM social UNION ALL SELECT * FROM dating) sources GROUP BY source_type ORDER BY source_type
    `, { cutoff }),
    query(`SELECT source,state,count(*)::int AS count FROM ${controlsTable} GROUP BY source,state ORDER BY source,state`, {}),
  ]);
  return { mode: 'read_through', scoring: policy, current_evidence_by_source: scopes, topic_controls: controlRows };
}

module.exports = {
  withMatchingInterests, validateInterestControl, updateInterestControl, revokeDatingInterestEvidence, purgeDatingInterestEvidence, getInterestStats,
};
