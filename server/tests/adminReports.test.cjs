const test = require('node:test');
const assert = require('node:assert/strict');
const { reportInput, appealInput, lockedInput, queueInput, resultInput } = require('../modules/reports/input');
const bad = fn => assert.throws(fn, { statusCode: 400 });

test('Report and appeal identity and ownership are server derived', () => {
  const data = { targetType: 'USER', targetId: 'user', categoryId: 'spam' };
  assert.equal(reportInput(data).content_id, 'user');
  for (const change of [{ targetType: 'MESSAGE' }, { reporter_id: 'me' }, { reported_id: 'new' },
    { categoryId: [] }, { description: ' ' }, { targetId: null }]) bad(() => reportInput({ ...data, ...change }));
  bad(() => appealInput({ reason: 'why', actionId: 'x', userId: 'y' }));
  bad(() => appealInput({ reason: ' ', actionId: 'x' }));
});

test('Decision only allows appropriate actions, dates and states', () => {
  const data = { status: 'RESOLVED', action: 'LOCK', reason: ' x ', expiresAt: '2099-05-01T00:00:00Z' };
  assert.equal(resultInput(data, false).reason, 'x');
  for (const change of [{ status: 'DISMISSED' }, { action: 'WARN' }, { action: 'REMOVE' },
    { expiresAt: '2020-01-01T00:00Z' }, { targetId: 'x' }]) bad(() => resultInput({ ...data, ...change }, false));
  bad(() => resultInput({ status: 'APPROVED', action: 'LOCK', reason: 'a' }, true));
});

test('Queues filter states, target types and dates by case kind', () => {
  assert.equal(queueInput({ page: '2', limit: '10', status: 'PENDING' }, true).offset, 10);
  bad(() => queueInput({ status: 'REJECTED' }, false));
  bad(() => queueInput({ status: 'RESOLVED' }, true));
  bad(() => queueInput({ q: 'private' }, true, true));
  bad(() => queueInput({ targetType: 'MESSAGE' }, false));
  bad(() => queueInput({ from: '2026-02-30', to: '2026-03-01' }, false));
});

test('Locked channel accepts only email and one-time code for the specified operation', () => {
  const data = { email: 'QA@example.invalid', code: '123456' };
  assert.equal(lockedInput(data, 'status').email, 'qa@example.invalid');
  bad(() => lockedInput(data, 'submit'));
  bad(() => lockedInput({ ...data, code: '111' }, 'status'));
  bad(() => lockedInput({ ...data, actionId: 'x', reason: 'a' }, 'submit'));
  bad(() => lockedInput({ email: 'x' }, 'code'));
});
