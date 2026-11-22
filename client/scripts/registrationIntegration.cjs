const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const { sequelize, models } = localBackend();
  const express = serverRequire('express');
  const mail = serverRequire('./utils/emailService');
  const originalMail = mail.sendVerificationEmail;
  const delivered = new Map();
  mail.sendVerificationEmail = async (email, token) => { delivered.set(email, token); };
  const app = express();
  app.use(express.json());
  app.use('/api/v1/auth', serverRequire('./modules/account/routes/auth.routes'));
  app.use('/api/v1/account', serverRequire('./modules/account/routes/account.routes'));
  app.use((error, req, res, next) => { void next; res.status(error.statusCode || 500).json({ success: false, message: error.message, errors: error.errors }); });
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const { createApiClient } = await import('../src/services/apiClient.js');
  const { createRegistrationService } = await import('../src/features/auth/registrationService.js');
  const api = createApiClient({ baseUrl: `http://127.0.0.1:${server.address().port}/api` });
  const service = createRegistrationService(api);
  const suffix = randomUUID().replaceAll('-', '');
  const values = { username: `reg_${suffix}`, email: `reg-${suffix}@example.test`, full_name: 'Registration fixture',
    password: 'RegistrationTest123!', confirm_password: 'RegistrationTest123!' };
  const raceValues = { ...values, username: `race_${suffix}`, email: `race-${suffix}@example.test` };
  try {
    assert.deepEqual(await service.register(values), { email: values.email });
    const account = await models.Account.findOne({ where: { email: values.email } });
    assert.equal(account.is_email_verified, false);
    const user = await models.User.findOne({ where: { account_id: account.account_id } });
    assert.equal(user.full_name, values.full_name);
    assert.equal((await models.UserProfile.findOne({ where: { user_id: user.user_id } })).privacy_level, 'PUBLIC');
    await assert.rejects(api.request('/v1/auth/login', { method: 'POST', body: values }), { status: 403 });
    await assert.rejects(service.register({ ...values, email: `other-${suffix}@example.test` }), { status: 409 });
    await assert.rejects(service.register({ ...values, username: `other_${suffix}` }), { status: 409 });
    await api.request('/v1/auth/register', { method: 'POST', body: { ...values, username: 'bad name' } }).then(() => assert.fail('invalid input accepted'), error => assert.equal(error.status, 400));
    const firstToken = delivered.get(values.email);
    await service.resend(values.email);
    const token = delivered.get(values.email);
    assert.ok(token && token !== firstToken);
    await assert.rejects(service.verify(firstToken), { status: 400 });
    await service.verify(token);
    const login = await api.request('/v1/auth/login', { method: 'POST', body: values });
    assert.ok(login.data.access_token);
    const me = await api.request('/v1/account/me', { headers: { Authorization: `Bearer ${login.data.access_token}` } });
    assert.equal(me.data.user.user_id, user.user_id);
    await assert.rejects(service.verify(token), { status: 400 });
    const race = await Promise.allSettled([service.register(raceValues), service.register(raceValues)]);
    assert.equal(race.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(race.find(result => result.status === 'rejected').reason.status, 409);
    assert.equal(await models.Account.count({ where: { email: raceValues.email } }), 1);
    console.log('PASS: real auth routes create account/user/profile, reject duplicates and invalid inputs, resend and verify tokens, permit login after verification and serialize duplicate registrations.');
    console.log('Email delivery was captured in-process. No SMTP message was sent.');
  } finally {
    mail.sendVerificationEmail = originalMail;
    for (const fixture of [values, raceValues]) await models.Account.destroy({ where: { email: fixture.email, username: fixture.username } });
    assert.equal(await models.Account.count({ where: { email: [values.email, raceValues.email] } }), 0);
    await new Promise(resolve => server.close(resolve));
    await sequelize.close();
    console.log('CLEANUP: only this run’s registration fixtures removed.');
  }
}
main().catch(error => { console.error('Registration integration failed:', error.message); process.exitCode = 1; });
