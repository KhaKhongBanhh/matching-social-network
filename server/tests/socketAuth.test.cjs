const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const { verifySocketToken, authenticateSocket, enforceSocketLifetime } = require('../sockets/socketAuth');
const { models } = require('../utils/modelRegistry');
process.env.JWT_ACCESS_SECRET = 'socket-test-only-secret';
const sign = (claims, options = {}) => jwt.sign(claims, process.env.JWT_ACCESS_SECRET, { expiresIn: 30, ...options });

test('socket requires HS256 access identity and a finite expiry', () => {
  assert.equal(verifySocketToken(sign({ accountId: 'a', userId: 'u' })).userId, 'u');
  for (const value of [null, 'bad', sign({ accountId: 'a' }), sign({ accountId: 'a', userId: 'u', token_use: 'refresh' }),
    sign({ accountId: 'a', userId: 'u' }, { algorithm: 'HS384' }), sign({ accountId: 'a', userId: 'u' }, { expiresIn: -1 })]) assert.throws(() => verifySocketToken(value));
  assert.throws(() => verifySocketToken(jwt.sign({ accountId: 'a', userId: 'u' }, process.env.JWT_ACCESS_SECRET)));
});
test('socket rejects inactive accounts and mismatched user/account, rejects inconsistent role and locked accounts', async t => {
  const lock = t.mock.method(models.ModerationAction, 'findOne', async () => null);
  const originalAccount = models.Account.findOne, originalUser = models.User.findOne;
  const socket = { handshake: { auth: { token: sign({ accountId: 'a', userId: 'u', role: 'ADMIN' }) } } };
  try {
    models.Account.findOne = async () => null;
    await authenticateSocket(socket, error => assert.equal(error.data.code, 'AUTH_INVALID'));
    models.Account.findOne = async () => ({ account_id: 'a', role: 'USER', auth_version: 0 });
    models.User.findOne = async () => ({ user_id: 'u' });
    await authenticateSocket(socket, error => assert.equal(error.data.code, 'AUTH_INVALID'));
    socket.handshake.auth.token = sign({ accountId: 'a', userId: 'u', role: 'USER' });
    lock.mock.mockImplementationOnce(async () => ({ action_id: 'locked' }));
    await authenticateSocket(socket, error => assert.equal(error.data.code, 'AUTH_INVALID'));
    models.User.findOne = async () => null;
    await authenticateSocket(socket, error => assert.equal(error.data.code, 'AUTH_INVALID'));
    models.User.findOne = async () => ({ user_id: 'u' });
    await authenticateSocket(socket, error => assert.equal(error, undefined));
    assert.equal(socket.role, 'USER'); assert.ok(socket.expiresAt > Date.now());
  } finally { models.Account.findOne = originalAccount; models.User.findOne = originalUser; }
});
test('connected sockets expire and drop packets after token expiry', async () => {
  const events = [], handlers = {}; let packetGuard;
  const socket = { expiresAt: Date.now() + 30, emit: name => events.push(name), disconnect: () => { events.push('disconnect'); handlers.disconnect?.() },
    on: (name, fn) => { handlers[name] = fn }, use: fn => { packetGuard = fn } };
  enforceSocketLifetime(socket);
  packetGuard([], () => events.push('allowed'));
  await new Promise(done => setTimeout(done, 60));
  assert.deepEqual(events, ['allowed', 'session_expired', 'disconnect']);
  let next = false; packetGuard([], () => { next = true }); assert.equal(next, false);
});
