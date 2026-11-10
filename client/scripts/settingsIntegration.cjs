const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const { sequelize, models } = localBackend();
  const bcrypt = serverRequire('bcryptjs'), express = serverRequire('express');
  const app = express();
  app.use(express.json()); app.use(serverRequire('cookie-parser')());
  app.use('/api/v1/auth', serverRequire('./modules/account/routes/auth.routes'));
  app.use('/api/v1/settings', serverRequire('./modules/account/routes/settings.routes'));
  app.use((error, req, res, next) => { void next; res.status(error.statusCode || 500).json({ success: false, message: error.message }); });
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  const { createApiClient } = await import('../src/services/apiClient.js');
  const { createSettingsService } = await import('../src/features/settings/settingsService.js');
  const ids = [randomUUID(), randomUUID()], password = 'SettingsOld123!', newPassword = 'SettingsNew123!';
  const email = id => `settings-${id}@example.test`;
  const api = createApiClient({ baseUrl: `http://127.0.0.1:${server.address().port}/api` });
  async function login(id) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 Windows Chrome/131.0' },
      body: JSON.stringify({ email: email(id), password }),
    });
    assert.equal(response.status, 200);
    const token = (await response.json()).data.access_token;
    const cookie = response.headers.getSetCookie().find(value => value.startsWith('refreshToken=')).split(';')[0];
    const request = (path, options = {}) => api.request(path, { ...options, auth: false, headers: { Authorization: `Bearer ${token}`, Cookie: cookie, ...options.headers } });
    return { request, cookie, service: createSettingsService({ request }) };
  }
  async function noRefresh(client) {
    await assert.rejects(api.request('/v1/auth/refresh-token', { method: 'POST', headers: { Cookie: client.cookie } }), { status: 401 });
  }
  try {
    for (const id of ids) {
      await models.Account.create({ account_id: id, username: `set_${id}`, email: email(id), password_hash: await bcrypt.hash(password, 4), is_active: true, is_email_verified: true });
      await models.User.create({ user_id: id, account_id: id, full_name: 'Settings fixture' });
    }
    const first = await login(ids[0]), second = await login(ids[0]), third = await login(ids[0]), outsider = await login(ids[1]);
    let rows = await first.service.sessions();
    assert.equal(rows.length, 3); assert.equal(rows.filter(row => row.is_current).length, 1);
    assert.ok(!JSON.stringify(rows).includes('token_hash'));
    const current = rows.find(row => row.is_current), other = rows.find(row => !row.is_current);
    await assert.rejects(first.request('/v1/settings/sessions/' + current.token_id, { method: 'DELETE' }), { status: 400 });
    await assert.rejects(outsider.request('/v1/settings/sessions/' + other.token_id, { method: 'DELETE' }), { status: 404 });
    await assert.rejects(first.request('/v1/settings/sessions/' + other.token_id, { method: 'DELETE', headers: { Cookie: '' } }), { status: 400 });
    await first.service.revoke(other);
    rows = await first.service.sessions(); assert.equal(rows.length, 2);
    await first.service.revoke('others');
    rows = await first.service.sessions(); assert.equal(rows.length, 1); assert.ok(rows[0].is_current);
    await noRefresh(second); await noRefresh(third);
    const freshOther = await login(ids[0]);
    const values = { current_password: password, new_password: newPassword, confirm_password: newPassword };
    await assert.rejects(first.service.changePassword({ ...values, current_password: 'WrongPassword123!' }), { status: 400 });
    await assert.rejects(first.request('/v1/auth/change-password', { method: 'PUT', body: { ...values, new_password: password, confirm_password: password } }), { status: 400 });
    const AuthService = serverRequire('./modules/account/services/auth.service');
    const failure = () => { throw new Error('forced settings rollback'); };
    models.RefreshToken.addHook('beforeBulkUpdate', 'settings-rollback', failure);
    try { await assert.rejects(AuthService.changePassword(values, ids[0]), /forced settings rollback/); }
    finally { models.RefreshToken.removeHook('beforeBulkUpdate', 'settings-rollback'); }
    assert.ok(await bcrypt.compare(password, (await models.Account.findByPk(ids[0])).password_hash));
    assert.equal(await models.RefreshToken.count({ where: { account_id: ids[0], is_revoked: false } }), 2);
    const outcomes = await Promise.allSettled([first.service.changePassword(values), freshOther.service.changePassword(values)]);
    assert.equal(outcomes.filter(item => item.status === 'fulfilled').length, 1);
    assert.equal(await models.RefreshToken.count({ where: { account_id: ids[0], is_revoked: false } }), 0);
    await noRefresh(first); await noRefresh(freshOther);
    await assert.rejects(api.request('/v1/auth/login', { method: 'POST', body: { email: email(ids[0]), password } }), { status: 401 });
    assert.ok((await api.request('/v1/auth/login', { method: 'POST', body: { email: email(ids[0]), password: newPassword } })).data.access_token);
    console.log('PASS: multiple sessions/current marker, revoke-one/all-others, ownership/current-cookie checks, wrong/same password, rollback and concurrent password changes, revocation and new login.');
  } finally {
    for (const id of ids) {
      await models.RefreshToken.destroy({ where: { account_id: id } });
      await models.Account.destroy({ where: { account_id: id, email: email(id) } });
      assert.equal(await models.RefreshToken.count({ where: { account_id: id } }), 0);
    }
    assert.equal(await models.Account.count({ where: { account_id: ids } }), 0);
    await new Promise(resolve => server.close(resolve)); await sequelize.close();
    console.log('CLEANUP: only two settings fixtures removed.');
  }
}
main().catch(error => { console.error('Settings integration failed:', error.message); process.exitCode = 1; });
