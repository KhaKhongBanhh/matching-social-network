'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { validateEvent } = require('../modules/ai_data/services/behavioralEventValidation');
const { captureEvents, eventId, currentEpochs, pairId } = require('../modules/ai_data/services/behavioralEvents.service');
const { workerConfig } = require('../modules/ai_data/services/matchingEventWorker.service');

const served = {
  event_type: 'slate_served', actor_id: 'alice', subject_id: 'bob', business_key: 'one', occurred_at: new Date(),
  presentation_id: randomUUID(), slate_id: randomUUID(), request_id: randomUUID(), surface: 'DISCOVER', position: 10,
  sampling_probability: 1 / 3, payload: { selection_kind: 'exploration', eligible_pool_size: 12, exploration_pool_size: 3,
    exploration_position: 10, selection_probability: 1 / 3, position_probability_given_selection: 1,
    sampling_policy_version: 'conditional-tail-v1' },
};
const dating = 'dating_personalization';
const evaluation = 'evaluation_training';

test('M5 payload validation still rejects arbitrary nested payloads, unrelated event metadata and unsupported versions', () => {
  validateEvent(served);
  const observed = { ...served, authorization_at: served.occurred_at, expected_epochs: { [dating]: [1, 3] },
    event_type: 'card_impression', payload: { attribution: 'viewport' } };
  validateEvent(observed);
  validateEvent({ ...observed, surface: 'INCOMING_LIKES_DETAIL', event_type: 'detail_open', payload: { attribution: 'direct_interaction' } });
  validateEvent({ event_type: 'swipe_committed', actor_id: 'alice', subject_id: 'bob', occurred_at: new Date(),
    business_key: 'qa-swipe-id', payload: { attribution: 'unknown', direction: 'SUPER' } });
  for (const bad of [
    { ...served, schema_version: 1 }, { ...served, event_type: 'match_created' }, { ...served, subject_id: 'alice' },
    { ...served, policy_version: 'secret-string' }, { ...served, auth_token: 'private' },
    { ...served, payload: { ...served.payload, content: 'private' } },
    { ...served, payload: { ...served.payload, selection_probability: 0.5 } },
    { ...served, snapshot: { scorer_version: 'declared-v2', email: 'private' } },
    { ...observed, expected_epochs: undefined }, { ...observed, expected_epochs: { [dating]: [2] } },
    { ...observed, event_type: 'swipe_committed', payload: { direction: 'LEFT', attribution: 'unknown' } },
    { ...observed, occurred_at: 'yesterday' },
  ]) assert.throws(() => validateEvent(bad), TypeError);
});

test('M6 outcome allowlists revisions and business metadata and requires transactional intake', async () => {
  const common = { actor_id: 'alice', subject_id: 'bob', occurred_at: new Date(), business_key: 'qa-outcome-id' };
  const match = { match_id: 'm1', conversation_id: 'c1', conversation_origin: 'reused', revision: 1 };
  const message = { match_id: 'm1', conversation_id: 'c1', message_id: 'msg1', message_type: 'IMAGE' };
  const introduction = {
    matching_source: 'DISCOVER', policy_version: 'matching-v2', presentation_id: randomUUID(),
    introduction_at: common.occurred_at.toISOString(),
  };
  for (const [event_type, payload] of [
    ['match_created', match],
    ['match_created', { ...match, ...introduction }],
    ['human_message_sent', { ...message, revision: 1 }],
    ['human_message_recalled', { ...message, revision: 2 }],
    ['unmatched', { match_id: 'm1', revision: 1 }],
    ['blocked', { block_id: 'b1', revision: 1 }],
  ]) {
    const event = { ...common, event_type, payload };
    validateEvent(event);
    await assert.rejects(captureEvents([event]), /business transaction/);
    assert.throws(() => validateEvent({ ...event, payload: { ...payload, content: 'private' } }), TypeError);
    assert.throws(() => validateEvent({ ...event, expected_epochs: { [dating]: [1, 1] } }), TypeError);
  }
  for (const payload of [
    { ...match, matching_source: 'DISCOVER' },
    { ...match, ...introduction, introduction_at: new Date(+common.occurred_at - 8 * 86400000).toISOString() },
    { ...match, ...introduction, introduction_at: new Date(+common.occurred_at + 1).toISOString() },
  ]) assert.throws(() => validateEvent({ ...common, event_type: 'match_created', payload }), TypeError);
  assert.throws(() => validateEvent({ ...common, event_type: 'human_message_sent',
    payload: { ...message, message_type: 'SYSTEM', revision: 1 } }), TypeError);
  assert.throws(() => validateEvent({ ...common, event_type: 'human_message_recalled',
    payload: { ...message, revision: 1 } }), TypeError);
  assert.equal(pairId('alice', 'bob'), pairId('bob', 'alice'));
});

test('a storage key includes event type, direction of the pair, business key and original purpose epochs', () => {
  const original = eventId(served, [1, 3]);
  assert.equal(original, eventId({ ...served, request_id: randomUUID() }, [1, 3]));
  assert.notEqual(original, eventId({ ...served, event_type: 'card_impression' }, [1, 3]));
  assert.notEqual(original, eventId({ ...served, actor_id: 'bob', subject_id: 'alice' }, [1, 3]));
  assert.notEqual(original, eventId({ ...served, business_key: 'two' }, [1, 3]));
  assert.notEqual(original, eventId(served, [3, 3]));
});

test('consent requires both parties under the same purpose, current epochs and chronological provenance', () => {
  const now = new Date();
  const grant = (user, scope, epoch) => [JSON.stringify([user, scope]), { epoch, granted_at: now }];
  const grants = new Map([grant('alice', dating, 1), grant('bob', dating, 3), grant('alice', evaluation, 1)]);
  const check = (scope, occurred, expected) => currentEpochs(grants, 'alice', 'bob', scope, occurred, expected);
  assert.deepEqual(check(dating, now), [1, 3]);
  assert.deepEqual(check(dating, now, { [dating]: [1, 3] }), [1, 3]);
  assert.equal(check(evaluation, now), null);
  assert.equal(check(dating, new Date(now.getTime() - 1)), null);
  assert.equal(check(dating, now, { [dating]: [1, 1] }), null);
  assert.equal(check(dating, now, {}), null);
});

test('worker maintenance and monitoring timings are configurable with bounded intervals', () => {
  const config = workerConfig({});
  assert.equal(config.cleanupMs, 3600000);
  assert.equal(config.leaseMs, 30000);
  assert.equal(workerConfig({ MATCHING_CLEANUP_INTERVAL_MS: '7200000' }).cleanupMs, 7200000);
  assert.throws(() => workerConfig({ MATCHING_WORKER_LEASE_MS: '0' }), /LEASE_MS/);
  assert.throws(() => workerConfig({ MATCHING_WORKER_BATCH: 101 }), /BATCH/);
});
