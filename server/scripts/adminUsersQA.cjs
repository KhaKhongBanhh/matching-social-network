const assert = require('node:assert/strict');
const { once } = require('node:events');
const { io: connect } = require('node:module').createRequire(require.resolve('../../../../client/package.json'))('socket.io-client');

// Run in the disposable database used by dashboardQA, after the dashboard count assertions.
module.exports = async ({ base, m, admin, profile, account, login, token }) => {
  const request = async (path, expected = 200, body, bearer = token) => {
    const response = await fetch(base + path, { method: body === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...(bearer && { Authorization: 'Bearer ' + bearer }) },
      body: JSON.stringify(body) });
    const raw = await response.text();
    assert.match(response.headers.get('cache-control'), /private, no-store/);
    assert.doesNotMatch(raw, /password_hash|auth_version|refreshToken|access_token|PRIVATE_FIXTURE|phone_number|QA audit failure/);
    if (expected) assert.equal(response.status, expected, path + ' ' + raw.slice(0, 180));
    return { ...JSON.parse(raw), status: response.status };
  };
  const target = await account('alpha_qa', 'USER');
  const second = await account('alphaxqa', 'USER');
  await second.update({ is_email_verified: false });
  const disabled = await account('disabledqa', 'USER');
  await disabled.update({ is_active: false });
  const otherAdmin = await account('otheradmin', 'ADMIN');
  const id = target.account_id;
  const person = await m.User.create({ account_id: id, full_name: 'Hải Hoàng', bio: 'QA' });
  await m.UserProfile.create({ user_id: person.user_id, phone_number: 'PRIVATE_FIXTURE', privacy_level: 'FRIENDS' });
  const userToken = await login(target);
  const path = '/users/' + id;
  const warning = path + '/warnings';
  const locks = path + '/locks';
  const reversal = actionId => '/actions/' + actionId + '/reverse';
  const input = { reason: '  Cảnh cáo thử nghiệm  ' };
  for (const [url, body] of [['/users'], [path], [path + '/actions'], [warning,input], [locks,input], [reversal('none'),input]]) {
    await request(url, 401, body, null);
    await request(url, 403, body, userToken);
    await request(url, 403, body);
  }
  const setPermissions = (...permissions) => profile.update({ permissions });
  await setPermissions('USER_MANAGE');
  await request(warning, 403, input);
  await request('/users/' + admin.account_id + '/locks', 403, input);
  await request('/users/' + otherAdmin.account_id + '/locks', 404, input);
  await request('/users/' + otherAdmin.account_id, 404);
  await request('/users/missing/actions', 404);
  await request('/users/' + disabled.account_id + '/locks', 409, input);
  for (const bad of ['?limit=101','?page=0','?q=a&q=b','?status=ADMIN']) await request('/users' + bad, 400);
  await request(locks, 400, { reason: 'x', expiresAt: '2020-01-01T00:00:00Z' });
  await request(locks, 400, { reason: 'x', reverseId: 'invalid' });
  await request(locks + '?expiresAt=ignored', 400, input);
  const page = await request('/users?q=alpha&limit=1');
  assert.equal(page.meta.total_items, 2);
  assert.equal(page.meta.has_next, true);
  assert.notEqual(page.data[0].account_id, (await request('/users?q=alpha&limit=1&page=2')).data[0].account_id);
  assert.equal((await request('/users?q=alpha&page=3&limit=1')).meta.total_items, 2);
  assert.equal((await request('/users?q=%25')).data.length, 0);
  for (const q of ['alpha_', 'Hải Hoàng', person.user_id, id, target.email.toUpperCase()]) {
    const list = await request('/users?q=' + encodeURIComponent(q));
    assert.equal(list.meta.total_items, 1);
    assert.equal(list.data[0].account_id, id);
    assert.equal(list.data[0].email, undefined);
  }
  assert.equal((await request('/users?verified=false&status=UNVERIFIED')).data[0].account_id, second.account_id);
  assert.equal((await request('/users?status=DISABLED')).data[0].account_id, disabled.account_id);
  const detail = (await request(path)).data;
  assert.equal(detail.email, target.email);
  assert.equal(detail.profile.privacy_level, 'FRIENDS');
  assert.equal(detail.status, 'ACTIVE');
  assert.equal((await request(path + '/actions')).meta.total_items, 0);

  await setPermissions('USER_WARN');
  await request(path, 403);
  await request(locks, 403, input);
  await request(warning, 400, { reason: ' ' });
  await request('/users/' + second.account_id + '/warnings', 409, input);
  const client = connect(new URL(base).origin, { auth: { token: userToken }, transports: ['websocket'], reconnection: false });
  const wait = event => once(client, event, { signal: AbortSignal.timeout(5000) });
  const atTarget = { where: { subject_account_id: id } };
  try {
    await wait('connect');
    m.AdminAuditLog.addHook('beforeCreate', 'failWarning', () => { throw Error('QA audit failure'); });
    try { await request(warning, 500, input); }
    finally { m.AdminAuditLog.removeHook('beforeCreate', 'failWarning'); }
    assert.equal(await m.Notification.count({ where: { recipient_id: person.user_id } }), 0);
    assert.equal(await m.ModerationAction.count(atTarget), 0);
    const event = wait('notification:new');
    const warned = (await request(warning, 201, input)).data;
    const [notification] = await event;
    assert.equal(notification.data.action_id, warned.action_id);
    assert.equal(notification.body, input.reason.trim());
    assert.equal(notification.type, 'SYSTEM');
    const inbox = await fetch(base.replace('/admin','/notifications'), { headers: { Authorization: 'Bearer ' + userToken } });
    assert.equal((await inbox.json()).data[0].data.action_id, warned.action_id);
    await setPermissions('USER_MANAGE');
    await request(reversal(warned.action_id), 404, input);
    const disconnected = wait('disconnect');
    const temporary = { reason: 'Temporary', expiresAt: new Date(Date.now() + 60000).toISOString() };
    const pair = await Promise.all([request(locks, null, temporary), request(locks, null, temporary)]);
    assert.deepEqual(pair.map(r => r.status).sort(), [201,409]);
    await disconnected;
    const first = pair.find(r => r.status === 201).data;
    assert.equal((await request(path)).data.locked_until, temporary.expiresAt);
    assert.equal((await request('/users?q=alpha&status=LOCKED')).data[0].lock_action_id, first.action_id);
    await request('/users', 401, undefined, userToken);
    await assert.rejects(login(target), { statusCode: 403 });
    // Simulate the passage of time without a brittle sleep.
    await m.ModerationAction.update({ created_at: new Date(Date.now()-120000), expires_at: new Date(Date.now()-60000) },
      { where: { action_id: first.action_id } });
    assert.equal((await request(path)).data.status, 'ACTIVE');
    await login(target);
    await request(reversal(first.action_id), 409, input);
    const permanent = (await request(locks, 201, { reason: 'Permanent' })).data;
    assert.equal(permanent.expires_at, null);
    await request(reversal(first.action_id), 409, input);
    await setPermissions('USER_WARN');
    await request(reversal(permanent.action_id), 403, input);
    await setPermissions('USER_MANAGE');
    await request(reversal(permanent.action_id), 200, { reason: 'Review' });
    await request(reversal(permanent.action_id), 409, input);
    await login(target);
    await request('/users', 401, undefined, userToken);
    const actions = await request(path + '/actions?limit=2');
    assert.equal(actions.meta.total_items, 3);
    assert.equal(actions.data.length, 2);
    const all = (await request(path + '/actions')).data;
    assert.deepEqual(all.map(row => row.status).sort(), ['EXPIRED','ISSUED','REVERSED']);
    assert.equal(all.find(row => row.status === 'EXPIRED').reversed_by, null);
    assert.equal(all.find(row => row.action_id === permanent.action_id).reversal_reason, 'Review');
    const logs = await m.AdminAuditLog.findAll({ where: { target_id: id } });
    assert.deepEqual(logs.map(row => row.action).sort(), ['LOCK','LOCK','UNLOCK','WARN']);
    assert.ok(logs.every(row => row.actor_account_id === admin.account_id && row.action_id));
    assert.ok(!JSON.stringify(logs).includes(input.reason.trim()));
    const disabledLock = (await request(locks, 201, input)).data;
    await target.update({ is_active: false });
    await request(reversal(disabledLock.action_id), 200, input);
    assert.equal((await request(path)).data.status, 'DISABLED');
    await assert.rejects(login(target), { statusCode: 403 });
    console.log('USERS_OK 6 routes, filters, roles, audit rollback, warning delivery, concurrent locks, expiration, reversal and history');
  } finally {
    client.close();
  }
};
