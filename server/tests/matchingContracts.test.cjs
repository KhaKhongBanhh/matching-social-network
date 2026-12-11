const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const path = require('node:path');
const policy = require('../config/matchingPolicy');

// The client lockfile supplies ESLint's declared Ajv 6 dependency. Only the
// contract tests need it. Server startup never loads this validator.
const clientRequire = createRequire(path.resolve(__dirname, '../../client/package.json'));
const eslintRequire = createRequire(clientRequire.resolve('eslint/package.json'));
const Ajv = eslintRequire('ajv');
const validator = new Ajv({ format: 'full' });
const eventSchema = require('../../contracts/matching/v1/events.json');
const reasonSchema = require('../../contracts/matching/v1/reasons.json');
const featureSchema = require('../../contracts/matching/v1/features.json');
const validEvent = validator.compile(eventSchema);
const validReason = validator.compile(reasonSchema);
const validFeatures = validator.compile(featureSchema);

const key = 'a'.repeat(64);
const peerKey = 'b'.repeat(64);
const eventId = 'daa2cc7e-60c1-499e-873f-c1c05683d00c';
const impressionId = 'a6b9e94e-312c-4757-8189-21c1294a303d';
const requestId = 'ed195d5a-09ea-49ba-812e-63e7e3698788';
const asOf = '2026-11-20T12:00:00Z';
const firstCard = {
  request_id: requestId, impression_id: impressionId, surface: 'DISCOVER',
  position: 1, policy_version: policy.version,
};

function event(type, data) {
  return {
    schema_version: 1, event_id: eventId, event_type: type, source_type: 'SYNTHETIC',
    occurred_at: asOf, available_at: asOf, actor_key: key, peer_key: peerKey,
    actor_consent_epoch: 1, peer_consent_epoch: 2, data,
  };
}

test('v1 policy keeps viewer filters hard, reciprocal preferences ranked and data scopes independent', () => {
  assert.equal(policy.version, 'matching-v1');
  assert.deepEqual(policy.positiveDirections, ['RIGHT', 'SUPER']);
  assert.deepEqual(policy.suggestions, {
    minimumAge: 18, defaultLimit: 10, maxLimit: 30, candidatePoolMultiplier: 5,
    fallbackRadiusKm: 100, viewerPreferences: 'HARD', reversePreferences: 'RANK_ONLY',
  });
  assert.deepEqual(policy.consentDefaults, {
    dating_personalization: false, social_personalization: false, evaluation_training: false, dating_bio_gemini: false,
  });
  assert.deepEqual(policy.labelWindows, { matchDaysFromFirstView: 7, conversationDaysFromMatch: 7 });
});

test('event contract validates served, viewed, committed outcomes and source provenance', () => {
  const swipe = { swipe_key: key, impression_id: null };
  const examples = [
    event('CARD_SERVED', firstCard),
    event('CARD_VIEWED', { ...firstCard, surface: 'INCOMING_LIKES', selection_probability: 0.25 }),
    ...['LEFT', ...policy.positiveDirections].map(direction => event('SWIPE_RECORDED', { ...swipe, direction })),
    event('SWIPE_RECORDED', { ...swipe, direction: 'RIGHT', impression_id: impressionId }),
    event('MATCH_CREATED', { match_key: key, preexisting_direct: false }),
    event('HUMAN_MESSAGE_SENT', { match_key: key, message_key: peerKey }),
    event('UNMATCHED', { match_key: key }),
    event('BLOCKED', {}),
  ];
  for (const example of examples) {
    assert.equal(validEvent(example), true, example.event_type);
    assert.equal(validEvent({ ...example, source_type: 'REAL' }), true, example.event_type);
    assert.equal(validEvent({ ...example, data: { ...example.data, metadata: { text: 'private' } } }), false);
  }
});

test('event contract rejects unknown versions, raw identifiers, attribution and private payloads', () => {
  const view = event('CARD_VIEWED', firstCard);
  for (const change of [
    { schema_version: 2 }, { event_type: 'DIRECT_CHAT_READ' }, { source_type: 'GOLDEN' },
    { occurred_at: 'yesterday' }, { available_at: '2026-13-07T12:00:00Z' },
    { event_id: 'unversioned-id' }, { actor_key: 'raw-user-id' }, { peer_consent_epoch: 0 },
    { data: { ...firstCard, position: 0 } }, { data: { ...firstCard, surface: 'FEED' } },
    { data: { ...firstCard, policy_version: 'unknown' } },
    { data: { ...firstCard, selection_probability: 0 } }, { data: { ...firstCard, selection_probability: 1.1 } },
    { data: { direction: 'RIGHT' } }, { email: 'private' },
  ]) assert.equal(validEvent({ ...view, ...change }), false, JSON.stringify(change));
  const missingEpoch = { ...view };
  delete missingEpoch.actor_consent_epoch;
  assert.equal(validEvent(missingEpoch), false);
  assert.equal(validEvent(event('HUMAN_MESSAGE_SENT', { match_key: key, message_key: peerKey, content: 'private' })), false);
  assert.equal(validEvent(event('SWIPE_RECORDED', { swipe_key: key, direction: 'MAYBE', impression_id: null })), false);
});

test('card reasons are surface-specific and accept only the public evidence for their code', () => {
  const filters = { schema_version: 1, code: 'VIEWER_FILTERS_MET', surface: 'DISCOVER' };
  const friends = { ...filters, code: 'SHARED_CONNECTIONS', mutual_friends_count: 2 };
  const like = { schema_version: 1, code: 'RECEIVED_LIKE', surface: 'INCOMING_LIKES' };
  for (const reason of [filters, friends, like]) assert.equal(validReason(reason), true);
  for (const invalid of [
    { ...filters, code: 'PEER_REJECTED' }, { ...filters, score: 0.93 }, { ...filters, text: 'private' },
    { ...filters, reverse_preferences_fit: true }, { ...filters, mutual_friends_count: 2 },
    { ...friends, mutual_friends_count: 0 }, { ...filters, code: 'SHARED_CONNECTIONS' },
    { ...friends, surface: 'INCOMING_LIKES' }, { ...like, surface: 'DISCOVER' }, { ...like, schema_version: 2 },
  ]) assert.equal(validReason(invalid), false, JSON.stringify(invalid));
});

test('internal v1 snapshot distinguishes unknown distance from zero and excludes outcome data', () => {
  const snapshot = {
    schema_version: 1, policy_version: policy.version, as_of: asOf, reverse_preferences_fit: false,
    mutual_friends_count: 0, region_distance_km: null,
  };
  assert.equal(validFeatures(snapshot), true);
  assert.equal(validFeatures({ ...snapshot, region_distance_km: 0 }), true);
  for (const change of [
    { region_distance_km: -1 }, { mutual_friends_count: 0.5 }, { reverse_preferences_fit: 'unknown' },
    { as_of: null }, { exact_coordinates: [21, 105] }, { matched: true }, { private_bio: 'private' },
    { schema_version: 2 }, { policy_version: 'unknown' },
  ]) assert.equal(validFeatures({ ...snapshot, ...change }), false, JSON.stringify(change));
});
