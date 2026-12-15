'use strict';

const { randomUUID } = require('node:crypto');
const ApiError = require('../../../utils/ApiError');
const { positiveDirections } = require('../../../config/matchingPolicy');
const { readMatchingRetention } = require('../../../config/matchingRetention');
const { captureEvents, query } = require('../../ai_data/services/behavioralEvents.service');
const { stableId, sealPresentation, openPresentation, uuidPattern, surfaces } = require('../helpers/presentationToken');
const { datingCatalog } = require('../helpers/datingCatalog');
const { checkDatingAccess } = require('../helpers/suspension');

// Consume the selected entry while its exact scorer inputs are still in memory.
// A count suffices for the M4 scorer. Raw tags, profile text and demographics
// have no place in the snapshot.
function hybridEvidence(entry, viewer, rankedAt, poolSize, exploration, selectedCount) {
  const probability = entry.selection.conditionalProbability;
  return {
    payload: {
      selection_kind: entry.selection.kind, eligible_pool_size: poolSize,
      exploration_pool_size: exploration?.poolSize ?? 0,
      ...(exploration && { exploration_position: selectedCount }),
      selection_probability: probability, position_probability_given_selection: 1,
      sampling_policy_version: 'conditional-tail-v1',
    },
    snapshot: {
      ranked_at: rankedAt.toISOString(), scorer_version: 'declared-v2',
      reverse_preference: entry.features.reversePreference,
      goal_compatibility: entry.features.goalCompatibility, shared_interest_count: entry.features.sharedTags.length,
      viewer_interests_missing: !viewer.interest_tags?.length, subject_interests_missing: !entry.candidate.interest_tags?.length,
    },
  };
}

function servedEvents(userId, items, {
  batch, sessionId, surface, policyVersion, taxonomyVersion, rankedAt, evidence, offset = 0,
}) {
  const requestId = randomUUID();
  const stamp = new Date();
  // The same UI presentation can survive re-ranking of the surrounding slate.
  // Identify the immutable ranking inputs separately so the observer remains
  // idempotent and the token still links to the exact decision it came from.
  const decisions = items.map((item, index) => {
    const { payload, snapshot } = evidence[index];
    const { ranked_at, ...features } = snapshot ?? {};
    return [item.user.user_id, payload, features];
  });
  const slateId = stableId('slate', userId, batch, surface, offset, policyVersion, taxonomyVersion, decisions);
  return items.map((item, index) => {
    const { payload, snapshot } = evidence[index];
    const position = index + offset + 1;
    const presentationId = stableId('card', userId, batch, item.user.user_id, surface);
    return {
      event_type: 'slate_served', actor_id: userId, subject_id: item.user.user_id, surface, position,
      slate_id: slateId, request_id: requestId, presentation_id: presentationId,
      business_key: 'slate_served:' + stableId('served', slateId, presentationId), authorization_at: rankedAt, occurred_at: stamp,
      ...(uuidPattern.test(sessionId ?? '') && { session_id: sessionId }),
      policy_version: policyVersion, ...(snapshot && { feature_version: snapshot.scorer_version, snapshot }),
      ...(taxonomyVersion && { taxonomy_version: String(taxonomyVersion) }),
      ...(payload.selection_probability != null && { sampling_probability: payload.selection_probability }), payload,
    };
  });
}

async function presentCards(userId, items, options, transaction) {
  if (!items.length) return items;
  const events = servedEvents(userId, items, options);
  const grants = await captureEvents(events, transaction);
  return items.map((item, index) => {
    const event = events[index];
    const key = event.presentation_id;
    const tags = item.taxonomy_version === datingCatalog.taxonomy_version ? item.interest_tags : [];
    const issuedAt = Date.now();
    const token = sealPresentation(event, grants[index].epochs, issuedAt, tags);
    if (event.surface !== 'INCOMING_LIKES_GRID') return { ...item, presentation_id: token, presentation_key: key };
    // Both surfaces refer to the same served result. No detail event is
    // collected until the user actually opens the dialog.
    const detail = { ...event, surface: 'INCOMING_LIKES_DETAIL', presentation_id: stableId('detail', event.presentation_id) };
    return {
      ...item, presentation_id: token, presentation_key: key,
      detail_presentation_id: sealPresentation(detail, grants[index].epochs, issuedAt, tags), detail_presentation_key: detail.presentation_id,
    };
  });
}

const observationKeys = new Set(['event_type', 'presentation_id', 'subject_id', 'surface', 'occurred_at']);
const invalidObservation = () => ApiError.badRequest('Sự kiện hiển thị không hợp lệ hoặc đã hết hạn.');

async function observeCard(actor, body) {
  if (!body || typeof body !== 'object' || Object.keys(body).some(key => !observationKeys.has(key))
    || !surfaces.includes(body.surface) || typeof body.subject_id !== 'string' || body.subject_id.length > 50
    || !['card_impression', 'detail_open'].includes(body.event_type)
    || (body.event_type === 'detail_open' && body.surface !== 'INCOMING_LIKES_DETAIL')
    || typeof body.occurred_at !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(body.occurred_at)) {
    throw invalidObservation();
  }
  const now = Date.now();
  const occurredAt = new Date(body.occurred_at);
  const context = openPresentation(body.presentation_id, actor, body.subject_id, body.surface, now, occurredAt.getTime());
  if (!context) throw invalidObservation();
  await checkDatingAccess(actor, undefined, body.subject_id);
  const { captured_interest_tags, ...attribution } = context;
  await captureEvents([{
    ...attribution, event_type: body.event_type, business_key: body.event_type + ':' + context.presentation_id,
    occurred_at: occurredAt,
    payload: { attribution: body.event_type === 'card_impression' ? 'viewport' : 'direct_interaction' },
  }]);
}

function swipeContext(actor, subject, swipe, attribution) {
  const token = attribution?.presentation_id;
  let context = null;
  // A token-only client can omit the surface hint. Only the authenticated
  // binding can succeed. An explicitly supplied wrong surface stays unknown.
  if (token) {
    const possible = attribution.surface === undefined ? surfaces : [attribution.surface];
    for (const surface of possible) {
      context = openPresentation(token, actor, subject, surface);
      if (context) break;
    }
  }
  const { captured_interest_tags: topics, ...eventAttribution } = context ?? {};
  return {
    topics,
    event: {
      ...eventAttribution, event_type: 'swipe_committed', business_key: 'swipe_committed:' + swipe.swipe_id,
      actor_id: actor, subject_id: subject, occurred_at: swipe.createdAt,
      payload: { direction: swipe.direction, attribution: context ? 'direct_interaction' : 'unknown' },
    },
  };
}

function swipeEvent(actor, subject, swipe, attribution) {
  return swipeContext(actor, subject, swipe, attribution).event;
}

async function captureSwipe(actor, subject, swipe, attribution, transaction) {
  const { topics, event } = swipeContext(actor, subject, swipe, attribution);
  const [receipt] = await captureEvents([event], transaction);
  const epochs = receipt.epochs.dating_personalization;
  if (!epochs || !topics?.length || !positiveDirections.includes(swipe.direction)) return;
  const occurred = swipe.createdAt;
  const expires = new Date(occurred.getTime() + readMatchingRetention().behavioralEvidenceMaxMs);
  await query(`INSERT INTO ai_data.matching_dating_interest_evidence
    (swipe_id,actor_id,subject_id,topic_ids,taxonomy_version,consent_epoch,subject_consent_epoch,occurred_at,available_at,expires_at)
    VALUES ($id,$actor,$subject,$topics::text[],$taxonomy,$actorEpoch,$subjectEpoch,$occurred,
      GREATEST($occurred,clock_timestamp()),$expires) ON CONFLICT (swipe_id) DO NOTHING`, {
    id: swipe.swipe_id, actor, subject, topics, taxonomy: datingCatalog.taxonomy_version,
    actorEpoch: epochs[0], subjectEpoch: epochs[1], occurred, expires,
  }, transaction);
}

module.exports = { hybridEvidence, servedEvents, presentCards, observeCard, swipeEvent, captureSwipe };
