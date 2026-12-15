// Dedicated disposable PostgreSQL cluster only. No external services or real accounts.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { Client } = require('pg');
const { Sequelize } = require('sequelize');
const port = Number(process.argv[2]);
assert(Number.isInteger(port) && port > 1024 && port < 65536);
const db = 'dashboard_qa_' + randomUUID().replaceAll('-', '');
Object.assign(process.env, {
  DB_HOST: '127.0.0.1', DB_PORT: String(port), DB_NAME: db, ACCOUNT_DB_USER: 'admin_test',
  UPLOAD_ROOT: require('node:path').join(require('node:os').tmpdir(), db),
  ACCOUNT_DB_PASS: '', SERVER_HOST: '127.0.0.1', PORT: '0', NODE_ENV: 'test',
  JWT_ACCESS_SECRET: randomUUID(), JWT_REFRESH_SECRET: randomUUID(),
  JWT_ACCESS_EXPIRES_IN: '5m', JWT_REFRESH_EXPIRES_IN: '1h',
});
const sections = ['users', 'content', 'dating', 'messages', 'reports', 'ai'];
const paths = ['/me', '/dashboard', ...sections.map(s => '/dashboard/' + s)];
const range = '?from=2024-02-28&to=2024-03-01';

async function run() {
  const pg = new Client({ host: '127.0.0.1', port, user: 'admin_test', database: 'postgres' });
  await pg.connect();
  try { await pg.query('CREATE DATABASE ' + db); } finally { await pg.end(); }
  const { sequelize, models: m } = require('../utils/modelRegistry');
  require.cache[require.resolve('../config/redis')] = { exports: { cache: { del: async () => {} }, redisClient: {} } };
  let server;
  try {
    for (const file of require('node:fs').readdirSync('database/migrations').filter(f => f.endsWith('.js')).sort()) {
      await require('../database/migrations/' + file).up(sequelize.getQueryInterface(), Sequelize);
    }
    const password = randomUUID();
    const password_hash = await require('bcryptjs').hash(password, 4);
    const account = (username, role, createdAt) => m.Account.create({ username, email: username + '@example.invalid',
      password_hash, role, is_email_verified: true, createdAt });
    const admin = await account('adminqa', 'ADMIN');
    const login = async acc => {
      const auth = require('../modules/account/services/auth.service');
      const result = await auth.login({ email: acc.email, password }, { headers: {} }, { cookie() {} }, acc.role);
      return result.access_token;
    };
    await assert.rejects(login(admin), { statusCode: 401 });
    const profile = await m.AdminProfile.create({ account_id: admin.account_id, permissions: ['USER_MANAGE'] });
    const token = await login(admin);
    server = require('../index').server;
    await once(server, 'listening');
    const base = 'http://127.0.0.1:' + server.address().port + '/api/v1/admin';
    const get = async (path, code = 200, bearer = token) => {
      const response = await fetch(base + path, { headers: bearer ? { authorization: 'Bearer ' + bearer } : {} });
      const raw = await response.text();
      assert.equal(response.status, code, path + ' ' + response.status + ' ' + raw.slice(0, 220));
      assert.match(response.headers.get('cache-control'), /private, no-store/);
      assert.doesNotMatch(raw, /password_hash|@example.invalid|PRIVATE_FIXTURE|access_token|refreshToken/);
      return JSON.parse(raw).data;
    };
    assert.deepEqual((await get('/me')).permissions, ['USER_MANAGE']);
    for (const path of paths.slice(1)) await get(path, 403);
    await profile.update({ permissions: ['DASHBOARD_VIEW'] });
    assert.deepEqual((await get('/me')).permissions, ['DASHBOARD_VIEW']);
    const blank = await get('/dashboard?days=7');
    assert.deepEqual(Object.keys(blank.groups), sections);
    for (const group of Object.values(blank.groups)) {
      assert.equal(group.daily.length, 7);
      assert.ok(Object.values(group.totals).every(x => x === 0));
    }
    const start = new Date('2024-02-27T17:00:00Z');
    const prior = new Date(start - 1);
    const last = new Date('2024-03-01T16:59:59.999Z');
    const outside = new Date('2024-03-01T17:00:00Z');
    const user = await account('userqa', 'USER', start);
    const other = await account('otherqa', 'USER', prior);
    const uid = (await m.User.create({ account_id: user.account_id, full_name: 'PRIVATE_FIXTURE' })).user_id;
    const peer = (await m.User.create({ account_id: other.account_id, full_name: 'QA' })).user_id;
    const ordinary = await login(user);
    for (const path of paths) {
      await get(path, 401, null);
      await get(path, 403, ordinary);
    }
    await get('/dashboard', 401, 'invalid');
    for (const q of ['?days=7&days=30','?from=2024-02-30&to=2024-03-01','?days=7&to=2024-02-01','?other=1']) {
      await get('/dashboard' + q, 400);
    }
    await get('/dashboard/users?days=1', 400);
    await get('/dashboard/unknown', 404);
    await seed(m, uid, peer, admin, user, other, start, prior, last, outside);
    const { period, groups } = await get('/dashboard' + range);
    assert.equal(period.previous_from, '2024-02-25');
    assert.equal(period.previous_to, '2024-02-27');
    for (const name of sections) {
      const detail = await get('/dashboard/' + name + range);
      assert.deepEqual(detail, { period, groups: { [name]: groups[name] } });
      const group = groups[name];
      assert.deepEqual(group.daily.map(d => d.date), ['2024-02-28','2024-02-29','2024-03-01']);
      for (const [metric, summary] of Object.entries(group.metrics)) {
        assert.equal(group.daily.reduce((sum, day) => sum + day[metric], 0), summary.current);
        assert.equal(group.daily[1][metric], 0);
      }
    }
    assert.deepEqual(groups.users.totals, { accounts: 2, locked_accounts: 1 });
    assert.deepEqual(groups.users.metrics.accounts, { current: 1, previous: 1, change: 0, change_percent: 0 });
    assert.deepEqual(groups.content.metrics.posts, { current: 2, previous: 1, change: 1, change_percent: 100 });
    assert.deepEqual(groups.content.totals, { posts: 4, comments: 1, post_likes: 1, post_reactions: 2, comment_likes: 1 });
    assert.deepEqual(groups.dating.totals, { profiles: 2, active_profiles: 1, likes: 1, matches: 1, active_matches: 0 });
    assert.equal(groups.dating.daily[2].matches, 1);
    assert.deepEqual(groups.messages.totals, { conversations: 1, messages: 2 });
    assert.deepEqual(groups.ai.totals, { flagged_messages: 1, blocked_messages: 1 });
    assert.deepEqual(groups.reports.totals, { reports: 3, pending_reports: 1, resolved_reports: 2,
      confirmed_violations: 1, appeals: 1, pending_appeals: 1, moderation_actions: 3 });
    assert.equal(groups.reports.metrics.reports.change_percent, null);
    assert.equal((await get('/dashboard/users?days=90')).groups.users.daily.length, 90);
    assert.equal((await get('/dashboard')).period.days, 30);
    await require('./adminUsersQA.cjs')({ base, m, admin, profile, account, login, token });
    await require('./adminContentQA.cjs')({ base, m, admin, profile, account, login, token });
    await require('./adminDatingQA.cjs')({ base, m, admin, profile, account, login, token });
    await require('./adminReportsQA.cjs')({ base, m, admin, profile, account, login, token });
    await profile.update({ permissions: [] });
    await get('/dashboard', 403);
    await admin.update({ role: 'USER' });
    await get('/me', 401);
    await get('/dashboard', 401);
    console.log('DASHBOARD_OK 8 routes, permissions, Vietnam dates, comparisons, counts and privacy');
  } finally {
    if (server?.listening) await new Promise(resolve => require('../sockets').getIO().close(resolve));
    await sequelize.close();
  }
}

async function seed(m, uid, peer, admin, user, other, start, prior, last, outside) {
  const post = (createdAt, is_deleted = false) => m.Post.create({ user_id: uid, content: 'PRIVATE_FIXTURE', createdAt, is_deleted });
  const visible = await post(start);
  const hidden = await post(start, true);
  await post(prior);
  await post(last);
  await post(outside);
  for (const p of [visible, hidden]) {
    const comment = await m.Comment.create({ post_id: p.post_id, user_id: uid, content: 'PRIVATE_FIXTURE', createdAt: start });
    await m.CommentLike.create({ comment_id: comment.comment_id, user_id: peer, createdAt: last });
    await m.PostReaction.create({ post_id: p.post_id, user_id: uid, type: 'LIKE', createdAt: last });
  }
  await m.PostReaction.create({ post_id: visible.post_id, user_id: peer, type: 'LOVE', createdAt: last });
  await m.DatingProfile.create({ user_id: uid, createdAt: start });
  await m.DatingProfile.create({ user_id: peer, is_active: false, createdAt: prior });
  await m.SwipeInteraction.create({ swiper_id: uid, swiped_id: peer, direction: 'SUPER', createdAt: start });
  await m.SwipeInteraction.create({ swiper_id: peer, swiped_id: uid, direction: 'LEFT', createdAt: last });
  await m.DatingMatch.create({ user_id_1: uid, user_id_2: peer, matched_at: last, createdAt: prior, is_active: false });
  const chat = await m.Conversation.create({ created_by: uid, createdAt: start });
  for (const [moderation_status, type, is_deleted] of [
    ['FLAGGED','TEXT',false], ['BLOCKED','TEXT',false], ['BLOCKED','TEXT',true], ['SAFE','SYSTEM',false],
  ]) await m.Message.create({ conversation_id: chat.conversation_id, sender_id: peer, type, is_deleted,
    content: 'PRIVATE_FIXTURE', createdAt: start, moderation_status });
  for (const status of ['PENDING','RESOLVED']) await m.UserReport.create({ reporter_id: uid,
    reported_id: peer, status, description: 'PRIVATE_FIXTURE', createdAt: start });
  const report = await m.UserReport.create({ reporter_id: peer, reported_id: uid, status: 'RESOLVED', createdAt: start });
  await m.AppealRequest.create({ user_id: peer, reason: 'PRIVATE_FIXTURE', createdAt: last });
  await m.ModerationAction.create({ actor_account_id: admin.account_id, subject_account_id: user.account_id,
    target_type: 'USER', target_id: user.account_id, report_id: report.report_id,
    action: 'WARN', reason: 'PRIVATE_FIXTURE', created_at: start });
  for (const acc of [user, other]) await m.ModerationAction.create({ actor_account_id: admin.account_id,
    subject_account_id: acc.account_id, target_type: 'USER', target_id: acc.account_id,
    report_id: acc === user ? report.report_id : null,
    action: 'LOCK', reason: 'PRIVATE_FIXTURE', created_at: start, expires_at: acc === user ? null : last });
}

run().catch(err => { console.error(err.message, err.stack?.split('\n').slice(1, 5)); process.exitCode = 1; });
