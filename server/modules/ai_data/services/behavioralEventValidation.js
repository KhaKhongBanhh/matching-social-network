'use strict';

const { labelWindows } = require('../../../config/matchingPolicy');

const SCOPES = Object.freeze(['dating_personalization', 'evaluation_training']);
const OUTCOME_SCOPE = 'evaluation_training';
const OUTCOME_TYPES = Object.freeze(['match_created', 'human_message_sent', 'human_message_recalled', 'unmatched', 'blocked']);
const EVENT_TYPES = Object.freeze(['slate_served', 'card_impression', 'detail_open', 'swipe_committed', ...OUTCOME_TYPES]);
const surfaces = ['DISCOVER', 'INCOMING_LIKES_GRID', 'INCOMING_LIKES_DETAIL'];
const uuid = value => typeof value === 'string' && /^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(value);
const nonnegative = value => Number.isSafeInteger(value) && value >= 0;
const positive = value => nonnegative(value) && value > 0;
const probability = value => Number.isFinite(value) && value > 0 && value <= 1;
const boolean = value => typeof value === 'boolean';
const oneOf = (...values) => value => values.includes(value);
const timestamp = value => (value instanceof Date || (typeof value === 'string' &&
  /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(value))) && Number.isFinite(new Date(value).getTime());
const plainObject = value => value !== null && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype;
const userId = value => typeof value === 'string' && value.length > 0 && value.length <= 50;
const policyVersion = oneOf('matching-v3', 'matching-v2', 'matching-v1', 'incoming-v1');
const eventFields = {
  request_id: uuid, session_id: uuid, slate_id: uuid, presentation_id: uuid,
  surface: oneOf(...surfaces), position: positive,
  policy_version: policyVersion,
  feature_version: oneOf('compatibility-v1', 'declared-v2', 'legacy-v1'),
  taxonomy_version: oneOf(1, '1'), sampling_probability: probability,
};
const introFields = { matching_source: oneOf(...surfaces), policy_version: policyVersion, presentation_id: uuid, introduction_at: timestamp };
const messageFields = {
  match_id: userId, conversation_id: userId, message_id: userId,
  message_type: oneOf('TEXT', 'IMAGE', 'VIDEO', 'FILE', 'AUDIO'),
};
const outcomeFields = {
  match_created: { match_id: userId, conversation_id: userId, conversation_origin: oneOf('new', 'reused'), revision: oneOf(1), ...introFields },
  human_message_sent: { ...messageFields, revision: oneOf(1) },
  human_message_recalled: { ...messageFields, revision: oneOf(2) },
  unmatched: { match_id: userId, revision: oneOf(1) },
  blocked: { block_id: userId, revision: oneOf(1), match_id: userId },
};
const payloadFields = {
  slate_served: {
    selection_kind: oneOf('ranked', 'exploration', 'legacy', 'incoming'),
    eligible_pool_size: nonnegative, exploration_pool_size: nonnegative, exploration_position: positive,
    selection_probability: probability, position_probability_given_selection: probability,
    sampling_policy_version: oneOf('compatibility-top-v1', 'conditional-tail-v1', 'legacy-v1', 'incoming-v1'),
  },
  card_impression: { attribution: oneOf('viewport') },
  detail_open: { attribution: oneOf('direct_interaction') },
  swipe_committed: { direction: oneOf('LEFT', 'RIGHT', 'SUPER'), attribution: oneOf('direct_interaction', 'unknown') },
};
const featureFields = {
  scorer_version: oneOf('compatibility-v1', 'declared-v2', 'legacy-v1'), ranked_at: timestamp, reverse_preference: oneOf(true, false, null),
  goal_compatibility: oneOf('aligned', 'open', 'different', 'unknown'), shared_interest_count: nonnegative,
  viewer_interests_missing: boolean, subject_interests_missing: boolean, mutual_friends_count: nonnegative,
};

function fields(object, validators, required) {
  if (!plainObject(object) || required.some(key => !Object.hasOwn(object, key))
    || Object.entries(object).some(([key, value]) => !Object.hasOwn(validators, key) || !validators[key](value))) {
    throw new TypeError('Invalid behavioral event fields');
  }
}

function validateOutcome(event) {
  const { event_type: type, payload } = event;
  if (event.authorization_at && new Date(event.authorization_at) > new Date(event.occurred_at)) {
    throw new TypeError('Outcome authorization must precede its occurrence');
  }
  if (event.snapshot || Object.keys(eventFields).some(key => Object.hasOwn(event, key))) {
    throw new TypeError('Outcomes use only their own payload');
  }
  const validators = outcomeFields[type];
  let required = Object.keys(validators);
  if (type === 'blocked') required = ['block_id', 'revision'];
  if (type === 'match_created') {
    const introduction = Object.keys(introFields).some(key => Object.hasOwn(payload, key));
    if (!introduction) required = ['match_id', 'conversation_id', 'conversation_origin', 'revision'];
  }
  fields(payload, validators, required);
  if (payload.introduction_at) {
    const elapsed = new Date(event.occurred_at) - new Date(payload.introduction_at);
    if (elapsed < 0 || elapsed > labelWindows.matchDaysFromFirstView * 86400000) {
      throw new TypeError('Introduction is outside the match observation window');
    }
  }
}

function validateEvent(event) {
  const internal = {
    actor_id: userId, subject_id: userId, occurred_at: timestamp, authorization_at: timestamp,
    business_key: value => typeof value === 'string' && value.length > 0 && value.length <= 160,
    event_type: oneOf(...EVENT_TYPES), payload: plainObject, snapshot: plainObject, expected_epochs: plainObject,
  };
  fields(event, { ...eventFields, ...internal }, ['actor_id', 'subject_id', 'event_type', 'occurred_at', 'business_key', 'payload']);
  if (event.actor_id === event.subject_id) throw new TypeError('Behavioral event needs two distinct users');
  const type = event.event_type;
  if (event.expected_epochs) {
    const epochPair = epochs => Array.isArray(epochs) && epochs.length === 2 && epochs.every(positive);
    const scopes = OUTCOME_TYPES.includes(type) ? [OUTCOME_SCOPE] : SCOPES;
    fields(event.expected_epochs, Object.fromEntries(scopes.map(scope => [scope, epochPair])), []);
  }
  if (OUTCOME_TYPES.includes(type)) return validateOutcome(event);
  const validators = payloadFields[type];
  fields(event.payload, validators, type === 'slate_served' ? ['selection_kind', 'sampling_policy_version'] : Object.keys(validators));
  const attributed = event.payload.attribution !== 'unknown';
  if (attributed && (!event.presentation_id || !event.slate_id || !event.surface || !event.position)) {
    throw new TypeError('Missing presentation context');
  }
  if (!attributed && Object.keys(eventFields).some(key => Object.hasOwn(event, key))) throw new TypeError('Unknown presentation context');
  if (type !== 'slate_served' && attributed && (!event.expected_epochs || !event.authorization_at)) {
    throw new TypeError('Missing original presentation consent');
  }
  if (type === 'detail_open' && event.surface !== 'INCOMING_LIKES_DETAIL') throw new TypeError('Invalid detail surface');
  if (type === 'slate_served' && event.payload.selection_kind === 'exploration') {
    const { exploration_pool_size: size, selection_probability: p, exploration_position: position } = event.payload;
    if (!positive(size) || !positive(position) || p !== 1 / size || event.sampling_probability !== p) {
      throw new TypeError('Invalid exploration probability');
    }
  }
  if (event.snapshot) {
    if (type !== 'slate_served') throw new TypeError('Snapshots require a ranking event');
    const required = event.snapshot.scorer_version === 'legacy-v1' ? ['mutual_friends_count']
      : ['goal_compatibility', 'shared_interest_count', 'viewer_interests_missing', 'subject_interests_missing'];
    fields(event.snapshot, featureFields, ['scorer_version', 'ranked_at', 'reverse_preference', ...required]);
    if (new Date(event.snapshot.ranked_at) > new Date(event.occurred_at)) throw new TypeError('Snapshot is later than event');
  }
}

module.exports = { SCOPES, OUTCOME_SCOPE, OUTCOME_TYPES, EVENT_TYPES, eventFields, validateEvent };
