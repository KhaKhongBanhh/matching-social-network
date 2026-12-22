const test = require('node:test');
const assert = require('node:assert/strict');
const { identifier, decisionInput, listInput } = require('../modules/admin/helpers/userInput');
const bad = { statusCode: 400 };

test('admin list validates filters and boundaries, preserves search literals', () => {
  assert.deepEqual(listInput({ page: '2', limit: '100', verified: 'false', q: ' _% ' }), {
    page: 2, limit: 100, offset: 100, q: '_%', verified: false, status: 'ALL',
  });
  for (const query of [{ page: '2x' }, { limit: '0' }, { limit: '101' }, { q: ['a','b'] },
    { q: 'a'.repeat(256) }, { verified: '1' }, { status: 'ADMIN' }, { role: 'ADMIN' }]) {
    assert.throws(() => listInput(query), bad);
  }
  assert.throws(() => listInput({ q: 'x' }, true), bad);
  assert.equal(identifier('acc-001'), 'acc-001');
  for (const id of ['', 'x'.repeat(51), 'a/b', '\0']) assert.throws(() => identifier(id), bad);
});

test('admin decision validates the reason, expiration and accepted fields', () => {
  for (const body of [undefined, [], {}, { reason: ' ' }, { reason: 2 }, { reason: 'x'.repeat(2001) },
    { reason: 'test', reverseId: 'id' }, { reason: 'test', actor_account_id: 'actor' }]) {
    assert.throws(() => decisionInput(body), bad);
  }
  assert.deepEqual(decisionInput({ reason: '  test  ', expiresAt: null }, true), { reason: 'test' });
  const expiresAt = '2096-02-29T12:00:00+07:00';
  assert.equal(decisionInput({ reason: 'test', expiresAt }, true).expiresAt.toISOString(), '2096-02-29T05:00:00.000Z');
  assert.throws(() => decisionInput({ reason: 'test', expiresAt }), bad);
  for (const invalid of [false, '', '2000-01-01T00:00:00Z', '2099-02-29T00:00:00Z',
    '2099-01-01T00:00:00', '2099-01-01T24:00:00Z', '2099-01-01']) {
    assert.throws(() => decisionInput({ reason: 'test', expiresAt: invalid }, true), bad);
  }
});
