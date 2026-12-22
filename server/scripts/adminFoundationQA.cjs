// Run only against a disposable localhost PostgreSQL cluster. Creates a unique database.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { Client } = require('pg');
const { Sequelize } = require('sequelize');
const http = require('node:http');
const { io: connect } = require('node:module').createRequire(require.resolve('../../../../client/package.json'))('socket.io-client');
const port = Number(process.argv[2]);
assert(Number.isInteger(port) && port > 1024);
const db = 'admin_qa_' + randomUUID().replaceAll('-', '');
Object.assign(process.env, { DB_HOST: '127.0.0.1', DB_PORT: String(port), DB_NAME: db,
  ACCOUNT_DB_USER: 'admin_test', ACCOUNT_DB_PASS: '', NODE_ENV: 'test',
  JWT_ACCESS_SECRET: randomUUID(), JWT_REFRESH_SECRET: randomUUID(),
  JWT_ACCESS_EXPIRES_IN: '5m', JWT_REFRESH_EXPIRES_IN: '1h' });

async function run() {
  const pg = new Client({ host: '127.0.0.1', port, user: 'admin_test', database: 'postgres' });
  await pg.connect();
  try { await pg.query('CREATE DATABASE ' + db); } finally { await pg.end(); }
  const { sequelize, models: m } = require('../utils/modelRegistry');
  const qi = sequelize.getQueryInterface();
  const server = http.createServer();
  let io, client;
  try {
    const dir = '../database/migrations/';
    const migration = require(dir + '20260033_admin_foundation');
    const files = require('node:fs').readdirSync(require('node:path').join(__dirname, dir)).sort();
    for (const file of files.filter(f => f.endsWith('.js') && f < '20260033')) {
      await require(dir + file).up(qi, Sequelize);
    }
    await migration.up(qi);
    await migration.down(qi);
    await sequelize.query("INSERT INTO account.accounts(account_id,username,email,password_hash) VALUES ('old','old','old@example.invalid','unused')");
    await sequelize.query("INSERT INTO ai_data.appeal_requests(user_id,reason,reviewed_by) VALUES ('old','legacy','legacy-reviewer')");
    await migration.up(qi);
    assert.equal((await m.Account.findByPk('old')).auth_version, 0);
    assert.equal((await m.AppealRequest.findOne()).reviewed_by, 'legacy-reviewer');
    const workflow = require(dir + '20260034_report_workflow');
    const existing = await m.ReportCategory.create({ name: 'Existing category' });
    await workflow.up(qi);
    assert.equal(await m.ReportCategory.count(), 1);
    await workflow.down(qi);
    await workflow.up(qi);
    assert.equal((await m.ReportCategory.findByPk(existing.category_id)).name, 'Existing category');
    assert.equal((await m.AppealRequest.findOne()).reviewed_by, 'legacy-reviewer');
    await workflow.down(qi);
    console.log('Workflow migration preserves existing catalog and legacy appeals OK');
    console.log('Migration fresh, rollback and existing data OK');
    const password = randomUUID();
    const password_hash = await require('bcryptjs').hash(password, 4);
    const create = (username, role) => m.Account.create({ username, email: username + '@example.invalid',
      password_hash, role, is_email_verified: true });
    const admin = await create('adminqa', 'ADMIN');
    const user = await create('userqa', 'USER');
    const id = user.account_id;
    await m.User.create({ account_id: id, full_name: 'QA' });
    const { authenticateSession, authenticate, requireAdmin } = require('../middlewares/auth.middleware');
    const { changeLock } = require('../modules/admin/services/moderation.service');
    const { moderate } = require('../modules/admin/services/contentReview.service');
    const auth = require('../modules/account/services/auth.service');
    const { RefreshSessionService: sessions } = require('../modules/account/services/refreshSession.service');
    const login = async account => {
      let cookie;
      const result = await auth.login({ email: account.email, password }, { headers: {} },
        { cookie: (_, value) => { cookie = value; } }, account.role);
      return { token: result.access_token, cookie };
    };
    const check = async (token, permission) => {
      const req = { headers: { authorization: 'Bearer ' + token } };
      for (const fn of permission ? [authenticateSession, requireAdmin(permission)] : [authenticate]) {
        await new Promise((resolve, reject) => fn(req, {}, err => err ? reject(err) : resolve()));
      }
      return req.user;
    };
    await assert.rejects(login(admin), { statusCode: 401 });
    const profile = await m.AdminProfile.create({ account_id: admin.account_id, permissions: [] });
    const a = await login(admin);
    const u = await login(user);
    const denied = { statusCode: 403 };
    const invalid = { statusCode: 401 };
    await assert.rejects(check(a.token), denied);
    await assert.rejects(check(a.token, 'USER_MANAGE'), denied);
    await assert.rejects(check(u.token, 'USER_MANAGE'), denied);
    await profile.update({ permissions: ['USER_MANAGE'] });
    const actor = await check(a.token, 'USER_MANAGE');
    await assert.rejects(changeLock(actor, actor.accountId, { reason: 'test' }), denied);
    await assert.rejects(moderate(actor, 'POST', 'p', { reason: 'test' }), denied);
    console.log('Admin login and permission checks OK');
    await require('./conversationQA.cjs')(m, id, create);
    io = require('../sockets').initSocket(server);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    client = connect('http://127.0.0.1:' + server.address().port, {
      auth: { token: u.token }, transports: ['websocket'], reconnection: false });
    const wait = event => once(client, event, { signal: AbortSignal.timeout(5000) });
    await wait('connect');
    const lock = () => changeLock(actor, id, { reason: 'QA' });
    m.AdminAuditLog.addHook('beforeCreate', 'fail', () => { throw Error('audit failed'); });
    await assert.rejects(lock(), /audit failed/);
    m.AdminAuditLog.removeHook('beforeCreate', 'fail');
    assert.equal(await m.ModerationAction.count(), 0);
    assert.equal(client.connected, true);
    await check(u.token);
    const rotated = await sessions.rotate(u.cookie);
    const disconnected = wait('disconnect');
    const [decision, concurrent] = await Promise.all([lock(), sessions.rotate(rotated.refresh.value)
      .catch(error => { assert.equal(error.statusCode, 401); return null; })]);
    await disconnected;
    if (concurrent) await assert.rejects(check(concurrent.accessToken), invalid);
    await assert.rejects(lock(), { statusCode: 409 });
    await assert.rejects(login(user), denied);
    await assert.rejects(check(u.token), invalid);
    assert.equal(await m.RefreshToken.count({ where: { account_id: id, is_revoked: false } }), 0);
    await changeLock(actor, id, { reason: 'QA', reverseId: decision.action_id });
    await assert.rejects(check(u.token), invalid);
    await assert.rejects(sessions.rotate(rotated.refresh.value), invalid);
    await check((await login(user)).token);
    assert.equal(await m.AdminAuditLog.count(), 2);
    const fresh = await login(user);
    await sessions.revokeAll(id);
    await assert.rejects(check(fresh.token), invalid);
    await assert.rejects(sessions.rotate(fresh.cookie), invalid);
    await admin.update({ role: 'USER' });
    await admin.update({ role: 'ADMIN' });
    await assert.rejects(check(a.token), invalid);
    await assert.rejects(sessions.rotate(a.cookie), invalid);
    await assert.rejects(m.AdminAuditLog.destroy({ where: {} }), /append-only/);
    await assert.rejects(migration.down(qi), /refusing destructive rollback/);
    console.log('Audit rollback, concurrent refresh, socket disconnect, unlock and rollback guard OK');
  } finally {
    client?.close();
    if (io) await new Promise(resolve => io.close(resolve));
    await sequelize.close();
  }
}
run().catch(error => { console.error(error.message, error.stack?.split('\n').slice(1, 6)); process.exitCode = 1; });
