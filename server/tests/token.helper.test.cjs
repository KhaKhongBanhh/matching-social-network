const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const jwt = require('jsonwebtoken');
process.env.JWT_REFRESH_SECRET = 'unit-test-refresh-secret-only';
process.env.JWT_REFRESH_EXPIRES_IN = '7d';
const { generateRefreshToken, verifyRefreshToken, hashRefreshToken, matchesRefreshHash } = require('../modules/account/helpers/token.helper');

test('issuing in the same second gives unique tokens/jti, with a stable session ID', () => {
  const sid = randomUUID(); const tokens = Array.from({ length: 20 }, () => generateRefreshToken({ accountId: 'unit', sid }));
  assert.equal(new Set(tokens).size, 20);
  assert.equal(new Set(tokens.map(value => verifyRefreshToken(value).jti)).size, 20);
  for (const value of tokens) assert.equal(verifyRefreshToken(value).sid, sid);
});
test('full-token hashes distinguish JWTs with identical first 72 bytes; bcrypt/invalid hashes never match', () => {
  const sid = randomUUID(); const first = generateRefreshToken({ accountId: 'unit', sid });
  const second = generateRefreshToken({ accountId: 'unit', sid });
  assert.equal(first.slice(0, 72), second.slice(0, 72));
  assert.notEqual(hashRefreshToken(first), hashRefreshToken(second));
  assert.equal(matchesRefreshHash(first, hashRefreshToken(first)), true);
  assert.equal(matchesRefreshHash(second, hashRefreshToken(first)), false);
  for (const stored of [null, '', '$2b$10$legacy', 'rt2:bad', `rt2:${'a'.repeat(65)}`]) assert.equal(matchesRefreshHash(first, stored), false);
});
test('only v2 signed HS256 refresh tokens with valid sid/jti/type/expiry claims are accepted', () => {
  const valid = { accountId: 'unit', sid: randomUUID(), token_use: 'refresh', ver: 2, jti: randomUUID() };
  const sign = (changes, options = {}) => jwt.sign({ ...valid, ...changes }, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d', ...options });
  for (const changes of [{ ver: 1 }, { token_use: 'access' }, { sid: 'bad' }, { sid: [randomUUID()] }, { jti: 'bad' }, { accountId: '' }, { accountId: 123 }, { accountId: 'x'.repeat(51) }]) {
    assert.throws(() => verifyRefreshToken(sign(changes)));
  }
  assert.throws(() => verifyRefreshToken(jwt.sign({ ...valid, jti: [randomUUID()] }, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d' })));
  assert.throws(() => verifyRefreshToken(sign({}, { algorithm: 'HS384' })));
  assert.throws(() => verifyRefreshToken(jwt.sign({ accountId: 'unit' }, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d' })));
  assert.throws(() => verifyRefreshToken(jwt.sign(valid, process.env.JWT_REFRESH_SECRET)));
});
test('expiry is enforced for refresh; logout may verify an expired signed ancestor', () => {
  const expired = jwt.sign({ accountId: 'unit', sid: randomUUID(), token_use: 'refresh', ver: 2, jti: randomUUID(), iat: 1 }, process.env.JWT_REFRESH_SECRET, { expiresIn: 1 });
  assert.throws(() => verifyRefreshToken(expired));
  assert.equal(verifyRefreshToken(expired, { ignoreExpiration: true }).accountId, 'unit');
});
test('tampered, oversized, wrong-secret and missing tokens are refused', () => {
  const token = generateRefreshToken({ accountId: 'unit' });
  for (const value of [undefined, null, {}, '', 'x'.repeat(4097), `${token.split('.').slice(0, 2).join('.')}.invalid`]) assert.throws(() => verifyRefreshToken(value));
  assert.throws(() => verifyRefreshToken(jwt.sign({ accountId: 'unit' }, 'wrong-secret', { expiresIn: '7d' })));
});
test('refresh expiry follows configured TTL rather than a hard-coded seven days', () => {
  const previous = process.env.JWT_REFRESH_EXPIRES_IN;
  try {
    process.env.JWT_REFRESH_EXPIRES_IN = '45m';
    const claims = verifyRefreshToken(generateRefreshToken({ accountId: 'unit' }));
    assert.equal(claims.exp - claims.iat, 45 * 60);
  } finally { process.env.JWT_REFRESH_EXPIRES_IN = previous; }
});
