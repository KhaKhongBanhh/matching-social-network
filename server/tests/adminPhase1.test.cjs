const test = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const bcrypt = require('bcryptjs');

test('Admin without social profile can login and rotate, inactive account cannot renew', async () => {
  const password = randomUUID();
  const account = { account_id: randomUUID(), email: 'admin@example.invalid', username: 'local-admin',
    role: 'ADMIN', is_active: true, is_email_verified: true, password_hash: await bcrypt.hash(password, 4) };
  let session;
  account.auth_version = 0;
  const models = {
    AdminProfile: { findOne: async () => ({admin_id:'test'}) },
    ModerationAction: { findOne: async () => null },
    Account: { findOne: async ({ where }) => where.is_active && !account.is_active ? null : account, findByPk: async () => account },
    User: { findOne: async () => null },
    RefreshToken: {
      create: async row => { session = { ...row, update: async patch => Object.assign(session, patch) }; },
      findOne: async () => session,
    },
  };
  // Isolated node:test process. Never load database or email configuration.
  const stub = (path, exports) => {
    const id = require.resolve(path);
    require.cache[id] = { id, filename: id, loaded: true, exports };
  };
  stub('../utils/modelRegistry', { models, sequelize: { transaction: work => work({ LOCK: { UPDATE: true } }) } });
  stub('../utils/emailService', {});
  stub('../modules/account/services/passwordRecovery.service', {});
  Object.assign(process.env, { JWT_ACCESS_SECRET: randomUUID(), JWT_REFRESH_SECRET: randomUUID(),
    JWT_ACCESS_EXPIRES_IN: '5m', JWT_REFRESH_EXPIRES_IN: '1h' });
  const auth = require('../modules/account/services/auth.service');
  const { authenticateSession: authenticate, authorize } = require('../middlewares/auth.middleware');
  const { verifySocketToken } = require('../sockets/socketAuth');
  let cookie;
  const res = { cookie: (_, value) => { cookie = value; } };
  const login = () => auth.login({ email: account.email, password }, { headers: {} }, res, 'ADMIN');
  const check = async token => {
    const req = { headers: { authorization: 'Bearer ' + token } };
    await new Promise((resolve, reject) => authenticate(req, res, err => err ? reject(err) : resolve()));
    authorize('ADMIN')(req, res, () => {});
    return req.user;
  };
  const result = await login();
  assert.equal(result.user, null);
  assert.equal((await check(result.access_token)).role, 'ADMIN');
  assert.throws(() => verifySocketToken(result.access_token));
  const initial = cookie;
  const renewed = await auth.refreshToken(cookie, res);
  assert.notEqual(cookie, initial);
  assert.equal((await check(renewed.access_token)).role, 'ADMIN');
  account.role = 'USER';
  await assert.rejects(check(renewed.access_token), { statusCode: 401 });
  const ordinary = await auth.refreshToken(cookie, res);
  await assert.rejects(check(ordinary.access_token), { statusCode: 403 });
  account.is_active = false;
  await assert.rejects(login(), { statusCode: 403 });
  await assert.rejects(auth.refreshToken(cookie, res), { statusCode: 401 });
  await assert.rejects(check(ordinary.access_token), { statusCode: 401 });
});
