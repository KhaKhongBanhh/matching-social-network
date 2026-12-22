const { test } = require('node:test');
const assert = require('node:assert/strict');
const { generateKeyPairSync } = require('node:crypto');
const { OAuth2Client } = require('google-auth-library');
const jwt = require('jsonwebtoken');

const clientId = '123-test.apps.googleusercontent.com';
const origin = 'https://gan.example.test';
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });

function fixture(t, { configured = true } = {}) {
  const saved = { GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID, CLIENT_URL: process.env.CLIENT_URL };
  if (configured) process.env.GOOGLE_CLIENT_ID = clientId;
  else delete process.env.GOOGLE_CLIENT_ID;
  process.env.CLIENT_URL = origin;

  // Exercise the real Google verifier with a local signing key and no network requests.
  t.mock.method(OAuth2Client.prototype, 'getFederatedSignonCertsAsync', async () => ({
    certs: { fixture: publicKey.export({ type: 'spki', format: 'pem' }) },
    format: 'PEM',
  }));

  const accounts = [], users = [], profiles = [], providers = [];
  const keys = new Map();
  const redisClient = {
    set: async (key, value, mode, seconds) => {
      assert.equal(mode, 'EX');
      assert.equal(seconds, 600);
      keys.set(key, value);
    },
    getdel: async (key) => {
      const value = keys.get(key);
      keys.delete(key);
      return value;
    },
  };
  const modelRegistry = {
    sequelize: {
      transaction: work => work({ LOCK: { UPDATE: 'UPDATE' } }),
      query: async () => {},
    },
    models: {
      Account: {
        findOne: async ({ where }) => accounts.find(account => account.email === where.email),
        findByPk: async id => accounts.find(account => account.account_id === id),
        create: async values => {
          const account = { ...values, account_id: `account-${accounts.length + 1}` };
          accounts.push(account);
          return account;
        },
      },
      User: {
        create: async values => {
          const user = { ...values, user_id: `user-${users.length + 1}` };
          users.push(user);
          return user;
        },
      },
      UserProfile: { create: async values => profiles.push(values) },
      OauthProvider: {
        findOne: async ({ where }) => providers.find(provider =>
          Object.entries(where).every(([key, value]) => provider[key] === value)),
        create: async values => providers.push(values),
      },
    },
  };
  const files = {
    registry: require.resolve('../utils/modelRegistry'),
    redis: require.resolve('../config/redis'),
    service: require.resolve('../modules/account/services/googleAuth.service'),
  };
  const cache = Object.fromEntries(Object.values(files).map(file => [file, require.cache[file]]));
  require.cache[files.registry] = { exports: modelRegistry };
  require.cache[files.redis] = { exports: { redisClient } };
  delete require.cache[files.service];
  const service = require(files.service);
  t.after(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    for (const [file, module] of Object.entries(cache)) {
      if (module === undefined) delete require.cache[file];
      else require.cache[file] = module;
    }
  });

  const config = async () => {
    const cookies = {};
    const data = await service.configure({ get: name => name === 'origin' ? origin : undefined }, {
      cookie: (name, value, options) => {
        assert.equal(options.httpOnly, true);
        assert.equal(options.secure, true);
        assert.equal(options.sameSite, 'strict');
        assert.equal(options.path, '/api/v1/auth/google');
        cookies[name] = value;
      },
    });
    return { data, cookies };
  };
  const idToken = (nonce, claims = {}, options = {}) => jwt.sign({
    email: 'Dev.Test+gan@gmail.com', email_verified: true, name: 'Gần Test', nonce, ...claims,
  }, privateKey, {
    algorithm: 'RS256', keyid: 'fixture', audience: clientId, issuer: 'https://accounts.google.com',
    expiresIn: '5m', subject: 'google-subject-fixture', ...options,
  });
  const signIn = (credential, cookies, requestingOrigin = origin) => service.signIn({
    is: type => type === 'application/json',
    get: name => name === 'origin' ? requestingOrigin : undefined,
    body: { credential },
    cookies,
  });
  return { config, signIn, idToken, accounts, users, profiles, providers };
}

test('disabled Google config does not set a cookie or accept a credential', async t => {
  const { config, signIn } = fixture(t, { configured: false });
  assert.deepEqual(await config(), { data: { client_id: null }, cookies: {} });
  await assert.rejects(signIn('invalid', {}), { statusCode: 403 });
});

test('Google requires the issued browser challenge, a valid audience, and a fresh credential', async t => {
  const { config, signIn, idToken, accounts } = fixture(t);
  const { data, cookies } = await config();
  const other = await config();
  const token = idToken(data.nonce);
  assert.equal(data.client_id, clientId);
  await assert.rejects(signIn(token, cookies, 'https://other.example.test'), { statusCode: 403 });
  await assert.rejects(signIn(token, other.cookies), { statusCode: 401 });
  await assert.rejects(signIn(idToken(data.nonce, {}, { audience: 'wrong' }), cookies), { statusCode: 401 });
  await assert.rejects(signIn(idToken(data.nonce, {}, { expiresIn: '-1s' }), cookies), { statusCode: 401 });
  await assert.rejects(signIn(idToken(data.nonce, {}, { issuer: 'https://other.example.test' }), cookies), { statusCode: 401 });
  assert.equal(accounts.length, 0);

  await signIn(token, cookies);
  await assert.rejects(signIn(token, cookies), { statusCode: 401 });
});

test('new Google accounts keep a private profile and returning users are identified by subject', async t => {
  const { config, signIn, idToken, accounts, users, profiles, providers } = fixture(t);
  const first = await config();
  const account = await signIn(idToken(first.data.nonce), first.cookies);
  assert.equal(account.email, 'devtest@gmail.com');
  assert.equal(account.is_email_verified, true);
  assert.match(account.password_hash, /^\$2/);
  assert.equal(users[0].full_name, 'Gần Test');
  assert.equal(users[0].date_of_birth, undefined);
  assert.equal(profiles[0].privacy_level, 'PRIVATE');
  assert.deepEqual(providers, [{
    account_id: account.account_id, provider: 'GOOGLE', provider_user_id: 'google-subject-fixture',
  }]);

  const returning = await config();
  const sameAccount = await signIn(idToken(returning.data.nonce, { email: 'newaddress@gmail.com' }), returning.cookies);
  assert.equal(sameAccount.account_id, account.account_id);
  assert.equal(sameAccount.email, 'devtest@gmail.com');
  assert.equal(accounts.length, 1);

  account.is_active = false;
  const inactive = await config();
  await assert.rejects(signIn(idToken(inactive.data.nonce), inactive.cookies), { statusCode: 403 });
});

test('a verified Gmail account signs in to the existing Gần account without changing its data', async t => {
  const { config, signIn, idToken, accounts, users, profiles, providers } = fixture(t);
  const existing = {
    account_id: 'original', username: 'existing', email: 'devtest@gmail.com',
    role: 'USER', is_active: true, is_email_verified: true, password_hash: 'existing-hash',
  };
  const user = { user_id: 'given-user', account_id: existing.account_id, full_name: 'Existing Name' };
  const profile = { user_id: user.user_id, privacy_level: 'PUBLIC' };
  accounts.push({ ...existing });
  users.push({ ...user });
  profiles.push({ ...profile });

  const first = await config();
  assert.deepEqual(await signIn(idToken(first.data.nonce), first.cookies), existing);

  const newSubject = await config();
  await assert.rejects(signIn(idToken(newSubject.data.nonce, {}, { subject: 'different-google-subject' }), newSubject.cookies),
    { statusCode: 409 });

  const returning = await config();
  assert.deepEqual(await signIn(idToken(returning.data.nonce), returning.cookies), existing);
  assert.deepEqual(accounts, [existing]);
  assert.deepEqual(users, [user]);
  assert.deepEqual(profiles, [profile]);
  assert.deepEqual(providers, [{
    account_id: existing.account_id, provider: 'GOOGLE', provider_user_id: 'google-subject-fixture',
  }]);
});

test('unverified Gần accounts and untrusted Google emails cannot be linked', async t => {
  const { config, signIn, idToken, accounts, providers } = fixture(t);
  accounts.push({
    account_id: 'original', email: 'devtest@gmail.com',
    role: 'USER', is_active: true, is_email_verified: false,
  });
  const collision = await config();
  await assert.rejects(signIn(idToken(collision.data.nonce), collision.cookies),
    { statusCode: 409, message: /chưa xác thực/ });
  const unverified = await config();
  await assert.rejects(signIn(idToken(unverified.data.nonce, { email_verified: false }), unverified.cookies), { statusCode: 403 });
  const thirdParty = await config();
  await assert.rejects(signIn(idToken(thirdParty.data.nonce, { email: 'user@example.test' }), thirdParty.cookies), { statusCode: 403 });
  assert.equal(accounts.length, 1);
  assert.equal(accounts[0].is_email_verified, false);
  assert.equal(providers.length, 0);
});

test('Workspace, admins, inactive accounts and accounts with another provider are not linked', async t => {
  const { config, signIn, idToken, accounts, providers } = fixture(t);
  const valid = { is_active: true, is_email_verified: true, role: 'USER' };
  accounts.push(
    { ...valid, account_id: 'workspace', email: 'person@example.com' },
    { ...valid, account_id: 'admin', email: 'admin@gmail.com', role: 'ADMIN' },
    { ...valid, account_id: 'inactive', email: 'inactive@gmail.com', is_active: false },
    { ...valid, account_id: 'github', email: 'github@gmail.com' },
  );
  const linkedIdentity = { account_id: 'github', provider: 'GITHUB', provider_user_id: 'github-subject' };
  providers.push(linkedIdentity);

  for (const [claims, statusCode] of [
    [{ email: 'person@example.com', hd: 'example.com' }, 409],
    [{ email: 'admin@gmail.com' }, 409],
    [{ email: 'inactive@gmail.com' }, 403],
    [{ email: 'github@gmail.com' }, 409],
  ]) {
    const { data, cookies } = await config();
    await assert.rejects(signIn(idToken(data.nonce, claims), cookies), { statusCode });
  }
  assert.deepEqual(providers, [linkedIdentity]);
});
