// Real local API/DB regression. Never logs token/cookie values or changes existing users.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = process.env.REFRESH_TEST_API || 'http://localhost:5173/api';
  const target = new URL(baseUrl);
  assert.ok(target.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(target.hostname)
    && ['3000', '5173'].includes(target.port) && target.pathname === '/api', 'Only local API/proxy allowed.');
  const { sequelize, models } = localBackend();
  const { Op } = serverRequire('sequelize');
  const bcrypt = serverRequire('bcryptjs');
  const jwt = serverRequire('jsonwebtoken');
  const { verifyRefreshToken, hashRefreshToken, generateRefreshToken } = serverRequire('./modules/account/helpers/token.helper');
  const { RefreshSessionService } = serverRequire('./modules/account/services/refreshSession.service');
  const AuthService = serverRequire('./modules/account/services/auth.service');
  const fixtures = [];
  const password = `Refresh-${randomUUID()}!`;
  const tokenOf = cookie => decodeURIComponent(cookie.slice('refreshToken='.length));
  const claimsOf = session => verifyRefreshToken(tokenOf(session.cookie));
  const status = (result, expected) => assert.equal(result.status, expected, `Unexpected HTTP status for ${result.path}`);
  async function call(path, { cookie, access, method = 'POST', body } = {}) {
    const headers = { Accept: 'application/json' };
    if (cookie) headers.Cookie = cookie;
    if (access) headers.Authorization = `Bearer ${access}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${baseUrl}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(15000) });
    const payload = await response.json();
    const setCookie = response.headers.getSetCookie().find(value => value.startsWith('refreshToken='));
    return { path, status: response.status, payload, access: payload?.data?.access_token,
      cookie: setCookie?.split(';')[0], setCookie };
  }
  async function makeIdentity(label) {
    const accountId = randomUUID(), userId = randomUUID(), email = `refresh-${accountId}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, email, username: accountId,
        password_hash: await bcrypt.hash(password, 4), role: 'USER', is_active: true, is_email_verified: true }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: `Refresh ${label}` }, { transaction });
    });
    const fixture = { accountId, userId, email }; fixtures.push(fixture); return fixture;
  }
  async function login(fixture) {
    const result = await call('/v1/auth/login', { body: { email: fixture.email, password } });
    status(result, 200); assert.ok(result.cookie?.length > 20); assert.ok(result.access);
    assert.match(result.setCookie, /HttpOnly/i); assert.match(result.setCookie, /SameSite=Strict/i);
    return result;
  }
  const refresh = session => call('/v1/auth/refresh-token', { cookie: session.cookie });
  const row = session => models.RefreshToken.findByPk(claimsOf(session).sid);
  try {
    const owner = await makeIdentity('owner'), other = await makeIdentity('other');
    const [first, second] = await Promise.all([login(owner), login(owner)]);
    assert.ok(first.cookie !== second.cookie); assert.notEqual(claimsOf(first).sid, claimsOf(second).sid);
    const record = await row(first);
    assert.match(record.token_hash, /^rt2:[a-f0-9]{64}$/);
    assert.ok(record.token_hash === hashRefreshToken(tokenOf(first.cookie)));
    assert.equal(record.expires_at.getTime(), claimsOf(first).exp * 1000);
    let rotated = await refresh(first); status(rotated, 200);
    assert.ok(rotated.cookie !== first.cookie); assert.equal(claimsOf(rotated).sid, claimsOf(first).sid);
    assert.notEqual(claimsOf(rotated).jti, claimsOf(first).jti);
    assert.equal(await models.RefreshToken.count({ where: { token_id: claimsOf(first).sid } }), 1);
    status(await refresh(first), 401); // Replay revokes this family, not all accounts/sessions.
    status(await refresh(rotated), 401); assert.equal((await row(rotated)).is_revoked, true);
    const secondRotated = await refresh(second); status(secondRotated, 200);
    console.log('PASS: unique login sessions, full SHA-256, JWT-aligned expiry, in-place rotation and replay revocation isolated to one session.');

    let session = await login(owner);
    const loggedOut = await call('/v1/auth/logout', { cookie: session.cookie, access: session.access });
    status(loggedOut, 200); assert.equal(loggedOut.cookie, 'refreshToken=');
    status(await refresh(session), 401);
    session = await login(owner); const ancestor = session;
    session = await refresh(session); status(session, 200);
    status(await call('/v1/auth/logout', { cookie: ancestor.cookie, access: session.access }), 200);
    status(await refresh(session), 401);
    let foreign = await login(other); const own = await login(owner);
    status(await call('/v1/auth/logout', { cookie: foreign.cookie, access: own.access }), 200);
    foreign = await refresh(foreign); status(foreign, 200);
    status(await refresh(own), 200);
    console.log('PASS: logout rejects replay, closes rotated descendants, and never revokes a different account cookie.');

    const active = await login(owner);
    const legacy = jwt.sign({ accountId: owner.accountId }, process.env.JWT_REFRESH_SECRET, { expiresIn: '7d' });
    const legacyId = randomUUID();
    await models.RefreshToken.create({ token_id: legacyId, account_id: owner.accountId,
      token_hash: await bcrypt.hash(legacy, 4), expires_at: new Date(Date.now() + 86400000) });
    const expired = jwt.sign({ accountId: owner.accountId, sid: randomUUID(), ver: 2,
      token_use: 'refresh', jti: randomUUID(), iat: 1 }, process.env.JWT_REFRESH_SECRET, { expiresIn: 1 });
    const unknown = generateRefreshToken({ accountId: owner.accountId });
    for (const value of [undefined, 'not-a-jwt', legacy, expired, unknown, `${tokenOf(active.cookie)}invalid`]) {
      status(await call('/v1/auth/refresh-token', { cookie: value ? `refreshToken=${value}` : undefined }), 401);
    }
    assert.equal((await models.RefreshToken.findByPk(legacyId)).is_revoked, false);
    status(await refresh(active), 200);
    const dbExpired = await login(owner);
    await models.RefreshToken.update({ expires_at: new Date(0) }, { where: { token_id: claimsOf(dbExpired).sid } });
    status(await refresh(dbExpired), 401);
    const disabled = await login(other);
    await models.Account.update({ is_active: false }, { where: { account_id: other.accountId } });
    status(await refresh(disabled), 401);
    await models.Account.update({ is_active: true }, { where: { account_id: other.accountId } });
    console.log('PASS: legacy/missing/malformed/tampered/expired/unknown tokens, DB expiry and disabled account denied; legacy rows not migrated or accepted.');

    for (let i = 0; i < 3; i++) {
      const racing = await login(owner);
      const outcomes = await Promise.all([refresh(racing), refresh(racing)]);
      assert.deepEqual(outcomes.map(item => item.status).sort(), [200, 401]);
      const winner = outcomes.find(item => item.status === 200);
      status(await refresh(winner), 401); // Strict replay protection intentionally closes the winner too.
      assert.equal((await row(racing)).is_revoked, true);

      const logoutRace = await login(owner);
      const [renewed, closed] = await Promise.all([refresh(logoutRace), call('/v1/auth/logout', { cookie: logoutRace.cookie, access: logoutRace.access })]);
      status(closed, 200); assert.ok([200, 401].includes(renewed.status));
      if (renewed.status === 200) status(await refresh(renewed), 401);
      assert.equal((await row(logoutRace)).is_revoked, true);

      const allRace = await login(owner);
      const [allRenewed, allClosed] = await Promise.all([refresh(allRace), call('/v1/auth/logout-all', { access: allRace.access })]);
      status(allClosed, 200); assert.ok([200, 401].includes(allRenewed.status));
      if (allRenewed.status === 200) status(await refresh(allRenewed), 401);
      assert.equal(await models.RefreshToken.count({ where: { account_id: owner.accountId, is_revoked: false } }), 0);
    }
    foreign = await refresh(foreign); status(foreign, 200);
    console.log('PASS: three double-refresh, refresh/logout and refresh/logout-all races; no active descendant escapes revocation, other account remains usable.');

    const settingsCurrent = await login(owner), settingsOther = await login(owner);
    const currentClaims = claimsOf(settingsCurrent), otherClaims = claimsOf(settingsOther);
    const listed = await call('/v1/settings/sessions', { method: 'GET', access: settingsCurrent.access, cookie: settingsCurrent.cookie });
    status(listed, 200); assert.equal(listed.payload.data.filter(item => item.is_current).length, 1);
    assert.equal(listed.payload.data.find(item => item.is_current).token_id, currentClaims.sid);
    assert.equal(JSON.stringify(listed.payload.data).includes('token_hash'), false);
    status(await call(`/v1/settings/sessions/${currentClaims.sid}`, { method: 'DELETE', access: settingsCurrent.access, cookie: settingsCurrent.cookie }), 400);
    status(await call(`/v1/settings/sessions/${claimsOf(foreign).sid}`, { method: 'DELETE', access: settingsCurrent.access, cookie: settingsCurrent.cookie }), 404);
    status(await call('/v1/settings/sessions', { method: 'DELETE', access: settingsCurrent.access, cookie: 'refreshToken=bad' }), 400);
    assert.equal((await row(settingsOther)).is_revoked, false);
    const others = await call('/v1/settings/sessions', { method: 'DELETE', access: settingsCurrent.access, cookie: settingsCurrent.cookie });
    status(others, 200); assert.equal(others.payload.data.revoked_count, 1);
    status(await refresh(settingsOther), 401); status(await refresh(settingsCurrent), 200);
    const extra = await login(owner), targetSession = await login(owner);
    status(await call(`/v1/settings/sessions/${claimsOf(targetSession).sid}`, { method: 'DELETE', access: extra.access, cookie: extra.cookie }), 200);
    status(await refresh(targetSession), 401);
    assert.equal((await models.RefreshToken.findByPk(otherClaims.sid)).is_revoked, true);
    console.log('PASS: settings identifies exactly one current session, isolates accounts, rejects invalid-current bulk revoke and revokes exact other sessions.');

    const rollback = await login(owner); const sid = claimsOf(rollback).sid;
    const before = await row(rollback); const hook = `refresh-rollback-${randomUUID()}`;
    models.RefreshToken.addHook('afterUpdate', hook, record => { if (record.token_id === sid) throw new Error('Intentional rotation rollback'); });
    try { await assert.rejects(RefreshSessionService.rotate(tokenOf(rollback.cookie)), /Intentional rotation rollback/); }
    finally { models.RefreshToken.removeHook('afterUpdate', hook); }
    const after = await row(rollback);
    assert.ok(after.token_hash === before.token_hash); assert.equal(after.is_revoked, false);
    status(await refresh(rollback), 200);

    const openHook = `login-rollback-${randomUUID()}`; let cookieSent = false;
    const countBefore = await models.RefreshToken.count({ where: { account_id: owner.accountId } });
    models.RefreshToken.addHook('afterCreate', openHook, record => { if (record.account_id === owner.accountId) throw new Error('Intentional login rollback'); });
    try {
      await assert.rejects(AuthService.login({ email: owner.email, password }, { headers: {}, ip: '127.0.0.1' },
        { cookie: () => { cookieSent = true; } }), /Intentional login rollback/);
    } finally { models.RefreshToken.removeHook('afterCreate', openHook); }
    assert.equal(cookieSent, false);
    assert.equal(await models.RefreshToken.count({ where: { account_id: owner.accountId } }), countBefore);

    const logoutRollback = await login(owner); const logoutSid = claimsOf(logoutRollback).sid;
    const logoutHook = `logout-rollback-${randomUUID()}`; let cookieCleared = false;
    models.RefreshToken.addHook('afterBulkUpdate', logoutHook, options => {
      if (options.where.token_id === logoutSid) throw new Error('Intentional logout rollback');
    });
    try {
      await assert.rejects(AuthService.logout(tokenOf(logoutRollback.cookie), owner.accountId,
        { clearCookie: () => { cookieCleared = true; } }), /Intentional logout rollback/);
    } finally { models.RefreshToken.removeHook('afterBulkUpdate', logoutHook); }
    assert.equal(cookieCleared, false); assert.equal((await row(logoutRollback)).is_revoked, false);
    status(await refresh(logoutRollback), 200);
    console.log('PASS: forced rotation/login/logout failures roll back DB changes and never publish/clear cookies before commit.');
  } finally {
    try {
      for (const fixture of fixtures) {
        // Exact run-owned IDs, including legacy test rows; no global token cleanup.
        await models.RefreshToken.destroy({ where: { account_id: fixture.accountId } });
        assert.equal(await models.Account.destroy({ where: { account_id: fixture.accountId, email: fixture.email } }), 1);
        assert.equal(await models.User.count({ where: { user_id: fixture.userId } }), 0);
      }
      if (fixtures.length) assert.equal(await models.RefreshToken.count({ where: { account_id: { [Op.in]: fixtures.map(item => item.accountId) } } }), 0);
      console.log('CLEANUP: only this run’s temporary accounts/users/token rows removed.');
    } finally { await sequelize.close(); }
  }
}
main().catch(error => { console.error('Refresh integration failed:', error.message); process.exitCode = 1; });
