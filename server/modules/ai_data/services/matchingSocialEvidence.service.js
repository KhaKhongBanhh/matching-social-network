'use strict';

const { randomUUID } = require('node:crypto');
const { QueryTypes } = require('sequelize');
const { models, sequelize } = require('../../../utils/modelRegistry');
const { readMatchingRetention } = require('../../../config/matchingRetention');
const { socialTopics, taxonomyVersion } = require('./matchingSocialTopics');
const { isBlockedEither } = require('../../friend/helpers/friend.helper');

const scope = 'social_personalization';
const authored = 'public_hashtag';
const saved = 'saved_public_post';
const sources = 'ai_data.matching_social_sources';
const evidence = 'ai_data.matching_social_evidence';
const metrics = 'ai_data.matching_social_metrics';
const query = (sql, bind = {}, transaction) => sequelize.query(sql, {
  type: QueryTypes.SELECT, bind, transaction, logging: false,
});

async function lockSocialActor(userId, transaction) {
  return models.User.findByPk(userId, {
    attributes: ['user_id', 'account_id'], transaction, lock: transaction.LOCK.UPDATE,
  });
}

async function postTopics(postId, transaction) {
  const tags = await query(`SELECT h.name FROM content.post_hashtags ph JOIN content.hashtags h USING (hashtag_id)
    WHERE ph.post_id=$post`, { post: postId }, transaction);
  return socialTopics(tags.map(row => row.name));
}

async function grantAt(user, at, transaction) {
  return models.MatchingConsent.findOne({
    attributes: ['epoch', 'granted_at'], where: { user_id: user, scope, granted: true }, transaction,
  }).then(row => row?.granted_at <= at ? row.epoch : null);
}

async function countChange(column, n, transaction) {
  if (n) await query(`UPDATE ${metrics} SET ${column}=${column}+$n`, { n }, transaction);
}

async function withdraw(condition, bind, transaction, metric = 'withdrawn_revisions') {
  const [{ n }] = await query(`WITH removed AS (DELETE FROM ${sources} WHERE ${condition} RETURNING 1)
    SELECT count(*)::int AS n FROM removed`, bind, transaction);
  await countChange(metric, n, transaction);
  return n;
}

async function queueSource(user, type, post, topic, occurredAt, transaction) {
  if (!topic) return;
  const grant = await grantAt(user, occurredAt, transaction);
  if (!grant) {
    await countChange('consent_rejections', 1, transaction);
    return;
  }
  const expires = new Date(occurredAt.getTime() + readMatchingRetention().behavioralEvidenceMaxMs);
  await query(`INSERT INTO ${sources}
    (user_id,source_type,source_key,topic_id,taxonomy_version,occurred_at,expires_at,consent_epoch)
    VALUES ($user,$type,$post,$topic,$taxonomy,$occurredAt,$expires,$grant)
    ON CONFLICT(user_id,source_type,source_key) DO NOTHING`,
  { user, type, post, topic, taxonomy: taxonomyVersion, occurredAt, expires, grant }, transaction);
}

// Content writers hold the user lock, then the post lock. New posts are
// already private to their creating transaction. Revocation locks just the user.
async function syncPublicPost(post, previousVisibility, previousHashtags, hashtags, transaction) {
  if (post.visibility !== 'PUBLIC') {
    if (previousVisibility === 'PUBLIC') await withdrawPostEvidence(post.post_id, transaction);
    return;
  }
  const before = previousVisibility === 'PUBLIC' ? socialTopics(previousHashtags) : [];
  const after = socialTopics(hashtags);
  if (before.join(',') === after.join(',')) return;
  if (before.some(topic => !after.includes(topic))) {
    await withdraw('source_key=$post AND NOT(topic_id=ANY($topics::text[]))',
      { post: post.post_id, topics: after }, transaction);
  }
  // Existing sources keep their original occurrence time and retained topic.
  // Only a newly added public topic or a publication is a new action.
  const topic = after.find(topic => !before.includes(topic));
  await queueSource(post.user_id, authored, post.post_id, topic, post.updatedAt, transaction);
}

async function capturePublicSave(post, userId, createdAt, transaction) {
  if (post.visibility !== 'PUBLIC') return;
  const topics = await postTopics(post.post_id, transaction);
  await queueSource(userId, saved, post.post_id, topics[0], createdAt, transaction);
}

function withdrawPostEvidence(post, transaction) {
  return withdraw('source_key=$post', { post }, transaction);
}

function withdrawSaveEvidence(post, user, transaction) {
  return withdraw('source_key=$post AND user_id=$user AND source_type=$type', { post, user, type: saved }, transaction);
}

function revokeSocialEvidence(userId, transaction) {
  if (!transaction) throw new Error('Social revoke needs a transaction');
  return withdraw('user_id=$user', { user: userId }, transaction);
}

async function purgeExpiredSocialEvidence(now, cutoff, transaction) {
  const evidenceCutoff = new Date(now.getTime() - readMatchingRetention().behavioralEvidenceMaxMs);
  const oldest = Math.max(cutoff.getTime(), evidenceCutoff.getTime());
  const n = await withdraw('expires_at<=$now OR occurred_at<=$cutoff',
    { now, cutoff: new Date(oldest) }, transaction, 'expired_revisions');
  return { socialSourceRevisions: n };
}

async function sourceMatches(row, post, transaction) {
  if (!post || post.is_deleted || post.visibility !== 'PUBLIC') return false;
  if (row.source_type === authored && post.user_id !== row.user_id) return false;
  if (row.source_type === saved) {
    if (await isBlockedEither(post.user_id, row.user_id, { transaction })) return false;
    if (!await models.SavedPost.findOne({
      where: { user_id: row.user_id, post_id: row.source_key }, attributes: ['save_id'], transaction,
    })) return false;
  }
  return (await postTopics(row.source_key, transaction)).includes(row.topic_id);
}

const leasePredicate = 'source_revision=$revision AND lease_token=$token AND lease_until>clock_timestamp() AND available_at IS NULL';

async function claimSocialSources({ limit = 16, leaseMs = 30_000 } = {}) {
  return query(`WITH due AS (
    SELECT source_revision FROM ${sources}
    WHERE available_at IS NULL AND next_attempt_at<=clock_timestamp() AND expires_at>clock_timestamp()
      AND (lease_until IS NULL OR lease_until<=clock_timestamp())
    ORDER BY next_attempt_at,source_revision LIMIT $limit FOR UPDATE SKIP LOCKED
  ) UPDATE ${sources} s SET lease_token=$token,attempts=attempts+1,
      lease_until=clock_timestamp()+$leaseMs::int*interval '1 millisecond'
    FROM due WHERE s.source_revision=due.source_revision
    RETURNING s.source_revision,s.user_id,s.source_key,s.lease_token`, { limit, leaseMs, token: randomUUID() });
}

function claimParams(claim) {
  return { revision: claim.source_revision, token: claim.lease_token };
}

async function processSocialClaim(claim) {
  const bind = claimParams(claim);
  return sequelize.transaction(async transaction => {
    const actor = await lockSocialActor(claim.user_id, transaction);
    if (!actor) return false;
    const post = await models.Post.findByPk(claim.source_key, {
      attributes: ['post_id', 'user_id', 'visibility', 'is_deleted'], transaction, lock: transaction.LOCK.SHARE,
    });
    const [row] = await query(`SELECT * FROM ${sources} WHERE ${leasePredicate} FOR UPDATE`, bind, transaction);
    if (!row) return false;
    const now = Date.now();
    const expired = row.expires_at.getTime() <= now
      || row.occurred_at.getTime() <= now - readMatchingRetention().behavioralEvidenceMaxMs;
    if (expired) {
      await withdraw('source_revision=$revision', bind, transaction, 'expired_revisions');
      return false;
    }
    const current = await grantAt(row.user_id, row.occurred_at, transaction);
    const active = await models.Account.count({ where: { account_id: actor.account_id, is_active: true }, transaction });
    if (current !== row.consent_epoch || !active) {
      await withdraw('source_revision=$revision', bind, transaction, 'consent_rejections');
      return false;
    }
    if (!await sourceMatches(row, post, transaction)) {
      await withdraw('source_revision=$revision', bind, transaction);
      return false;
    }
    await query(`INSERT INTO ${evidence}(source_revision) VALUES($revision) ON CONFLICT DO NOTHING`, bind, transaction);
    await query(`UPDATE ${sources} SET available_at=GREATEST(clock_timestamp(),occurred_at),lease_token=NULL,
      lease_until=NULL,last_error=NULL WHERE source_revision=$revision`, bind, transaction);
    return true;
  });
}

async function retrySocialClaim(claim) {
  return sequelize.transaction(async transaction => {
    const rows = await query(`UPDATE ${sources} SET lease_token=NULL,lease_until=NULL,last_error='processing_error',
      next_attempt_at=clock_timestamp()+least(300,power(2,least(8,attempts)))*interval '1 second'
      WHERE source_revision=$revision AND lease_token=$token RETURNING 1`, claimParams(claim), transaction);
    await countChange('worker_errors', rows.length, transaction);
  });
}

async function runSocialWorkerOnce(options) {
  const claims = await claimSocialSources(options);
  let processed = 0;
  let errors = 0;
  for (const claim of claims) {
    try {
      if (await processSocialClaim(claim)) processed++;
    } catch {
      errors++;
      await retrySocialClaim(claim);
    }
  }
  return { claimed: claims.length, processed, errors };
}

async function getSocialWorkerHealth() {
  const [row] = await query(`SELECT count(*) FILTER(WHERE available_at IS NULL)::int AS backlog,
    count(*) FILTER(WHERE lease_until>clock_timestamp())::int AS leased,
    count(*) FILTER(WHERE last_error IS NOT NULL)::int AS retrying,
    count(*) FILTER(WHERE available_at IS NULL AND expires_at<=clock_timestamp())::int AS expired_pending,
    coalesce(extract(epoch FROM clock_timestamp()-min(occurred_at) FILTER (WHERE available_at IS NULL))*1000,0) AS oldest_ms
    FROM ${sources}`);
  return { ...row, oldest_ms: Number(row.oldest_ms) };
}

async function getSocialEvidenceStats() {
  const [counts, [state], [latency], worker] = await Promise.all([
    query(`SELECT source_type,count(*)::int AS total FROM ai_data.matching_social_evidence_records
      WHERE expires_at>clock_timestamp() GROUP BY source_type`),
    query(`SELECT * FROM ${metrics}`),
    query(`SELECT percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM available_at-occurred_at)*1000) AS p50,
      percentile_cont(0.95) WITHIN GROUP (ORDER BY extract(epoch FROM available_at-occurred_at)*1000) AS p95
      FROM ${sources} WHERE available_at IS NOT NULL AND expires_at>clock_timestamp()`),
    getSocialWorkerHealth(),
  ]);
  return {
    active_by_source: Object.fromEntries([authored, saved].map(type => [type, counts.find(row => row.source_type === type)?.total ?? 0])),
    withdrawn_revisions: Number(state.withdrawn_revisions), expired_revisions: Number(state.expired_revisions),
    consent_rejections: Number(state.consent_rejections), worker_errors: Number(state.worker_errors),
    processing_latency_ms: latency, worker,
  };
}

// Future same-user consumers must read through this function. Holding the
// locks through the callback serializes evidence use with revoke/source edits.
async function withSocialEvidence(userId, use, { transaction: current } = {}) {
  const work = async transaction => {
    const actor = await lockSocialActor(userId, transaction);
    if (!actor || !await models.Account.count({ where: { account_id: actor.account_id, is_active: true }, transaction })) {
      return use([], transaction);
    }
    const grant = await models.MatchingConsent.findOne({ where: { user_id: userId, scope, granted: true }, transaction });
    if (!grant) return use([], transaction);
    const cutoff = new Date(Date.now() - readMatchingRetention().behavioralEvidenceMaxMs);
    const rows = await query(`SELECT e.evidence_id,s.user_id,s.source_type,s.source_key,s.topic_id,s.taxonomy_version,
        s.source_revision,s.occurred_at,s.available_at,s.expires_at,s.consent_epoch,
        ARRAY(SELECT h.name FROM content.post_hashtags ph JOIN content.hashtags h USING(hashtag_id)
          WHERE ph.post_id=p.post_id) AS current_hashtags
      FROM ${evidence} e JOIN ${sources} s USING(source_revision)
      JOIN content.posts p ON p.post_id=s.source_key
      WHERE s.user_id=$user AND s.consent_epoch=$epoch AND s.occurred_at>=$granted AND s.occurred_at>$cutoff
        AND s.expires_at>clock_timestamp() AND NOT p.is_deleted AND p.visibility='PUBLIC'
        AND ((s.source_type='public_hashtag' AND p.user_id=$user) OR
          (s.source_type='saved_public_post'
            AND EXISTS(SELECT 1 FROM content.saved_posts saved WHERE saved.user_id=$user AND saved.post_id=p.post_id)
            AND NOT EXISTS(SELECT 1 FROM friend.user_blocks b WHERE (b.blocker_id=$user AND b.blocked_id=p.user_id)
              OR (b.blocker_id=p.user_id AND b.blocked_id=$user))))
      ORDER BY p.post_id FOR SHARE OF p,s`, { user: userId, epoch: grant.epoch, granted: grant.granted_at, cutoff }, transaction);
    const valid = rows.flatMap(({ current_hashtags, ...row }) => socialTopics(current_hashtags).includes(row.topic_id)
      ? [{ ...row, evidence_status: 'active' }] : []);
    return use(valid, transaction);
  };
  return current ? work(current) : sequelize.transaction(work);
}

module.exports = {
  lockSocialActor, syncPublicPost, capturePublicSave, withdrawPostEvidence, withdrawSaveEvidence,
  revokeSocialEvidence, purgeExpiredSocialEvidence, claimSocialSources, processSocialClaim, runSocialWorkerOnce,
  getSocialWorkerHealth, getSocialEvidenceStats, withSocialEvidence,
};
