'use strict';

const { captureEvents, pairId, query } = require('./behavioralEvents.service');
const { withAuthorizedUse } = require('./matchingConsent.service');
const { readMatchingRetention } = require('../../../config/matchingRetention');
const { labelWindows } = require('../../../config/matchingPolicy');

const purpose = 'evaluation_training';
const dayMs = 86400000;
const matchWindowMs = labelWindows.matchDaysFromFirstView * dayMs;
const conversationWindowMs = labelWindows.conversationDaysFromMatch * dayMs;
const humanTypes = new Set(['TEXT', 'IMAGE', 'VIDEO', 'FILE', 'AUDIO']);

const verifiedIntroduction = `
  event_data->>'presentation_id' IS NOT NULL
  AND (event_type IN ('card_impression','detail_open') OR (
    event_type='swipe_committed' AND event_data->'payload'->>'attribution'='direct_interaction'
    AND event_data->'payload'->>'direction' IN ('RIGHT','SUPER')
  ))
`;

async function findIntroduction(actor, subject, at, transaction) {
  const bind = { pair: pairId(actor, subject), start: new Date(at.getTime() - matchWindowMs),
    cutoff: new Date(Date.now() - readMatchingRetention().rawBehaviorMs), at };
  // Both the pending outbox and consumed ledger represent committed M5 sources.
  // Use current grants and permit evidence from either direction of the pair.
  const fields = 'event_id, event_type, event_data, occurred_at, actor_id, subject_id, consent_epoch, subject_consent_epoch';
  const source = table => `SELECT ${fields} FROM ai_data.${table}
    WHERE pair_id=$pair AND consent_scope='evaluation_training'
      AND event_type IN ('card_impression','detail_open','swipe_committed')
      AND occurred_at >= $start AND occurred_at > $cutoff AND occurred_at <= $at AND expires_at > clock_timestamp()
      ${table === 'matching_event_outbox' ? 'AND processed_at IS NULL' : ''}
      AND ${verifiedIntroduction}`;
  const [row] = await query(`
    SELECT e.occurred_at,e.event_data FROM (${source('matching_event_ledger')}
      UNION ALL ${source('matching_event_outbox')}) e
    JOIN ai_data.matching_consents a ON a.user_id=e.actor_id AND a.scope='evaluation_training'
      AND a.granted AND a.epoch=e.consent_epoch AND a.granted_at <= e.occurred_at
    JOIN ai_data.matching_consents b ON b.user_id=e.subject_id AND b.scope='evaluation_training'
      AND b.granted AND b.epoch=e.subject_consent_epoch AND b.granted_at <= e.occurred_at
    ORDER BY occurred_at,event_id LIMIT 1`, bind, transaction);
  if (!row?.event_data.policy_version) return {};
  return { presentation_id: row.event_data.presentation_id, introduction_at: row.occurred_at.toISOString(),
    matching_source: row.event_data.surface, policy_version: row.event_data.policy_version };
}

async function recordMatch(actor, subject, match, direct, transaction) {
  const at = match.matched_at;
  const attribution = await findIntroduction(actor, subject, at, transaction);
  const payload = { match_id: match.match_id, conversation_id: direct.conversationId,
    conversation_origin: direct.created ? 'new' : 'reused', revision: 1, ...attribution };
  const [receipt] = await captureEvents([{
    event_type: 'match_created', actor_id: actor, subject_id: subject, occurred_at: at,
    business_key: 'match_created:' + match.match_id, payload,
  }], transaction);
  const epochs = receipt.epochs[purpose];
  if (!epochs) return;
  await query(`
    INSERT INTO ai_data.matching_conversation_attributions
      (match_id,pair_id,conversation_id,matched_at,conversation_origin,actor_id,subject_id,consent_epoch,
       subject_consent_epoch,expires_at,presentation_id,introduction_at,matching_source,policy_version)
    VALUES ($match,$pair,$conversation,$at,$origin,$actor,$subject,$actorEpoch,$subjectEpoch,$expires,
       $presentation,$intro,$source,$policy)
  `, {
    match: match.match_id, pair: pairId(actor, subject), conversation: direct.conversationId, at,
    origin: payload.conversation_origin, actor, subject, actorEpoch: epochs[0], subjectEpoch: epochs[1],
    expires: new Date(at.getTime() + readMatchingRetention().rawBehaviorMs), presentation: attribution.presentation_id ?? null,
    intro: attribution.introduction_at ?? null, source: attribution.matching_source ?? null, policy: attribution.policy_version ?? null,
  }, transaction);
}

async function recordHumanMessage(conversation, { messageId, senderId, type, sentAt, recalledAt }, transaction) {
  if (conversation.type !== 'DIRECT' || !humanTypes.has(type)) return;
  const [link] = await query(`
    SELECT l.match_id,l.matched_at,l.actor_id,l.subject_id,l.consent_epoch,l.subject_consent_epoch,m.is_active
    FROM ai_data.matching_conversation_attributions l JOIN dating.dating_matches m USING(match_id)
    WHERE l.conversation_id=$id AND l.expires_at>clock_timestamp()
  `, { id: conversation.conversation_id }, transaction);
  if (!link || (!recalledAt && !link.is_active) || (senderId !== link.actor_id && senderId !== link.subject_id)
    || sentAt < link.matched_at || sentAt.getTime() > link.matched_at.getTime() + conversationWindowMs) return;
  const actorIsInitiator = senderId === link.actor_id;
  const peer = actorIsInitiator ? link.subject_id : link.actor_id;
  const epochs = actorIsInitiator ? [link.consent_epoch, link.subject_consent_epoch] : [link.subject_consent_epoch, link.consent_epoch];
  const typeName = recalledAt ? 'human_message_recalled' : 'human_message_sent';
  if (recalledAt) {
    // A real collected send is required. In a reused chat, older and
    // post-unmatch messages may still be recallable in the product.
    const sendSource = table => `SELECT 1 FROM ai_data.${table}
      WHERE schema_version=3 AND event_type='human_message_sent' AND consent_scope='evaluation_training'
        AND event_data->'payload'->>'match_id'=$match AND event_data->'payload'->>'message_id'=$message
        AND actor_id=$sender AND consent_epoch=$actorEpoch AND subject_consent_epoch=$subjectEpoch
        AND expires_at > clock_timestamp()`;
    const [sent] = await query(`
      SELECT EXISTS(${sendSource('matching_event_ledger')} UNION ALL
        ${sendSource('matching_event_outbox')} AND processed_at IS NULL) AS recorded`,
    { match: link.match_id, message: messageId, sender: senderId, actorEpoch: epochs[0], subjectEpoch: epochs[1] }, transaction);
    if (!sent.recorded) return;
  }
  await captureEvents([{
    event_type: typeName, actor_id: senderId, subject_id: peer, occurred_at: recalledAt ?? sentAt,
    authorization_at: link.matched_at, expected_epochs: { [purpose]: epochs },
    business_key: typeName + ':' + messageId,
    payload: { match_id: link.match_id, conversation_id: conversation.conversation_id,
      message_id: messageId, message_type: type, revision: recalledAt ? 2 : 1 },
  }], transaction);
}

async function recordUnmatch(actor, subject, match, transaction) {
  await captureEvents([{
    event_type: 'unmatched', actor_id: actor, subject_id: subject, occurred_at: match.updatedAt,
    business_key: 'unmatched:' + match.match_id, authorization_at: match.matched_at,
    payload: { match_id: match.match_id, revision: 1 },
  }], transaction);
}

async function recordBlock(actor, subject, block, transaction) {
  const at = block.createdAt;
  const [link] = await query(`
    SELECT match_id,matched_at,actor_id,consent_epoch,subject_consent_epoch
      FROM ai_data.matching_conversation_attributions
    WHERE pair_id=$pair AND expires_at>clock_timestamp() ORDER BY matched_at DESC LIMIT 1
  `, { pair: pairId(actor, subject) }, transaction);
  const intro = link ? null : await findIntroduction(actor, subject, at, transaction);
  if (!link && !intro.presentation_id) return;
  const expected = link?.actor_id === actor
    ? [link.consent_epoch, link.subject_consent_epoch] : link && [link.subject_consent_epoch, link.consent_epoch];
  await captureEvents([{
    event_type: 'blocked', actor_id: actor, subject_id: subject, occurred_at: at,
    business_key: 'blocked:' + block.block_id,
    authorization_at: link?.matched_at ?? new Date(intro.introduction_at),
    ...(expected && { expected_epochs: { [purpose]: expected } }),
    payload: { block_id: block.block_id, revision: 1, ...(link && { match_id: link.match_id }) },
  }], transaction);
}

function projectConversation(link, rows, asOf, pending = false) {
  const end = new Date(link.matched_at.getTime() + conversationWindowMs);
  const recallIds = new Set(rows.filter(row => row.event_type === 'human_message_recalled'
    && row.occurred_at <= asOf).map(row => row.message_id));
  const earliest = new Map();
  for (const row of rows) {
    if (row.event_type !== 'human_message_sent' || !humanTypes.has(row.message_type)
      || row.occurred_at < link.matched_at || row.occurred_at > end || row.occurred_at > asOf
      || recallIds.has(row.message_id)) continue;
    const prior = earliest.get(row.actor_id);
    if (!prior || prior > row.occurred_at) earliest.set(row.actor_id, row.occurred_at);
  }
  const actorTime = earliest.get(link.actor_id) ?? null;
  const subjectTime = earliest.get(link.subject_id) ?? null;
  const twoWay = actorTime && subjectTime ? new Date(Math.max(actorTime.getTime(), subjectTime.getTime())) : null;
  return {
    conversation_status: twoWay ? 'positive' : asOf < end || pending ? 'immature' : 'negative',
    observation_pending: pending,
    observation_ends_at: end,
    first_actor_message_at: actorTime, first_subject_message_at: subjectTime, two_way_at: twoWay,
  };
}

async function withMatchOutcome(matchId, work, asOf = null) {
  const [source] = await query(`SELECT actor_id,subject_id,consent_epoch,subject_consent_epoch,matched_at
    FROM ai_data.matching_conversation_attributions WHERE match_id=$id AND expires_at>clock_timestamp()`, { id: matchId });
  if (!source) return null;
  let authorized = false;
  return withAuthorizedUse({
    scope: purpose, actor: { userId: source.actor_id, epoch: source.consent_epoch },
    subject: { userId: source.subject_id, epoch: source.subject_consent_epoch }, occurredAt: source.matched_at,
  }, async transaction => {
    authorized = true;
    const [link] = await query(`SELECT * FROM ai_data.matching_conversation_attributions
      WHERE match_id=$id AND expires_at>clock_timestamp() FOR SHARE`, { id: matchId }, transaction);
    if (!link) return null;
    const rows = await query(`
      SELECT event_type,occurred_at,actor_id,event_data->'payload'->>'message_id' AS message_id,
        event_data->'payload'->>'message_type' AS message_type,false AS pending
      FROM ai_data.matching_event_ledger WHERE schema_version=3 AND consent_scope='evaluation_training'
        AND event_data->'payload'->>'match_id'=$id
        AND available_at <= coalesce($asOf::timestamptz, statement_timestamp()) AND expires_at>clock_timestamp()
        AND event_type IN ('match_created','human_message_sent','human_message_recalled')
      UNION ALL
      SELECT event_type,occurred_at,actor_id,event_data->'payload'->>'message_id' AS message_id,
        event_data->'payload'->>'message_type' AS message_type,true AS pending
      FROM ai_data.matching_event_outbox WHERE schema_version=3 AND consent_scope='evaluation_training'
        AND event_data->'payload'->>'match_id'=$id
        AND received_at <= coalesce($asOf::timestamptz, statement_timestamp()) AND expires_at>clock_timestamp()
        AND processed_at IS NULL AND event_type IN ('human_message_sent','human_message_recalled')
    `, { id: matchId, asOf }, transaction);
    if (!rows.some(row => row.event_type === 'match_created')) return null;
    // Pending sends cannot promote an outcome. A known pending recall already
    // prohibits reporting the recalled message as active evidence.
    const outcome = projectConversation(link, rows.filter(row => !row.pending || row.event_type === 'human_message_recalled'),
      asOf ?? new Date(), rows.some(row => row.pending));
    return work({
      match_id: link.match_id, pair_id: link.pair_id.trim(), conversation_id: link.conversation_id,
      conversation_origin: link.conversation_origin, matched_at: link.matched_at, matching_source: link.matching_source,
      policy_version: link.policy_version, attributed_introduction_at: link.introduction_at,
      attributed_match_status: link.introduction_at ? 'positive' : 'unattributed', ...outcome,
    }, transaction);
  }).catch(error => {
    if (!authorized && [403, 404].includes(error.statusCode)) return null;
    throw error;
  });
}

async function getOutcomeStats(asOf = null) {
  const retentionCutoff = new Date(Date.now() - readMatchingRetention().rawBehaviorMs);
  // This admin aggregate observes one database snapshot. Only unexpired rows
  // with current grants and active accounts participate in the denominators.
  const [counts] = await query(`
    WITH allowed AS (
      SELECT c.user_id,c.epoch,c.granted_at FROM ai_data.matching_consents c
      JOIN account.users u USING(user_id) JOIN account.accounts a USING(account_id)
      WHERE c.scope='evaluation_training' AND c.granted AND a.is_active
    ), ledger AS (
      SELECT e.* FROM ai_data.matching_event_ledger e
      JOIN allowed a ON a.user_id=e.actor_id AND a.epoch=e.consent_epoch AND a.granted_at<=e.occurred_at
      JOIN allowed b ON b.user_id=e.subject_id AND b.epoch=e.subject_consent_epoch AND b.granted_at<=e.occurred_at
      WHERE consent_scope='evaluation_training' AND expires_at>clock_timestamp()
        AND occurred_at>$retentionCutoff AND available_at<=coalesce($asOf::timestamptz, statement_timestamp())
    ), pending AS (
      SELECT e.* FROM ai_data.matching_event_outbox e
      JOIN allowed a ON a.user_id=e.actor_id AND a.epoch=e.consent_epoch AND a.granted_at<=e.occurred_at
      JOIN allowed b ON b.user_id=e.subject_id AND b.epoch=e.subject_consent_epoch AND b.granted_at<=e.occurred_at
      WHERE schema_version=3 AND consent_scope='evaluation_training' AND processed_at IS NULL
        AND expires_at>clock_timestamp() AND occurred_at>$retentionCutoff
        AND received_at<=coalesce($asOf::timestamptz, statement_timestamp())
    ), matches AS (
      SELECT l.* FROM ledger e JOIN ai_data.matching_conversation_attributions l
        ON l.match_id=e.event_data->'payload'->>'match_id'
      WHERE e.event_type='match_created' AND l.expires_at>clock_timestamp()
    ), invalidated AS (
      SELECT event_data->'payload'->>'message_id' AS message_id FROM ledger WHERE event_type='human_message_recalled'
      UNION
      SELECT event_data->'payload'->>'message_id' FROM pending WHERE event_type='human_message_recalled'
    ), senders AS (
      SELECT m.match_id, count(DISTINCT e.actor_id) AS sides FROM matches m
      JOIN ledger e ON e.event_type='human_message_sent' AND e.event_data->'payload'->>'match_id'=m.match_id
       AND e.actor_id IN (m.actor_id,m.subject_id)
       AND e.occurred_at BETWEEN m.matched_at AND m.matched_at+$conversationDays::int*interval '24 hours'
      WHERE NOT EXISTS(SELECT 1 FROM invalidated r WHERE r.message_id=e.event_data->'payload'->>'message_id')
      GROUP BY m.match_id
    ), conversations AS (
      SELECT m.*, coalesce(s.sides,0) AS sides, EXISTS(
        SELECT 1 FROM pending p WHERE p.event_type IN ('human_message_sent','human_message_recalled')
          AND p.event_data->'payload'->>'match_id'=m.match_id
      ) AS pending FROM matches m LEFT JOIN senders s USING(match_id)
    ), introductions AS (
      SELECT DISTINCT ON(pair_id,event_data->>'presentation_id') pair_id,
        event_data->>'presentation_id' AS presentation_id, occurred_at FROM ledger
      WHERE ${verifiedIntroduction}
      ORDER BY pair_id,event_data->>'presentation_id',occurred_at,event_id
    ), match_labels AS (
      SELECT i.*, EXISTS(SELECT 1 FROM matches m WHERE m.pair_id=i.pair_id
        AND m.presentation_id::text=i.presentation_id AND m.matched_at BETWEEN i.occurred_at
          AND i.occurred_at+$matchDays::int*interval '24 hours') AS positive,
        EXISTS(SELECT 1 FROM matches m WHERE m.pair_id=i.pair_id AND m.matched_at BETWEEN i.occurred_at
          AND i.occurred_at+$matchDays::int*interval '24 hours') AS any_match,
        EXISTS(SELECT 1 FROM pending p WHERE p.event_type='match_created' AND p.pair_id=i.pair_id
          AND p.occurred_at BETWEEN i.occurred_at AND i.occurred_at+$matchDays::int*interval '24 hours') AS pending
      FROM introductions i
    )
    SELECT
      (SELECT jsonb_build_object(
        'total',count(*),'new_conversations',count(*) FILTER (WHERE conversation_origin='new'),
        'reused_conversations',count(*) FILTER (WHERE conversation_origin='reused'),
        'unattributed_matches',count(*) FILTER (WHERE presentation_id IS NULL),
        'two_way',count(*) FILTER (WHERE sides=2),
        'mature',count(*) FILTER (WHERE NOT pending AND matched_at+$conversationDays::int*interval '24 hours'
          <=coalesce($asOf::timestamptz, statement_timestamp())),
        'negative',count(*) FILTER (WHERE sides<2 AND NOT pending AND matched_at+$conversationDays::int*interval '24 hours'
          <=coalesce($asOf::timestamptz, statement_timestamp())),
        'immature',count(*) FILTER (WHERE sides<2 AND (pending OR matched_at+$conversationDays::int*interval '24 hours'
          >coalesce($asOf::timestamptz, statement_timestamp()))))
        FROM conversations) AS conversations,
      (SELECT jsonb_build_object(
        'total',count(*),'positive',count(*) FILTER (WHERE positive),
        'unattributed',count(*) FILTER (WHERE any_match AND NOT positive),
        'mature',count(*) FILTER (WHERE NOT pending AND occurred_at+$matchDays::int*interval '24 hours'
          <=coalesce($asOf::timestamptz, statement_timestamp())),
        'negative',count(*) FILTER (WHERE NOT any_match AND NOT pending AND occurred_at+$matchDays::int*interval '24 hours'
          <=coalesce($asOf::timestamptz, statement_timestamp())),
        'immature',count(*) FILTER (WHERE NOT any_match AND (pending OR occurred_at+$matchDays::int*interval '24 hours'
          >coalesce($asOf::timestamptz, statement_timestamp()))))
        FROM match_labels) AS introduction_outcomes
  `, { asOf, retentionCutoff, conversationDays: labelWindows.conversationDaysFromMatch, matchDays: labelWindows.matchDaysFromFirstView });
  return counts;
}

module.exports = { recordMatch, recordHumanMessage, recordUnmatch, recordBlock, projectConversation, withMatchOutcome, getOutcomeStats };
