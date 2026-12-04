const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sequelize, models } = require('../utils/modelRegistry');
const { readMatchingRetention } = require('../config/matchingRetention');
const { getScopes, validateScopeChange, withAuthorizedUse } = require('../modules/ai_data/services/matchingConsent.service');

test('scoped consent accepts only an explicit purpose, strict boolean and SQL-safe epoch', () => {
  const payload = { scope: 'dating_personalization', granted: false, expected_epoch: 0 };
  assert.deepEqual(validateScopeChange(payload), { scope: payload.scope, granted: false, expectedEpoch: 0 });
  for (const invalid of [
    null, [], {}, { ...payload, scope: 'unknown' }, { ...payload, granted: 'false' },
    { ...payload, expected_epoch: '0' }, { ...payload, expected_epoch: -1 },
    { ...payload, expected_epoch: 0.1 }, { ...payload, expected_epoch: 2_147_483_648 },
    { ...payload, user_id: 'different-user' }, { is_consented: true },
  ]) assert.throws(() => validateScopeChange(invalid), { statusCode: 400 });
});

test('absent consent scopes default off without falling back to legacy logs', async t => {
  t.mock.method(models.UserBehaviorLog, 'findOne', () => assert.fail('scoped consent cannot query legacy logs'));
  const lookup = t.mock.method(models.MatchingConsent, 'findAll', async () => [
    { scope: 'social_personalization', epoch: 3, granted: true },
  ]);
  assert.deepEqual(await getScopes('viewer'), {
    version: 1,
    scopes: {
      dating_personalization: { granted: false, epoch: 0 },
      social_personalization: { granted: true, epoch: 3 },
      evaluation_training: { granted: false, epoch: 0 },
    },
  });
  assert.deepEqual(lookup.mock.calls[0].arguments[0].where, { user_id: 'viewer' });
});

test('retention config defaults to the pilot durations, validates overrides and caps evidence by source lifetime', () => {
  const hour = 3_600_000;
  const day = 24 * hour;
  assert.deepEqual(readMatchingRetention({}), {
    presentationTokenMs: 24 * hour,
    processedOutboxMs: 72 * hour,
    rawBehaviorMs: 90 * day,
    behavioralEvidenceMaxMs: 90 * day,
    activeDataDeletionTargetMs: 24 * hour,
    dynamicInterestProfile: 'RECOMPUTE_FROM_VALID_EVIDENCE',
    trainingDatasets: 'INHERIT_SOURCE_EXPIRIES',
  });
  const override = readMatchingRetention({
    MATCHING_PRESENTATION_TOKEN_HOURS: '12',
    MATCHING_PROCESSED_OUTBOX_HOURS: '48',
    MATCHING_RAW_EVENTS_DAYS: '31',
    MATCHING_ACTIVE_DELETION_HOURS: '9',
  });
  assert.equal(override.presentationTokenMs, 12 * hour);
  assert.equal(override.processedOutboxMs, 48 * hour);
  assert.equal(override.rawBehaviorMs, 31 * day);
  assert.equal(override.behavioralEvidenceMaxMs, 31 * day);
  assert.equal(override.activeDataDeletionTargetMs, 9 * hour);
  assert.equal(readMatchingRetention({ MATCHING_BEHAVIORAL_EVIDENCE_DAYS: '7' }).behavioralEvidenceMaxMs, 7 * day);
  for (const invalid of ['0', '-2', '3.5', 'Infinity', 'NaN', '']) {
    assert.throws(() => readMatchingRetention({ MATCHING_RAW_EVENTS_DAYS: invalid }), /MATCHING_RAW_EVENTS_DAYS/);
  }
});

test('worker gate requires both live epochs, chronological provenance, sorted locks and a shared transaction', async t => {
  const tx = { LOCK: { UPDATE: 'update' } };
  t.mock.method(sequelize, 'transaction', work => work(tx));
  const lock = t.mock.method(models.User, 'findByPk', async userId => ({ account_id: userId }));
  t.mock.method(models.Account, 'count', async () => 2);
  const grantedAt = new Date(Date.now() - 60_000);
  const actor = { userId: 'z-actor', epoch: 3 };
  const subject = { userId: 'a-subject', epoch: 1 };
  const occurrence = {
    scope: 'evaluation_training', actor, subject, occurredAt: new Date(grantedAt.getTime() + 10),
  };
  const actorRow = { user_id: actor.userId, granted: true, granted_at: grantedAt, epoch: 3 };
  const peerRow = { user_id: subject.userId, granted: true, granted_at: grantedAt, epoch: 1 };
  let rows = [actorRow, peerRow];
  t.mock.method(models.MatchingConsent, 'findAll', async options => {
    assert.equal(options.transaction, tx);
    assert.equal(options.where.scope, occurrence.scope);
    return rows;
  });
  assert.equal(await withAuthorizedUse(occurrence, transaction => transaction), tx);
  assert.deepEqual(lock.mock.calls.map(call => call.arguments[0]), [subject.userId, actor.userId]);
  assert.ok(lock.mock.calls.every(call => call.arguments[1].transaction === tx && call.arguments[1].lock === tx.LOCK.UPDATE));

  const mustNotWrite = () => assert.fail('rejected worker must not execute');
  const forbidden = { statusCode: 403 };
  await assert.rejects(withAuthorizedUse({ ...occurrence, subject: undefined }, mustNotWrite), forbidden);
  await assert.rejects(withAuthorizedUse({ ...occurrence, actor: { ...actor, epoch: 1 } }, mustNotWrite), forbidden);
  await assert.rejects(withAuthorizedUse({ ...occurrence, occurredAt: new Date(grantedAt.getTime() - 1) }, mustNotWrite), forbidden);
  await assert.rejects(withAuthorizedUse({ ...occurrence, occurredAt: new Date(Date.now() + 60_000) }, mustNotWrite), forbidden);
  rows = [actorRow, { ...peerRow, granted: false, epoch: 2, granted_at: null }];
  await assert.rejects(withAuthorizedUse(occurrence, mustNotWrite), forbidden);
});
