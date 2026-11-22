// Opt-in integration against the real local backend and the demo account only.
// Node has no browser cookie jar: keep it in this test process, never log tokens.
const assert = require('node:assert/strict');
const { demo, localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const { sequelize, models } = localBackend();
  const sessions = [];
  try {
    const account = await models.Account.findByPk(demo.accountId);
    assert.equal(account?.email, demo.email, 'Chạy npm.cmd run demo:auth trước.');
    const user = await models.User.findOne({ where: { account_id: demo.accountId } });
    const jwt = serverRequire('jsonwebtoken');
    const expired = jwt.sign({ accountId: demo.accountId, userId: user.user_id, role: 'USER' }, process.env.JWT_ACCESS_SECRET, { expiresIn: -1 });
    const baseUrl = process.env.AUTH_TEST_API || 'http://localhost:3000/api';
    const target = new URL(baseUrl);
    assert.ok(target.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(target.hostname)
      && ['3000', '5173'].includes(target.port) && target.pathname === '/api', 'Chỉ kiểm thử backend/proxy local.');
    let cookie = '';
    let marker = true;
    let forceExpired = 0;
    const paths = [];
    const signedOut = { get: () => marker, set: value => { marker = value; } };
    async function cookieFetch(url, options) {
      const headers = new Headers(options.headers);
      if (cookie) headers.set('Cookie', cookie);
      if (forceExpired > 0 && url.endsWith('/v1/account/me')) {
        forceExpired -= 1;
        headers.set('Authorization', `Bearer ${expired}`);
      }
      paths.push(new URL(url).pathname);
      const response = await fetch(url, { ...options, headers });
      for (const value of response.headers.getSetCookie()) {
        if (value.startsWith('refreshToken=')) {
          const part = value.split(';')[0];
          cookie = part === 'refreshToken=' ? '' : part;
        }
      }
      return response;
    }
    const { createAuthSession } = await import('../src/features/auth/session.js');
    const makeSession = () => {
      const session = createAuthSession({ baseUrl, fetchImpl: cookieFetch, signedOut });
      sessions.push(session); return session;
    };
    const session = makeSession();
    assert.equal((await fetch(`${baseUrl}/v1/account/me`)).status, 401);
    await session.restore();
    await assert.rejects(session.login({ email: demo.email, password: 'WrongPassword123!' }), { status: 401 });
    console.log('PASS: protected API rejects guests; wrong password stays signed out.');

    await session.login({ email: demo.email, password: demo.password });
    assert.equal(session.getSnapshot().status, 'authenticated');
    assert.equal(session.getSnapshot().user.user_id, user.user_id);
    assert.equal(session.getSnapshot().user.full_name, user.full_name);
    assert.equal(session.getSnapshot().user.avatar_url, user.avatar_url);
    assert.ok(cookie.startsWith('refreshToken='));
    console.log('PASS: login + /me return the real demo identity and avatar.');

    const reloaded = makeSession();
    const beforeRestore = paths.filter(value => value.endsWith('/refresh-token')).length;
    await Promise.all([reloaded.restore(), reloaded.restore()]);
    assert.equal(reloaded.getSnapshot().status, 'authenticated');
    assert.equal(paths.filter(value => value.endsWith('/refresh-token')).length, beforeRestore + 1);
    console.log('PASS: reload restores via cookie, with one refresh for duplicate initialization.');

    const beforeExpiry = paths.filter(value => value.endsWith('/refresh-token')).length;
    forceExpired = 3;
    const responses = await Promise.all(Array.from({ length: 3 }, () => reloaded.request('/v1/account/me', { auth: true })));
    responses.forEach(response => assert.equal(response.data.account.account_id, demo.accountId));
    assert.equal(paths.filter(value => value.endsWith('/refresh-token')).length, beforeExpiry + 1);
    console.log('PASS: three real expired JWT responses share one refresh and recover.');

    const revokedCookie = cookie;
    await reloaded.logout();
    assert.equal(reloaded.getSnapshot().status, 'guest');
    assert.equal(reloaded.getSnapshot().notice, null);
    assert.equal(cookie, '');
    assert.equal(marker, true);
    const afterLogout = makeSession();
    await afterLogout.restore();
    assert.equal(afterLogout.getSnapshot().status, 'guest');
    const revoked = await fetch(`${baseUrl}/v1/auth/refresh-token`, { method: 'POST', headers: { Cookie: revokedCookie } });
    assert.equal(revoked.status, 401);
    console.log('PASS: logout clears cookie, revokes the server session, and reload stays signed out.');
  } finally {
    try { for (const session of sessions) await session.logout(); }
    finally { await sequelize.close(); }
  }
}

main().catch(error => { console.error('Integration failed:', error.message); process.exitCode = 1; });
