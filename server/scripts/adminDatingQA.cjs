const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');

module.exports = async ({ base, m, admin, profile, account, login, token }) => {
  const grant = (...permissions) => profile.update({ permissions });
  const request = async (route, expected = 200, bearer = token, body, method = body ? 'POST' : 'GET') => {
    const res = await fetch(base.replace('/admin', '') + route, { method,
      headers: { 'Content-Type': 'application/json', ...(bearer && { Authorization: 'Bearer ' + bearer }) },
      body: JSON.stringify(body) });
    const raw = await res.text();
    if (expected) assert.equal(res.status, expected, method + ' ' + route + ' ' + res.status + ' ' + raw.slice(0, 200));
    if (route.startsWith('/admin')) {
      assert.match(res.headers.get('cache-control'), /private, no-store/);
      assert.doesNotMatch(raw, /password_hash|@example.invalid|auth_version|access_token|date_of_birth|region_code|preferred_gender|QA audit failure/);
    }
    if (route.startsWith('/admin/audit-logs')) assert.doesNotMatch(raw, /privateReason|bioFixture|privateState|reason"/);
    return { status: res.status, ...JSON.parse(raw) };
  };
  const person = async name => {
    const acc = await account(name, 'USER');
    const user = await m.User.create({ account_id: acc.account_id, full_name: name, date_of_birth: '2000-01-01', gender: 'OTHER' });
    const p = await m.DatingProfile.create({ user_id: user.user_id, bio: name + ' bioFixture',
      createdAt: new Date('2024-02-28T17:00:00Z') });
    return { acc, uid: user.user_id, id: p.dating_profile_id, bearer: await login(acc), p };
  };
  const owner = await person('date_owner');
  const viewer = await person('date_viewer');
  const partner = await person('date_partner');
  const { id, uid, bearer } = owner;
  const media = await m.DatingMedia.create({ dating_profile_id: id, url: '/uploads/dating/check.png', type: 'IMAGE' });
  await fs.mkdir(path.join(process.env.UPLOAD_ROOT, 'dating'), { recursive: true });
  await fs.writeFile(path.join(process.env.UPLOAD_ROOT, 'dating/check.png'), 'fixture');
  const [a,b] = [uid, partner.uid].sort();
  const match = await m.DatingMatch.create({ user_id_1: a, user_id_2: b });
  const chatRoute = '/dating/matches/' + match.match_id + '/conversation';
  const chat = (await request(chatRoute, 200, partner.bearer, {})).data.conversation_id;
  const messages = '/conversations/' + chat + '/messages';
  const moderation = require('../modules/conversation/services/aiModeration.service');
  moderation.moderateContent = async () => ({ moderation_status: 'SAFE' });
  moderation.logCensorship = async () => {};
  require('../modules/ai_data/services/aiGraphRag.service').recordChatInteraction = async () => {};
  const send = (who, code) => request(messages, code, who, { content: 'QA', client_message_id: randomUUID() });
  const list = '/admin/dating-profiles';
  const detail = list + '/' + id;
  const suspendPath = detail + '/suspensions';
  const logs = '/admin/audit-logs';
  const reason = { reason: 'privateReason' };
  const suspend = (expected = 201, body = reason) => request(suspendPath, expected, token, body);
  const lift = (key, expected = 200) => request('/admin/actions/' + key + '/reverse', expected, token, reason);
  const totals = async () => (await request('/admin/dashboard/dating')).data.groups.dating.totals.active_profiles;
  const mediaCheck = async (route, auth, code) => {
    const res = await fetch(base.replace('/admin', '') + route, { headers: { Authorization: 'Bearer ' + auth } });
    assert.equal(res.status, code, route);
    if (code === 200) assert.equal(await res.text(), 'fixture');
  };
  const adminFile = detail + '/media/' + media.media_id;
  const file = '/dating/media/' + media.media_id;
  await grant('USER_MANAGE', 'CONTENT_MODERATE');
  for (const url of [list, detail, adminFile, suspendPath, logs]) {
    const body = url === suspendPath ? reason : undefined;
    for (const auth of [null, token, bearer]) await request(url, auth ? 403 : 401, auth, body);
  }
  await grant('DATING_MODERATE', 'DASHBOARD_VIEW');
  await request(logs, 403);
  await request(list + '?status=LOCKED', 400);
  await request(list + '/missing', 404);
  await request(list + '/missing/suspensions', 404, token, reason);
  await suspend(400, { reason: ' ' });
  await suspend(400, { ...reason, expiresAt: '2024-01-01T00:00:00Z' });
  const query = '?q=DATE_&status=ACTIVE&from=2024-02-29&to=2024-02-29&limit=1&page=2';
  assert.equal((await request(list + query)).meta.total_items, 3);
  assert.equal((await request(list + '?q=%25')).meta.total_items, 0);
  assert.equal((await request(detail)).data.media[0].media_id, media.media_id);
  await mediaCheck(list + '/' + viewer.id + '/media/' + media.media_id, token, 404);
  await mediaCheck(file, viewer.bearer, 200);
  assert.equal((await fetch(new URL(media.url, base))).status, 404);
  await m.SwipeInteraction.create({ swiper_id: uid, swiped_id: viewer.uid, direction: 'RIGHT' });
  const checkVisibility = async visible => {
    for (const surface of ['likes','suggestions']) {
      const result = await request('/dating/' + surface, 200, viewer.bearer);
      assert.equal(result.data.some(item => item.dating_profile_id === id), visible, surface);
    }
    const matches = await request('/dating/matches', 200, partner.bearer);
    assert.equal(matches.data.some(item => item.match_id === match.match_id), visible);
    await request('/dating/profiles/' + uid, visible ? 200 : 404, viewer.bearer);
    await mediaCheck(file, viewer.bearer, visible ? 200 : 404);
  };
  await checkVisibility(true);
  const presentation = (await request('/dating/likes', 200, viewer.bearer)).data.find(item => item.dating_profile_id === id);
  const initial = await totals();
  const notes = await m.Notification.count();
  m.AdminAuditLog.addHook('beforeCreate', 'failDating', () => { throw Error('QA audit failure'); });
  try { await suspend(500); } finally { m.AdminAuditLog.removeHook('beforeCreate', 'failDating'); }
  assert.equal(await m.Notification.count(), notes);
  assert.equal((await request(detail)).data.status, 'ACTIVE');
  const race = await Promise.all([suspend(null), suspend(null)]);
  assert.deepEqual(race.map(r => r.status).sort(), [201,409]);
  const action = race.find(r => r.status === 201).data.action_id;
  assert.equal((await request(detail)).data.suspension_action_id, action);
  assert.equal((await request(list + '?status=SUSPENDED&q=' + uid)).meta.total_items, 1);
  assert.equal(await totals(), initial - 1);
  await checkVisibility(false);
  await mediaCheck(adminFile, token, 200);
  assert.equal((await request('/dating/profile', 200, bearer)).data.is_suspended, true);
  for (const url of ['suggestions','likes','matches','preferences']) await request('/dating/' + url, 403, bearer);
  await request('/dating/profile', 403, bearer, { is_active: true, bio: 'changed' }, 'PUT');
  assert.equal((await request('/settings', 200, bearer)).data.dating.is_suspended, true);
  await request('/dating/events', 404, viewer.bearer, { event_type: 'card_impression',
    presentation_id: presentation.presentation_id, subject_id: uid, surface: 'INCOMING_LIKES_GRID',
    occurred_at: new Date().toISOString() });
  await request('/dating/swipe', 403, bearer, { swiped_id: viewer.uid, direction: 'RIGHT' });
  await request('/dating/swipe', 404, viewer.bearer, { swiped_id: uid, direction: 'RIGHT' });
  await request('/dating/swipe/' + uid, 404, viewer.bearer);
  await request(chatRoute, 404, partner.bearer, {});
  await request(messages, 200, bearer);
  await send(bearer, 403);
  await send(partner.bearer, 403);
  await request('/ai/rag/insight/' + uid, 404, viewer.bearer);
  await request('/ai/rag/recommendations', 403, bearer);
  await request('/ai/rag/icebreakers/' + viewer.uid, 403, bearer);
  const hub = require('node:http').createServer((_req, res) => res.end(JSON.stringify({
    count: 3, items: [{ candidate_id: uid }, { user_id: partner.uid }, { name: 'missing ID' }],
  })));
  const previous = process.env.AI_SERVICE_URL;
  await new Promise(resolve => hub.listen(0, '127.0.0.1', resolve));
  try {
    process.env.AI_SERVICE_URL = 'http://127.0.0.1:' + hub.address().port;
    const recs = (await request('/ai/rag/recommendations', 200, viewer.bearer)).data;
    assert.equal(recs.count, 1);
    assert.deepEqual(recs.items, [{ user_id: partner.uid }]);
  } finally {
    if (previous === undefined) delete process.env.AI_SERVICE_URL;
    else process.env.AI_SERVICE_URL = previous;
    await new Promise(resolve => hub.close(resolve));
  }
  await request('/posts/feed', 200, bearer);
  assert.equal((await owner.p.reload()).bio, 'date_owner bioFixture');
  assert.equal((await owner.acc.reload()).auth_version, 0);
  await grant('AUDIT_VIEW', 'USER_MANAGE', 'CONTENT_MODERATE');
  await lift(action, 403);
  await request(detail, 403);
  await request(logs + '?action=BAD', 400);
  await request(logs + '?targetType=USER&from=2024-02-30&to=2024-03-01', 400);
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
  const auditQuery = logs + '?actorAccountId=' + admin.account_id + '&action=SUSPEND&targetType=DATING_PROFILE&targetId=' +
    id + '&from=' + today + '&to=' + today;
  const log = await request(auditQuery);
  assert.equal(log.meta.total_items, 1);
  assert.deepEqual(log.data[0].before_state, { suspended: false });
  assert.deepEqual(log.data[0].after_state, { suspended: true });
  assert.equal((await request(logs + '?requestId=' + log.data[0].request_id)).data[0].action_id, action);
  assert.equal((await request(logs + '?actorAccountId=' + owner.acc.account_id)).meta.total_items, 0);
  await grant('DATING_MODERATE', 'AUDIT_VIEW', 'DASHBOARD_VIEW', 'USER_MANAGE');
  await lift(action);
  await lift(action, 409);
  const pair = await request(logs + '?actionId=' + action + '&limit=1&page=2');
  assert.equal(pair.meta.total_items, 2);
  assert.equal(pair.data.length, 1);
  assert.equal((await request(logs + '?actionId=' + action + '&action=LIFT_SUSPENSION')).data[0].after_state.suspended, false);
  const actions = (await request('/notifications', 200, bearer)).data.filter(n => n.data?.action_id === action);
  assert.deepEqual(actions.map(n => n.data.action).sort(), ['LIFT_SUSPENSION','SUSPEND']);
  await checkVisibility(true);
  assert.equal(await totals(), initial);
  await send(partner.bearer, 201);
  await request('/dating/profile', 200, bearer, { is_active: false }, 'PUT');
  const temp = (await suspend(201, { ...reason, expiresAt: new Date(Date.now() + 60000).toISOString() })).data;
  assert.equal((await request(detail)).data.status, 'SUSPENDED');
  assert.ok((await request('/dating/profile', 200, bearer)).data.suspended_until);
  await m.ModerationAction.update({ created_at: new Date(Date.now() - 90000), expires_at: new Date(Date.now() - 1000) },
    { where: { action_id: temp.action_id } });
  assert.equal((await request(detail)).data.status, 'HIDDEN');
  await lift(temp.action_id, 409);
  const next = (await suspend()).data.action_id;
  await lift(temp.action_id, 409);
  assert.equal((await request(detail)).data.suspension_action_id, next);
  await lift(next);
  assert.equal((await request(detail)).data.status, 'HIDDEN');
  assert.equal((await owner.p.reload()).is_active, false);
  const history = await request('/admin/users/' + owner.acc.account_id + '/actions');
  assert.equal(history.data.find(row => row.action_id === temp.action_id).status, 'EXPIRED');
  await m.AdminAuditLog.create({ actor_account_id: admin.account_id, action: 'WARN', target_type: 'USER',
    target_id: owner.acc.account_id, request_id: randomUUID(), after_state: { issued: true, other: 'privateState' } });
  await request(logs);
  console.log('DATING_OK visibility, swipe, media, profile, matches, chat, expiry, race, rollback, notifications');
  console.log('AUDIT_OK permissions, filters, privacy, history, pagination');
};
