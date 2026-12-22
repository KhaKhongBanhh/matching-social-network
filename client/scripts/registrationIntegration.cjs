const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { serverRequire } = require('./authDemo.cjs');

async function main() {
  if (process.env.DB_HOST !== '127.0.0.1'
    || process.env.DB_PORT !== '55439'
    || process.env.DB_NAME !== 'matching_social_network_registration_qa'
    || !process.env.ACCOUNT_DB_PASS
    || process.env.NODE_ENV !== 'test') {
    throw new Error('Use the isolated registration QA PostgreSQL database on 127.0.0.1:55439.');
  }
  const { sequelize, models } = serverRequire('./utils/modelRegistry');
  const { redisClient } = serverRequire('./config/redis');
  redisClient?.disconnect(); // Google auth loads Redis. Email-registration QA does not use it.
  const express = serverRequire('express');
  const mail = serverRequire('./utils/emailService');
  const originalMail = mail.sendRegistrationCode;
  const delivered = new Map();
  mail.sendRegistrationCode = async (email, code) => { delivered.set(email, code); };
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
  const peer = { ...values, email: `peer-${suffix}@example.test` };
  const expired = { ...values, email: `expired-${suffix}@example.test` };
  const limited = { ...values, email: `limited-${suffix}@example.test` };
  const legacy = { ...values, email: `legacy-${suffix}@example.test`, username: `old_${suffix}` };
  const emails = [values, peer, expired, limited, legacy].map(fixture => fixture.email);
  const codeFor = email => delivered.get(email);
  const wrongCode = email => codeFor(email) === '123456' ? '654321' : '123456';
  try {
    await assert.rejects(api.request('/v1/auth/register', { method: 'POST', body: values }), { status: 400 });
    const started = Date.now();
    const expiresIn = await service.requestCode(values.email);
    const received = Date.now();
    assert.ok(expiresIn > 0 && expiresIn <= 90);
    const pending = await models.PendingRegistration.findByPk(values.email);
    const issuedAt = pending.expires_at.getTime() - 90000;
    assert.ok(issuedAt >= started && issuedAt <= received);
    assert.notEqual(pending.code_hash, codeFor(values.email));
    assert.equal(await models.Account.count({ where: { email: values.email } }), 0);
    assert.equal(await models.Account.count({ where: { username: values.username } }), 0);
    const first = codeFor(values.email);
    await service.requestCode(values.email);
    assert.equal(codeFor(values.email), first);
    await assert.rejects(service.verifyCode(values.email, wrongCode(values.email)), { status: 400 });
    const ticket = await service.verifyCode(values.email, first);
    await assert.rejects(service.verifyCode(values.email, first), { status: 400 });
    await service.requestCode(peer.email);
    const peerTicket = await service.verifyCode(peer.email, codeFor(peer.email));
    const race = await Promise.allSettled([service.register(values, ticket), service.register(peer, peerTicket)]);
    assert.equal(race.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(race.find(result => result.status === 'rejected').reason.status, 409);
    const winner = race[0].status === 'fulfilled' ? values : peer;
    const losingTicket = winner === values ? peerTicket : ticket;
    const winningTicket = winner === values ? ticket : peerTicket;
    const loser = winner === values ? peer : values;
    await assert.rejects(service.register(winner, winningTicket), { status: 410 });
    await service.register({ ...loser, username: `retry_${suffix}` }, losingTicket);
    const account = await models.Account.findOne({ where: { email: winner.email } });
    assert.equal(account.is_email_verified, true);
    const user = await models.User.findOne({ where: { account_id: account.account_id } });
    assert.equal(user.full_name, values.full_name);
    assert.equal((await models.UserProfile.findOne({ where: { user_id: user.user_id } })).privacy_level, 'PUBLIC');
    const login = await api.request('/v1/auth/login', { method: 'POST', body: winner });
    assert.ok(login.data.access_token);
    await assert.rejects(service.requestCode(winner.email), { status: 409 });

    await service.requestCode(expired.email);
    await models.PendingRegistration.update({ expires_at: new Date(0) }, { where: { email: expired.email } });
    await assert.rejects(service.verifyCode(expired.email, codeFor(expired.email)), { status: 400 });
    await service.requestCode(expired.email);
    const newTicket = await service.verifyCode(expired.email, codeFor(expired.email));
    await models.PendingRegistration.update({ expires_at: new Date(0) }, { where: { email: expired.email } });
    await assert.rejects(service.register(expired, newTicket), { status: 410 });
    assert.equal(await models.Account.count({ where: { email: expired.email } }), 0);

    await service.requestCode(limited.email);
    for (let i = 0; i < 5; i++) {
      await assert.rejects(service.verifyCode(limited.email, wrongCode(limited.email)), { status: 400 });
    }
    await assert.rejects(service.verifyCode(limited.email, codeFor(limited.email)), { status: 400 });

    const saved = await models.Account.create({ email: legacy.email, username: legacy.username, password_hash: 'unused' });
    const { generateRandomToken, hashToken } = serverRequire('./modules/account/helpers/token.helper');
    const legacyToken = generateRandomToken();
    await models.UserVerification.create({ account_id: saved.account_id, type: 'EMAIL', token: hashToken(legacyToken), expires_at: new Date(Date.now() + 60000) });
    await service.verify(legacyToken);
    await saved.reload();
    assert.equal(saved.is_email_verified, true);
    console.log('PASS: 90-second registration code, no early username reservation, OTP limits and expiry, one-time ticket, username race, retry after conflict, login, and legacy link.');
  } finally {
    mail.sendRegistrationCode = originalMail;
    await models.PendingRegistration.destroy({ where: { email: emails } });
    await models.Account.destroy({ where: { email: emails } });
    await new Promise(resolve => server.close(resolve));
    await sequelize.close();
    console.log('CLEANUP: only this run’s registration fixtures removed.');
  }
}
main().catch(error => { console.error('Registration integration failed:', error.message); process.exitCode = 1; });
