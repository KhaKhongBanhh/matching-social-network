'use strict';

// Destructive fixtures are allowed ONLY in the disposable QA database below.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
assert.equal(process.env.DB_NAME, 'friend_suggestions_qa');
assert.equal(process.env.DB_HOST, 'friend-suggestions-qa-db');
execFileSync(process.execPath, ['node_modules/sequelize-cli/lib/sequelize', 'db:migrate'], { stdio: 'inherit' });
const { sequelize, models } = require('../utils/modelRegistry');
const { Account, User, UserProfile, Friendship, FriendRequest, UserBlock, UserNotificationSetting } = models;
const Suggestion = require('../modules/friend/services/friendSuggestion.service');
const jwt = require('jsonwebtoken');
const express = require('express');
const app = express();
app.use(express.json());
app.use('/api/v1/friends', require('../modules/friend/routes/friend.routes'));
app.use((error, req, res, next) => { res.status(error.statusCode || 500).json({ message: error.message }); });

async function main() {
  const identities = {};
  const identity = async (name, privacy = 'PUBLIC', active = true, role = 'USER') => {
    const account = await Account.create({ username: `qa_${name}`, email: `${name}@example.test`, password_hash: 'unusable-qa', is_active: active, role });
    const user = await User.create({ account_id: account.account_id, full_name: name });
    await UserProfile.create({ user_id: user.user_id, privacy_level: privacy });
    await UserNotificationSetting.create({ user_id: user.user_id, friend_requests: false });
    identities[name] = user.user_id;
    return user.user_id;
  };
  const link = (a, b) => Friendship.create({ user_id_1: [a, b].sort()[0], user_id_2: [a, b].sort()[1] });
  for (const args of [['viewer'], ['mutualA', 'FRIENDS'], ['mutualB'], ['hiddenMutual', 'PRIVATE'],
    ['inactiveMutual', 'PUBLIC', false], ['Top'], ['One'], ['Fresh'], ['outgoing'], ['incoming'],
    ['blockedByViewer'], ['blocksViewer'], ['inactive', 'PUBLIC', false], ['private', 'PRIVATE'],
    ['friendsOnly', 'FRIENDS'], ['hidden'], ['admin', 'PUBLIC', true, 'ADMIN']]) await identity(...args);
  const id = identities, viewer = id.viewer;
  for (const name of ['mutualA', 'mutualB', 'hiddenMutual', 'inactiveMutual']) await link(viewer, id[name]);
  for (const name of ['mutualA', 'mutualB', 'hiddenMutual', 'inactiveMutual']) await link(id.Top, id[name]);
  await link(id.One, id.mutualA);
  await FriendRequest.create({ sender_id: viewer, receiver_id: id.outgoing, status: 'PENDING' });
  await FriendRequest.create({ sender_id: id.incoming, receiver_id: viewer, status: 'PENDING' });
  await UserBlock.create({ blocker_id: viewer, blocked_id: id.blockedByViewer });
  await UserBlock.create({ blocker_id: id.blocksViewer, blocked_id: viewer });
  await Suggestion.dismiss(viewer, id.hidden);
  const list = (page = 1, limit = 50, who = viewer) => Suggestion.list(who, { page, limit, offset: (page - 1) * limit });
  let result = await list();
  assert.deepEqual(result.items.map(row => [row.user.full_name, row.mutual_friend_count]), [['Top', 2], ['One', 1], ['Fresh', 0]]);
  assert.equal(result.meta.total_items, 3);
  assert.deepEqual((await list(1, 1)).items, [result.items[0]]);
  assert.deepEqual((await list(2, 1)).items, [result.items[1]]);
  assert.equal((await list(4, 1)).meta.total_items, 3);
  assert.deepEqual((await list(4, 1)).items, []);
  await UserProfile.update({ privacy_level: 'PRIVATE' }, { where: { user_id: id.mutualB } });
  assert.equal((await list()).items.find(row => row.user.user_id === id.Top).mutual_friend_count, 1);
  await UserProfile.update({ privacy_level: 'PUBLIC' }, { where: { user_id: id.mutualB } });
  const block = await UserBlock.create({ blocker_id: id.Top, blocked_id: id.mutualB });
  assert.equal((await list()).items.find(row => row.user.user_id === id.Top).mutual_friend_count, 1);
  await block.destroy();
  console.log('PASS ranking, both edge directions, private/inactive/blocked mutuals, exclusions and pagination.');

  const http = await new Promise(resolve => { const server = app.listen(0, '127.0.0.1', () => resolve(server)); });
  try {
    const origin = `http://127.0.0.1:${http.address().port}/api/v1/friends`;
    const token = jwt.sign({ userId: viewer, accountId: 'qa', role: 'USER' }, process.env.JWT_ACCESS_SECRET);
    const api = (path = '', options = {}) => fetch(origin + path, { ...options, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } });
    assert.equal((await fetch(origin + '/suggestions')).status, 401);
    assert.equal((await fetch(origin + `/suggestions/${id.Fresh}/dismiss`, { method: 'PUT' })).status, 401);
    for (const query of ['?page=0', '?limit=51', '?page=nope']) assert.equal((await api('/suggestions' + query)).status, 400);
    const response = await api('/suggestions');
    assert.equal(response.status, 200); assert.match(response.headers.get('cache-control'), /no-store/);
    assert.equal((await response.json()).data[0].user.user_id, id.Top);
    assert.equal((await api(`/suggestions/${viewer}/dismiss`, { method: 'PUT' })).status, 400);
    assert.equal((await api('/suggestions/missing/dismiss', { method: 'PUT' })).status, 404);
    const malicious = encodeURIComponent("qa'; DROP TABLE friend.friendships; --");
    assert.equal((await api(`/suggestions/${malicious}/dismiss`, { method: 'PUT' })).status, 404);
    for (let i = 0; i < 2; i++) assert.equal((await api(`/suggestions/${id.Fresh}/dismiss`, { method: 'PUT' })).status, 200);
    assert.ok(!(await list()).items.some(row => row.user.user_id === id.Fresh));
    assert.ok((await list(1, 50, id.mutualA)).items.some(row => row.user.user_id === id.Fresh));
    // A new service read models a reload/restart: dismissals live in PostgreSQL.
    assert.equal((await sequelize.query('SELECT count(*)::integer AS n FROM friend.suggestion_dismissals WHERE viewer_id = :viewer AND target_id = :target', {
      replacements: { viewer, target: id.Fresh }, type: require('sequelize').QueryTypes.SELECT,
    }))[0].n, 1);
    assert.equal((await api('/requests', { method: 'POST', body: JSON.stringify({ receiver_id: id.Top }) })).status, 201);
    assert.ok(!(await list()).items.some(row => row.user.user_id === id.Top));
    assert.ok((await list()).items.some(row => row.user.user_id === id.One));
    const remaining = await api(`/suggestions/${id.One}/dismiss`, { method: 'PUT' }); assert.equal(remaining.status, 200);
    result = await list(); assert.deepEqual(result.items, []); assert.equal(result.meta.total_items, 0);
    console.log('PASS authenticated routes, validation, bound SQL, no-store, idempotent hide, isolation, persistence, invitation and empty state.');
  } finally { await new Promise(resolve => http.close(resolve)); }
  const migration = require('../database/migrations/20260030_friend_suggestions');
  await migration.down(sequelize.getQueryInterface());
  assert.equal(await User.count(), Object.keys(identities).length);
  await migration.up(sequelize.getQueryInterface(), require('sequelize'));
  console.log('PASS migration up/down/up preserves accounts and existing relationships.');
}

main().then(() => sequelize.close()).catch(async error => { console.error(error); await sequelize.close(); process.exitCode = 1; });
