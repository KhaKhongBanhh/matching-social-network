// Opt-in local HTTP/DB check. Only unique identities created by this run are changed.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = process.env.PROFILE_TEST_API || 'http://localhost:5173/api';
  const target = new URL(baseUrl);
  assert.ok(target.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(target.hostname)
    && ['3000', '5173'].includes(target.port) && target.pathname === '/api', 'Only local API/proxy is allowed.');
  const { sequelize, models } = localBackend();
  const bcrypt = serverRequire('bcryptjs');
  const { createAuthSession } = await import('../src/features/auth/session.js');
  const fixtures = [];
  const sessions = [];
  const password = `Profile-${randomUUID()}!`;
  async function createIdentity(label) {
    const accountId = randomUUID(); const userId = randomUUID(); const email = `profile-${accountId}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, username: accountId, email,
        password_hash: await bcrypt.hash(password, 4), role: 'USER', is_active: true, is_email_verified: true }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: `Profile ${label}` }, { transaction });
      await models.UserProfile.create({ user_id: userId, education: 'Retained education', interests: ['Music'] }, { transaction });
    });
    fixtures.push({ accountId, userId, email });
    let cookie = ''; let signedOut = true;
    const session = createAuthSession({ baseUrl,
      signedOut: { get: () => signedOut, set: value => { signedOut = value; } },
      fetchImpl: async (url, options) => {
        const headers = new Headers(options.headers); if (cookie) headers.set('Cookie', cookie);
        const response = await fetch(url, { ...options, headers });
        for (const value of response.headers.getSetCookie()) if (value.startsWith('refreshToken=')) cookie = value.split(';')[0];
        return response;
      },
    });
    sessions.push(session); await session.restore(); await session.login({ email, password });
    return { session, accountId, userId, email };
  }
  try {
    const owner = await createIdentity('owner'); const other = await createIdentity('other');
    const put = async (body, session = owner.session) => (await session.request('/v1/account/me', { method: 'PUT', auth: true, body })).data;
    const get = async session => (await session.request('/v1/account/me', { auth: true })).data;
    assert.equal((await fetch(`${baseUrl}/v1/account/me`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 401);
    const changed = await put({ full_name: '  Người thử hồ sơ 🌿  ', bio: '  Xin chào  ', location: '  Đà Nẵng  ',
      website: 'https://example.test/about', date_of_birth: '2000-02-29', gender: 'OTHER' });
    assert.equal(changed.user_id, owner.userId); assert.equal(changed.full_name, 'Người thử hồ sơ 🌿');
    assert.equal(changed.bio, 'Xin chào'); assert.equal(changed.location, 'Đà Nẵng');
    assert.equal(changed.date_of_birth, '2000-02-29'); assert.equal(changed.gender, 'OTHER');
    assert.equal((await get(owner.session)).user.website, 'https://example.test/about');
    await put({ bio: 'Changed bio only' });
    assert.equal((await get(owner.session)).user.full_name, changed.full_name);
    assert.equal((await get(owner.session)).profile.education, 'Retained education');
    console.log('PASS: guest denied; six fields persist and trim, partial update retains omitted fields and extended profile.');

    for (const value of [null, '', '   ']) {
      await put({ date_of_birth: '2000-02-29', gender: 'MALE', bio: 'bio', location: 'location', website: 'https://example.test' });
      const cleared = await put(Object.fromEntries(['date_of_birth', 'gender', 'bio', 'location', 'website'].map(field => [field, value])));
      for (const field of ['date_of_birth', 'gender', 'bio', 'location', 'website']) assert.equal(cleared[field], null);
    }
    const invalid = [
      { full_name: null }, { full_name: '' }, { full_name: 'a' }, { full_name: 42 }, { full_name: '🌿'.repeat(101) },
      { bio: [] }, { bio: 'x'.repeat(501) }, { location: 'x'.repeat(256) },
      { gender: 'UNKNOWN' }, { date_of_birth: '2023-02-29' }, { date_of_birth: '0000-01-01' },
      { date_of_birth: '2000-01-01T00:00:00Z' }, { date_of_birth: '2999-01-01' },
      { website: 'javascript:alert(1)' }, { website: 'ftp://example.test' }, { website: 'example.test' },
      { website: 'https://user:pass@example.test' }, { website: `https://example.test/${'x'.repeat(250)}` },
    ];
    for (const body of invalid) await assert.rejects(put(body), { status: 400 });
    const before = await get(owner.session);
    await assert.rejects(put({ full_name: 'Must not persist', date_of_birth: '2023-02-29' }), { status: 400 });
    assert.deepEqual((await get(owner.session)).user, before.user);
    console.log('PASS: optional fields clear via null/empty/whitespace; invalid name/date/gender/types/URL rejected without partial writes.');

    await put({ user_id: other.userId, account_id: other.accountId, email: 'ignored@example.test', role: 'ADMIN', avatar_url: 'ignored', full_name: 'Owner name' });
    assert.equal((await get(other.session)).user.full_name, 'Profile other');
    const own = await get(owner.session);
    assert.equal(own.account.email, owner.email); assert.equal(own.account.role, 'USER');
    assert.equal(own.user.user_id, owner.userId); assert.equal(own.user.avatar_url, null);
    console.log('PASS: authenticated identity is the only update target; protected/unknown fields cannot change accounts, role or avatar.');

    const { createProfileService } = await import('../src/features/profile/profileService.js');
    const { profileValues } = await import('../src/features/profile/profileValidation.js');
    const service = createProfileService(owner.session);
    const baseline = profileValues(own.user);
    await service.save({ ...baseline, full_name: 'Tên đồng bộ 🌿', website: 'https://example.test/profile', gender: 'FEMALE' }, baseline);
    assert.equal(owner.session.getSnapshot().user.full_name, 'Tên đồng bộ 🌿');
    assert.equal(owner.session.getSnapshot().account.account_id, owner.accountId);
    assert.equal(owner.session.getSnapshot().profile.education, 'Retained education');
    const saved = profileValues(owner.session.getSnapshot().user);
    await service.save({ ...saved, website: '', gender: '' }, saved);
    assert.equal(owner.session.getSnapshot().user.website, null); assert.equal(owner.session.getSnapshot().user.gender, null);
    await owner.session.restore({ retry: true });
    assert.equal(owner.session.getSnapshot().user.full_name, 'Tên đồng bộ 🌿');
    assert.equal((await service.reload()).full_name, 'Tên đồng bộ 🌿');
    console.log('PASS: frontend service/session publish confirmed name immediately, retain account/profile, clear optional fields and survive session restoration.');
  } finally {
    try {
      for (const session of sessions) await session.logout();
      for (const fixture of fixtures) {
        assert.equal(await models.Account.destroy({ where: { account_id: fixture.accountId, email: fixture.email } }), 1);
        assert.equal(await models.User.count({ where: { user_id: fixture.userId } }), 0);
      }
      console.log('CLEANUP: only this run’s temporary accounts/users/profiles removed.');
    } finally { await sequelize.close(); }
  }
}
main().catch(error => { console.error('Profile integration failed:', error.message); process.exitCode = 1; });
