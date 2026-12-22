const test = require('node:test');
const assert = require('node:assert/strict');
const { createHmac } = require('node:crypto');
const { getCallIceConfig } = require('../modules/conversation/helpers/callIceConfig');

test('unconfigured local environment keeps STUN without leaking credentials', () => {
  assert.deepEqual(getCallIceConfig({}), { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
});

test('TURN credentials expire in one hour and match coturn HMAC, shared secret never returned', () => {
  const env = { TURN_URLS: 'turn:203.0.113.1:3478?transport=udp,turn:203.0.113.1:3478?transport=tcp', TURN_SECRET: 'test-only-shared-secret' };
  const config = getCallIceConfig(env, 1700000000000);
  const turn = config.iceServers[1];
  assert.equal(config.expiresAt, 1700003600);
  assert.match(turn.username, /^1700003600:[a-f0-9]{24}$/);
  assert.equal(turn.credential, createHmac('sha1', env.TURN_SECRET).update(turn.username).digest('base64'));
  assert.equal(turn.urls.length, 2);
  assert.ok(!JSON.stringify(config).includes(env.TURN_SECRET));
  assert.notEqual(getCallIceConfig(env, 1700000000000).iceServers[1].username, turn.username);
});

test('partial or invalid TURN config fails instead of silently falling back to STUN', () => {
  for (const env of [{ TURN_SECRET: 'test' }, { TURN_URLS: 'turn:example.org' }, { TURN_SECRET: 'test', TURN_URLS: 'https://example.org' }]) {
    assert.throws(() => getCallIceConfig(env), { statusCode: 500 });
  }
});

test('ICE config route enforces JWT and no-store, exposes only temporary credentials', async () => {
  const express = require('express');
  const jwt = require('jsonwebtoken');
  const controller = require.resolve('../modules/conversation/controllers/call.controller');
  const registry = require.resolve('../utils/modelRegistry');
  const savedRegistry = require.cache[registry];
  let version = 0;
  require.cache[registry] = { exports: { models: {
    Account: { findOne: async ({ where }) => where.account_id === 'a'
      ? { account_id: 'a', role: 'USER', auth_version: version } : null },
    ModerationAction: { findOne: async () => null },
  } } };
  // Call log actions are outside this route test; avoid loading the database/model registry.
  require.cache[controller] = { id: controller, filename: controller, loaded: true, exports: { updateCall() {}, endCall() {} } };
  const saved = { ...process.env };
  Object.assign(process.env, { JWT_ACCESS_SECRET: 'ice-route-test', TURN_URLS: 'turn:example.org:3478', TURN_SECRET: 'ice-shared-test' });
  const app = express();
  app.use('/api/v1/calls', require('../modules/conversation/routes/call.routes'));
  app.use((err, req, res, next) => { res.status(err.statusCode || 500).json({ message: err.message }); });
  const server = app.listen(0, '127.0.0.1');
  await new Promise(done => server.once('listening', done));
  const url = `http://127.0.0.1:${server.address().port}/api/v1/calls/ice-config`;
  try {
    for (const authorization of [undefined, 'Bearer invalid', 'Bearer ' + jwt.sign({ userId: 'u' }, process.env.JWT_ACCESS_SECRET, { expiresIn: -1 })]) {
      const res = await fetch(url, { headers: authorization ? { authorization } : {} });
      assert.equal(res.status, 401);
      assert.match(res.headers.get('cache-control'), /no-store/);
    }
    const res = await fetch(url, { headers: { authorization: 'Bearer ' + jwt.sign({ userId: 'u', accountId: 'a' }, process.env.JWT_ACCESS_SECRET, { expiresIn: 60 }) } });
    assert.equal(res.status, 200);
    assert.match(res.headers.get('cache-control'), /no-store/);
    const json = await res.json();
    assert.ok(json.data.iceServers[1].credential);
    assert.ok(!JSON.stringify(json).includes('ice-shared-test'));
    version++;
    const stale = jwt.sign({ userId: 'u', accountId: 'a', authVersion: 0 }, process.env.JWT_ACCESS_SECRET, { expiresIn: 60 });
    assert.equal((await fetch(url, { headers: { authorization: 'Bearer ' + stale } })).status, 401);
  } finally {
    await new Promise(done => server.close(done));
    for (const key of ['JWT_ACCESS_SECRET', 'TURN_URLS', 'TURN_SECRET']) {
      if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key];
    }
    delete require.cache[controller];
    if (savedRegistry) require.cache[registry] = savedRegistry;
    else delete require.cache[registry];
  }
});
