// Opt-in local HTTP/DB check; only this run's unique identities are changed.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = process.env.PROFILE_DETAILS_TEST_API || 'http://localhost:5173/api';
  const target = new URL(baseUrl);
  assert.ok(target.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(target.hostname)
    && ['3000', '5173'].includes(target.port) && target.pathname === '/api', 'Only local API/proxy allowed.');
  const { sequelize, models } = localBackend();
  const bcrypt = serverRequire('bcryptjs');
  const { createAuthSession } = await import('../src/features/auth/session.js');
  const fixtures = [], sessions = [];
  const password = `Details-${randomUUID()}!`;
  async function createIdentity(label) {
    const accountId = randomUUID(), userId = randomUUID(), email = `details-${accountId}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, username: accountId, email,
        password_hash: await bcrypt.hash(password, 4), role: 'USER', is_active: true, is_email_verified: true }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: `Details ${label}`, bio: 'Keep basic bio' }, { transaction });
      await models.UserProfile.create({ user_id: userId, education: 'Retained education', privacy_level: 'PUBLIC' }, { transaction });
    });
    fixtures.push({ accountId, userId, email });
    let cookie = '', signedOut = true;
    const session = createAuthSession({ baseUrl, signedOut: { get: () => signedOut, set: value => { signedOut = value; } },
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
    const owner = await createIdentity('owner'), other = await createIdentity('other');
    const put = async (body, session = owner.session) => (await session.request('/v1/account/me/profile', { method: 'PUT', auth: true, body })).data;
    const get = async session => (await session.request('/v1/account/me', { auth: true })).data;
    assert.equal((await fetch(`${baseUrl}/v1/account/me/profile`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 401);
    const fields = { phone_number: ' +84 (90) 123-456 ', relationship_status: ' Độc thân ', education: ' Đại học 🌿 ', work: ' Thiết kế ', interests: ['  Cà   phê ', 'Âm nhạc'] };
    const saved = await put(fields);
    assert.equal(saved.user_id, owner.userId); assert.equal(saved.phone_number, '+84 (90) 123-456');
    assert.equal(saved.relationship_status, 'Độc thân'); assert.equal(saved.education, 'Đại học 🌿');
    assert.equal(saved.work, 'Thiết kế'); assert.deepEqual(saved.interests, ['Cà phê', 'Âm nhạc']);
    assert.equal((await get(owner.session)).profile.work, 'Thiết kế');
    await put({ work: 'Chỉ đổi công việc' });
    assert.equal((await get(owner.session)).profile.education, saved.education);
    console.log('PASS: guest denied; five detail fields trim/normalize, persist and retain omitted values.');

    for (const value of [null, '', '  ']) {
      await put(fields);
      const cleared = await put({ phone_number: value, relationship_status: value, education: value, work: value, interests: [] });
      for (const field of ['phone_number', 'relationship_status', 'education', 'work']) assert.equal(cleared[field], null);
      assert.deepEqual(cleared.interests, []);
    }
    await put({ education: '🌿'.repeat(500), work: '🌿'.repeat(500), relationship_status: '🌿'.repeat(50), phone_number: '1'.repeat(20), interests: Array.from({ length: 10 }, (_, i) => `${i}${'🌿'.repeat(39)}`) });
    const invalid = [{ phone_number: '---' }, { phone_number: 'abc' }, { phone_number: '1'.repeat(21) },
      { relationship_status: '🌿'.repeat(51) }, { education: '🌿'.repeat(501) }, { work: 'x'.repeat(501) },
      { interests: null }, { interests: 'Music' }, { interests: [null] }, { interests: [42] },
      { interests: [''] }, { interests: ['  '] }, { interests: ['🌿'.repeat(41)] },
      { interests: ['Music', ' music '] }, { interests: ['Cà phê', 'Cà phê'] },
      { interests: Array.from({ length: 11 }, (_, i) => `${i}`) }];
    for (const field of ['phone_number', 'relationship_status', 'education', 'work']) {
      for (const value of [true, 42, {}, [], ['text']]) invalid.push({ [field]: value });
    }
    const before = await get(owner.session);
    for (const body of invalid) await assert.rejects(put({ ...body, work: body.work ?? 'Must not persist' }), { status: 400 });
    assert.deepEqual((await get(owner.session)).profile, before.profile);
    await assert.rejects(put([]), { status: 400 });
    console.log('PASS: null/empty clears, Unicode boundaries, type/length/duplicate/count validation and no partial writes.');

    await put({ user_id: other.userId, account_id: other.accountId, role: 'ADMIN', privacy_level: 'PRIVATE', full_name: 'Ignored', avatar_url: 'Ignored', work: 'Owner work' });
    const own = await get(owner.session), foreign = await get(other.session);
    assert.equal(own.account.role, 'USER'); assert.equal(own.user.full_name, 'Details owner');
    assert.equal(own.user.bio, 'Keep basic bio'); assert.equal(own.user.avatar_url, null);
    assert.equal(own.profile.privacy_level, 'PUBLIC'); assert.equal(foreign.profile.work, null);
    const publicView = (await other.session.request(`/v1/account/users/${owner.userId}`, { auth: true })).data;
    assert.equal(publicView.profile.work, 'Owner work'); assert.equal(Object.hasOwn(publicView.profile, 'phone_number'), false);
    console.log('PASS: ownership/protected/basic/media/privacy fields preserved; phone is absent from other-user profile response.');
    const { createProfileDetailsService } = await import('../src/features/profile/profileDetailsService.js');
    const { detailValues } = await import('../src/features/profile/profileDetailsValidation.js');
    await owner.session.reloadProfile();
    const service = createProfileDetailsService(owner.session), baseline = detailValues(owner.session.getSnapshot().profile);
    await service.save({ ...baseline, work: 'Đồng bộ ngay', education: 'Học vấn mới', interests: ['Đọc sách', 'Cà phê'] }, baseline);
    assert.equal(owner.session.getSnapshot().profile.work, 'Đồng bộ ngay');
    assert.equal(owner.session.getSnapshot().user.full_name, 'Details owner');
    assert.equal(owner.session.getSnapshot().profile.privacy_level, 'PUBLIC');
    await owner.session.restore({ retry: true });
    assert.deepEqual(owner.session.getSnapshot().profile.interests, ['Đọc sách', 'Cà phê']);
    const current = detailValues(owner.session.getSnapshot().profile);
    await service.save({ ...current, education: '', interests: [] }, current);
    assert.equal((await service.reload()).education, null); assert.deepEqual(owner.session.getSnapshot().profile.interests, []);
    console.log('PASS: frontend service/session confirms details immediately, survives restore, clears fields and reloads without changing user/privacy.');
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
main().catch(error => { console.error('Profile details integration failed:', error.message); process.exitCode = 1; });
