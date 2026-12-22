const test = require('node:test');
const assert = require('node:assert/strict');
const { reviewInput, decisionInput } = require('../modules/admin/helpers/userInput');

test('Dating review accepts explicit statuses, literal search and Vietnam date range', () => {
  const input = reviewInput({ status: 'SUSPENDED', q: '  %_ ', page: '3', limit: '5',
    from: '2024-02-29', to: '2024-02-29' });
  assert.equal(input.q, '%_');
  assert.equal(input.offset, 10);
  assert.equal(input.status, 'SUSPENDED');
  for (const query of [{ status: 'LOCKED' }, { from: '2024-02-28' }, { q: ['a','b'] }, { actorAccountId: 'x' }]) {
    assert.throws(() => reviewInput(query), { statusCode: 400 });
  }
});

test('Audit validates filters independently of moderation and rejects ambiguous IDs', () => {
  const input = reviewInput({ action: 'LIFT_SUSPENSION', targetType: 'DATING_PROFILE', actionId: 'x' }, true);
  assert.equal(input.actionId, 'x');
  assert.equal(input.limit, 20);
  for (const query of [{ action: 'BAD' }, { targetType: 'ADMIN' }, { targetId: ['x'] }, { q: 'private' },
    { requestId: ' ' }, { limit: '101' }, { from: '2024-02-30', to: '2024-03-01' }]) {
    assert.throws(() => reviewInput(query, true), { statusCode: 400 });
  }
});

test('Suspension expiry requires a future instant with zone, reversal accepts only reason', () => {
  const reason = ' test ';
  const expiresAt = '2090-01-01T10:30:00+07:00';
  assert.equal(decisionInput({ reason, expiresAt }, true).expiresAt.toISOString(), '2090-01-01T03:30:00.000Z');
  assert.throws(() => decisionInput({ reason, expiresAt }), { statusCode: 400 });
  for (const value of ['2090-01-01T10:30', '2020-01-01T10:30Z', '2090-02-29T10:30Z']) {
    assert.throws(() => decisionInput({ reason, expiresAt: value }, true), { statusCode: 400 });
  }
});
