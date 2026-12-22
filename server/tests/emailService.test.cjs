const { test } = require('node:test');
const assert = require('node:assert/strict');
const nodemailer = require('nodemailer');

function fixture(t, overrides = {}, result = { accepted: ['receiver@example.test'], rejected: [] }) {
  const original = { ...process.env };
  Object.assign(process.env, {
    MAIL_HOST: 'smtp-relay.brevo.com', MAIL_PORT: '587', MAIL_SECURE: 'false',
    MAIL_USER: 'smtp-login@example.test', MAIL_PASS: 'fixture-smtp-key',
    MAIL_FROM: 'Gần <sender@example.test>', CLIENT_URL: 'https://gan.example.test',
  }, overrides);
  let config;
  const sent = [];
  const verify = t.mock.fn(async () => true);
  t.mock.method(nodemailer, 'createTransport', options => {
    config = options;
    return { verify, sendMail: async mail => { sent.push(mail); return result; } };
  });
  const file = require.resolve('../utils/emailService');
  delete require.cache[file];
  const mail = require(file);
  t.after(() => {
    delete require.cache[file];
    for (const key of Object.keys(process.env)) if (!(key in original)) delete process.env[key];
    Object.assign(process.env, original);
  });
  return { mail, sent, verify, config: () => config };
}

test('Brevo sends a verification link on the configured origin over required STARTTLS', async t => {
  const { mail, sent, config } = fixture(t);
  const token = 'token<&"test';
  await mail.sendVerificationEmail('receiver@example.test', token);
  assert.equal(config().host, 'smtp-relay.brevo.com');
  assert.equal(config().port, 587);
  assert.equal(config().secure, false);
  assert.equal(config().requireTLS, true);
  assert.equal(config().auth.pass, 'fixture-smtp-key');
  assert.equal(sent[0].from, 'Gần <sender@example.test>');
  assert.equal(sent[0].to, 'receiver@example.test');
  const link = sent[0].text.match(/https:\/\/\S+/)[0];
  assert.equal(new URL(link).origin, 'https://gan.example.test');
  assert.equal(new URL(link).pathname, '/verify-email');
  assert.equal(new URL(link).searchParams.get('token'), token);
  assert.ok(!sent[0].html.includes(token));
  assert.match(sent[0].html, /24 giờ/);
});

test('SMTP connection check authenticates without sending a message', async t => {
  const { mail, sent, verify } = fixture(t);
  await mail.verifyMailConnection();
  assert.equal(verify.mock.callCount(), 1);
  assert.equal(sent.length, 0);
});

test('port 465 uses implicit TLS when MAIL_SECURE is omitted', async t => {
  const { mail, config } = fixture(t, { MAIL_PORT: '465', MAIL_SECURE: '' });
  await mail.verifyMailConnection();
  assert.equal(config().secure, true);
  assert.equal(config().requireTLS, false);
});

test('missing credentials and incompatible TLS settings fail before transport creation', async t => {
  for (const overrides of [
    { MAIL_PASS: '' }, { MAIL_PORT: 'abc' }, { MAIL_PORT: '70000' },
    { MAIL_SECURE: 'anything' }, { MAIL_PORT: '465', MAIL_SECURE: 'false' },
  ]) {
    await t.test(JSON.stringify(overrides), async child => {
      const { mail, config } = fixture(child, overrides);
      await assert.rejects(mail.verifyMailConnection());
      assert.equal(config(), undefined);
    });
  }
});

test('invalid client origins fail before sending a verification email', async t => {
  const { mail, sent } = fixture(t, { CLIENT_URL: 'javascript:alert(1)' });
  await assert.rejects(mail.sendVerificationEmail('receiver@example.test', 'token'));
  assert.equal(sent.length, 0);
});

test('SMTP refusal is reported and password reset keeps its plain text content', async t => {
  const { mail, sent } = fixture(t, {}, { accepted: [], rejected: ['receiver@example.test'] });
  await assert.rejects(mail.sendPasswordResetEmail('receiver@example.test', '123456'),
    /chưa chấp nhận/);
  assert.match(sent[0].text, /123456/);
  assert.match(sent[0].html, /15 phút/);
});
