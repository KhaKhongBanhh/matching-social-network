const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const { sequelize, models } = localBackend();
  const { Op } = serverRequire('sequelize'), bcrypt = serverRequire('bcryptjs');
  const mail = serverRequire('./utils/emailService'), savedMail = mail.sendPasswordResetEmail;
  const codes = new Map();
  mail.sendPasswordResetEmail = async (email, otp) => { codes.set(email, otp); };
  const express = serverRequire('express'), app = express();
  app.use(express.json());
  app.use('/api/v1/auth', serverRequire('./modules/account/routes/auth.routes'));
  app.use((error, req, res, next) => { void next; res.status(error.statusCode || 500).json({ success: false, message: error.message }); });
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const Recovery = serverRequire('./modules/account/services/passwordRecovery.service');
  const { createApiClient } = await import('../src/services/apiClient.js');
  const { createRecoveryService } = await import('../src/features/auth/recoveryService.js');
  const api = createApiClient({ baseUrl: `http://127.0.0.1:${server.address().port}/api` }), client = createRecoveryService(api);
  const id = randomUUID(), email = `recovery-${id}@example.test`, password = 'RecoveryOld123!', newPassword = 'RecoveryNew123!';
  const where = { account_id: id, type: 'PASSWORD_RESET' };
  async function nextCode() {
    // Test-only time travel keeps rate windows deterministic without waiting.
    await models.UserVerification.update({ createdAt: new Date(Date.now() - 3601000) }, { where, silent: true });
    await Recovery.send(email);
    return codes.get(email);
  }
  try {
    await models.Account.create({ account_id: id, username: `recovery_${id}`, email, password_hash: await bcrypt.hash(password, 4), is_active: true, is_email_verified: true });
    const login = await api.request('/v1/auth/login', { method: 'POST', body: { email, password } });
    assert.ok(login.data.access_token);
    const absent = await client.send(`absent-${id}@example.test`);
    const sent = await client.send(email);
    assert.equal(sent.message, absent.message);
    const code = codes.get(email);
    await client.send(email);
    assert.equal(codes.get(email), code);
    assert.equal(await models.UserVerification.count({ where }), 1);
    await assert.rejects(Recovery.reset({ reset_token: code, new_password: newPassword }), { statusCode: 400 });
    const wrong = code === '000000' ? '999999' : '000000';
    for (let index = 0; index < 5; index++) await assert.rejects(Recovery.verify({ email, otp: wrong }), { statusCode: 400 });
    assert.equal((await models.UserVerification.findOne({ where })).attempts, 5);
    await assert.rejects(Recovery.verify({ email, otp: code }), { statusCode: 400 });
    let current = await nextCode();
    const verified = await Promise.allSettled([Recovery.verify({ email, otp: current }), Recovery.verify({ email, otp: current })]);
    assert.equal(verified.filter(result => result.status === 'fulfilled').length, 1);
    const staleToken = verified.find(result => result.status === 'fulfilled').value.reset_token;
    current = await nextCode();
    await assert.rejects(Recovery.reset({ reset_token: staleToken, new_password: newPassword }), { statusCode: 400 });
    await models.UserVerification.update({ expires_at: new Date(Date.now() - 1) }, { where: { ...where, is_used: false } });
    await assert.rejects(Recovery.verify({ email, otp: current }), { statusCode: 400 });
    current = await nextCode();
    const token = await client.verify(email, current);
    const fail = () => { throw new Error('forced recovery rollback'); };
    models.Account.addHook('afterUpdate', 'recovery-rollback', fail);
    try { await assert.rejects(Recovery.reset({ reset_token: token, new_password: newPassword }), /forced recovery rollback/); }
    finally { models.Account.removeHook('afterUpdate', 'recovery-rollback'); }
    assert.ok(await bcrypt.compare(password, (await models.Account.findByPk(id)).password_hash));
    assert.ok(await models.RefreshToken.count({ where: { account_id: id, is_revoked: false } }));
    const race = await Promise.allSettled([client.reset(token, { new_password: newPassword, confirm_password: newPassword }), client.reset(token, { new_password: newPassword, confirm_password: newPassword })]);
    assert.equal(race.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(await models.RefreshToken.count({ where: { account_id: id, is_revoked: false } }), 0);
    await assert.rejects(api.request('/v1/auth/login', { method: 'POST', body: { email, password } }), { status: 401 });
    assert.ok((await api.request('/v1/auth/login', { method: 'POST', body: { email, password: newPassword } })).data.access_token);
    await models.UserVerification.destroy({ where });
    for (let index = 0; index < 5; index++) {
      await Recovery.send(email);
      await models.UserVerification.update({ createdAt: new Date(Date.now() - (index + 1) * 61000) }, { where, silent: true });
    }
    await Recovery.send(email);
    assert.equal(await models.UserVerification.count({ where: { ...where, token: { [Op.like]: 'otp1:%' } } }), 5);
    console.log('PASS: send cooldown/hourly cap, five failed attempts, expiry/resend invalidation, purpose-separated tokens, OTP/reset races, transactional rollback, session revocation and login with new password.');
  } finally {
    mail.sendPasswordResetEmail = savedMail;
    await models.Account.destroy({ where: { account_id: id, email } });
    assert.equal(await models.Account.count({ where: { account_id: id } }), 0);
    await new Promise(resolve => server.close(resolve));
    await sequelize.close();
    console.log('CLEANUP: only recovery fixture removed. SMTP captured in-process.');
  }
}
main().catch(error => { console.error('Recovery integration failed:', error.message); process.exitCode = 1; });
