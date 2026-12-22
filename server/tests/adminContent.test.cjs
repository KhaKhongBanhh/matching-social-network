const test = require('node:test');
const assert = require('node:assert/strict');
const { contentInput } = require('../modules/admin/helpers/userInput');

test('content review supports literal search, explicit status and Vietnam calendar date range', () => {
  const input = contentInput({ q: ' 100% ', author: ' Mai ', page: '2', limit: '3', status: 'REMOVED',
    from: '2024-02-29', to: '2024-02-29' });
  assert.equal(input.q, '100%');
  assert.equal(input.author, 'Mai');
  assert.equal(input.offset, 3);
  assert.equal(input.status, 'REMOVED');
  assert.equal(input.from, input.to);
  assert.equal(contentInput({}).status, 'ALL');
});

test('content review rejects invalid filters and duplicate query parameters', () => {
  for (const query of [{ author: ['one','two'] }, { author: 'a'.repeat(101) }, { status: 'ACTIVE' },
    { limit: '101' }, { q: ['a','b'] }, { role: 'ADMIN' }, { from: '2024-02-29' },
    { from: '2024-01-02', to: '2024-01-01' }, { from: '2024-02-30', to: '2024-03-01' }]) {
    assert.throws(() => contentInput(query), { statusCode: 400 });
  }
});
