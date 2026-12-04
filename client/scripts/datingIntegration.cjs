const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { localBackend, serverRequire } = require('./authDemo.cjs');

// An isolated run points both the API and the fixture writer at a disposable local DB.
const testPort = process.env.DATING_TEST_API_PORT;
const host = testPort ? 'http://127.0.0.1:' + testPort : 'http://127.0.0.1:5173';
const goldenMode = process.env.MATCHING_GOLDEN_MODE;

function fixtureBackend() {
  if (!testPort) return localBackend();
  serverRequire('./tests/fixtures/matchingTestDatabase.cjs');
  if (!/^\d{5}$/.test(testPort) || Number(testPort) < 10000 || Number(testPort) > 65535) {
    throw new Error('Isolated Dating tests require a dedicated loopback API port.');
  }
  return serverRequire('./utils/modelRegistry');
}
const password = 'Dating-Local-QA-' + randomUUID();

async function createFixture(backend, name, { birthDate = '1997-04-12', gender = 'OTHER' } = {}) {
  const { sequelize, models } = backend;
  const userId = randomUUID(), accountId = randomUUID();
  const email = 'dating-qa-' + accountId + '@example.test';
  const bcrypt = serverRequire('bcryptjs');
  await sequelize.transaction(async transaction => {
    await models.Account.create({
      account_id: accountId, username: 'dating-' + accountId, email, role: 'USER', is_active: true,
      is_email_verified: true, password_hash: await bcrypt.hash(password, 4),
    }, { transaction });
    await models.User.create({ user_id: userId, account_id: accountId, full_name: name, date_of_birth: birthDate, gender }, { transaction });
    await models.UserProfile.create({ user_id: userId, privacy_level: 'PRIVATE' }, { transaction });
  });
  return { userId, accountId, email, password };
}

async function cleanupFixtures(backend, fixtures) {
  const { models } = backend;
  const { Op } = serverRequire('sequelize');
  const ids = fixtures.map(fixture => fixture.userId);
  if (!ids.length) return;
  const owned = { [Op.in]: ids };
  const profiles = await models.DatingProfile.findAll({ where: { user_id: owned }, attributes: ['dating_profile_id'] });
  const media = await models.DatingMedia.findAll({ where: { dating_profile_id: profiles.map(row => row.dating_profile_id) } });
  const { deleteFiles } = serverRequire('./utils/fileStorage');
  const chats = await models.Conversation.findAll({ where: { created_by: owned }, attributes: ['conversation_id'] });
  const attachments = await models.MessageAttachment.findAll({ attributes: ['url'], include: [{
    model: models.Message, as: 'message', attributes: [], required: true,
    where: { conversation_id: chats.map(row => row.conversation_id) },
  }] });
  await models.Conversation.destroy({ where: { created_by: owned } });
  const { remove } = serverRequire('./modules/conversation/helpers/privateAttachments');
  for (const { url } of attachments) {
    if (url.startsWith('/private/messages/')) await remove(url);
  }
  await models.Notification.destroy({ where: { recipient_id: owned } });
  await models.DatingMatch.destroy({ where: { user_id_1: owned, user_id_2: owned } });
  await models.SwipeInteraction.destroy({ where: { [Op.or]: [{ swiper_id: owned }, { swiped_id: owned }] } });
  await models.Friendship.destroy({ where: { user_id_1: owned, user_id_2: owned } });
  await models.DatingProfile.destroy({ where: { user_id: owned } });
  await deleteFiles(media.map(row => row.url).filter(url => url.startsWith('/uploads/dating/')));
  for (const fixture of fixtures) {
    assert.equal(await models.Account.destroy({ where: { account_id: fixture.accountId, email: fixture.email } }), 1);
  }
}

async function login(fixture) {
  const { createAuthSession } = await import('../src/features/auth/session.js');
  let cookie = '', signedOut = true;
  const session = createAuthSession({
    baseUrl: host + '/api', signedOut: { get: () => signedOut, set: value => { signedOut = value; } },
    fetchImpl: async (url, options) => {
      const headers = new Headers(options.headers);
      if (cookie) headers.set('Cookie', cookie);
      const response = await fetch(url, { ...options, headers });
      for (const value of response.headers.getSetCookie()) if (value.startsWith('refreshToken=')) cookie = value.split(';')[0];
      return response;
    },
  });
  await session.restore();
  await session.login({ email: fixture.email, password: fixture.password });
  return {
    ...fixture, session,
    request: (route, options) => session.request('/v1/' + route, { auth: true, ...options }),
  };
}

function putProfile(actor, fields = {}, photos = []) {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) body.set(key, String(value));
  for (const photo of photos) body.append('media', new Blob([photo], { type: 'image/png' }), 'qa.png');
  return actor.request('dating/profile', { method: 'PUT', body });
}

const swipe = (actor, target, direction) => actor.request('dating/swipe', {
  method: 'POST', body: { swiped_id: target.userId, direction },
});

async function main() {
  if (goldenMode && (!testPort || !['legacy', 'hybrid', 'events', 'outcomes', 'interests'].includes(goldenMode))) {
    throw new Error('Matching QA mode must be legacy, hybrid, events, outcomes or interests and uses an isolated Dating target.');
  }
  const backend = fixtureBackend(), { models, sequelize } = backend;
  const fixtures = [], sessions = [], connections = [];
  const register = async (name, options) => {
    const fixture = await createFixture(backend, name, options);
    fixtures.push(fixture);
    const client = await login(fixture);
    sessions.push(client.session);
    return client;
  };
  try {
    if (goldenMode === 'interests') {
      const { runMatchingInterestsIntegration } = require('./matchingInterestsIntegration.cjs');
      await runMatchingInterestsIntegration({ register, putProfile, swipe, sequelize, models });
      return;
    }
    if (goldenMode === 'outcomes') {
      const { runMatchingOutcomesIntegration } = require('./matchingOutcomesIntegration.cjs');
      await runMatchingOutcomesIntegration({ register, putProfile, swipe, sequelize, models });
      return;
    }
    if (goldenMode === 'events') {
      const { runBehavioralIntegration } = require('./matchingBehavioralIntegration.cjs');
      await runBehavioralIntegration({ register, putProfile, swipe, sequelize });
      return;
    }
    if (goldenMode === 'hybrid') {
      const { runMatchingRankingGolden } = require('./matchingRankingGolden.cjs');
      await runMatchingRankingGolden({ register, putProfile, swipe, models });
      return;
    }
    const a = await register('QA Hẹn hò An', { gender: 'MALE' });
    const b = await register('QA Hẹn hò Bình', { gender: 'FEMALE' });
    const c = await register('QA Hẹn hò Chi', { gender: 'FEMALE' });
    const d = await register('QA Hẹn hò Dung', { gender: 'OTHER' });
    const minor = await register('QA Hẹn hò Chưa Đủ Tuổi', { birthDate: new Date().getFullYear() - 16 + '-01-01' });
    assert.equal((await fetch(host + '/api/v1/dating/likes')).status, 401);
    await assert.rejects(a.request('dating/profile'), { status: 404 });
    await assert.rejects(a.request('dating/likes'), { status: 404 });
    await assert.rejects(putProfile(minor, { is_active: true }), { status: 403 });
    await models.DatingProfile.create({ user_id: minor.userId, is_active: true });

    const photo = await readFile(path.join(__dirname, '../tests/fixtures/feed-sample.png'));
    const profile = (await putProfile(a, { bio: 'Cà phê và sách', is_active: true }, [photo, photo])).data;
    assert.equal(profile.media.length, 2);
    assert.equal(profile.preferences.min_age, 18);
    const [primary, other] = profile.media;
    const mediaPath = 'dating/media/' + primary.media_id;
    await assert.rejects(b.request(mediaPath, { responseType: 'blob' }), { status: 404 });
    await putProfile(b, { bio: 'Thích leo núi', is_active: true });
    await putProfile(c, { bio: 'Đọc sách', is_active: true });
    await putProfile(d, { is_active: true });
    const catalog = (await a.request('dating/regions')).data;
    assert.equal(catalog.length, 34);
    assert.ok(catalog.every(region => Object.keys(region).sort().join(',') === 'code,name'));
    const nearby = async () => (await a.request('dating/suggestions', { query: { limit: 30 } })).data;
    const preference = body => a.request('dating/preferences', { method: 'PUT', body });
    const includes = (rows, actor) => rows.some(row => row.user.user_id === actor.userId);
    const setCriteria = (actor, body) => actor.request('dating/preferences', { method: 'PUT', body });
    const assertRanksBefore = async (first, second, tiedOnHybrid = false) => {
      const { data: rows, meta } = await a.request('dating/suggestions', { query: { limit: 30 } });
      if (goldenMode === 'legacy') assert.equal(meta.batch, undefined, 'Legacy regression requires MATCHING_DISCOVERY_POLICY=legacy on the API');
      const firstIndex = rows.findIndex(row => row.user.user_id === first.userId);
      const secondIndex = rows.findIndex(row => row.user.user_id === second.userId);
      assert.ok(firstIndex >= 0 && secondIndex >= 0 && ((tiedOnHybrid && meta.batch) || secondIndex > firstIndex),
        'Expected both profiles in the requested order');
      assert.ok(rows.every(row => !('preferences' in row) && !('reciprocal_fit' in row)));
      return rows;
    };
    await assert.rejects(preference({ distance_filter_enabled: true }), { status: 400 });
    await assert.rejects(putProfile(a, { region_code: '99' }), { status: 400 });
    const origin = (await putProfile(a, { region_code: '01' })).data;
    assert.equal(origin.region_code, '01');
    assert.equal(origin.preferences.distance_filter_enabled, false);
    await putProfile(b, { region_code: '24' });
    await putProfile(c, { region_code: '79' });
    const friendPair = (left, right) => {
      const [user_id_1, user_id_2] = [left.userId, right.userId].sort();
      return { user_id_1, user_id_2 };
    };
    await models.Friendship.bulkCreate([friendPair(a, d), friendPair(c, d)]);
    const legacyProfile = await models.DatingProfile.findOne({ where: { user_id: c.userId } });
    const legacyCriteria = { dating_profile_id: legacyProfile.dating_profile_id };
    await setCriteria(b, { preferred_gender: 'MALE', distance_filter_enabled: true, max_distance_km: 60 });
    await setCriteria(c, { distance_filter_enabled: true, max_distance_km: 500 });
    const ranked = await assertRanksBefore(b, c);
    assert.equal(ranked.find(row => row.user.user_id === c.userId).mutual_friends_count, 1);
    await setCriteria(c, { distance_filter_enabled: false });
    await assertRanksBefore(c, b, true); // The baseline prioritizes the common friend. Hybrid treats this pair as tied.
    await setCriteria(c, { preferred_gender: 'FEMALE' });
    await assertRanksBefore(b, c);
    await setCriteria(c, { preferred_gender: 'ANY', min_age: 18, max_age: 18 });
    await assertRanksBefore(b, c);
    await models.DatingPreference.destroy({ where: legacyCriteria });
    await assertRanksBefore(b, c);
    await setCriteria(c, { max_age: 100 });
    assert.equal('region_code' in (await a.request('dating/profiles/' + b.userId)).data, false);
    assert.ok(includes(await nearby(), c));
    assert.ok(includes(await nearby(), d));
    await preference({ distance_filter_enabled: true, max_distance_km: 50 });
    const narrow = await nearby();
    assert.ok(![b, c, d].some(actor => includes(narrow, actor)));
    await preference({ max_distance_km: 60 });
    const wide = await nearby();
    const nearCard = wide.find(row => row.user.user_id === b.userId);
    assert.ok(nearCard.distance_km >= 54 && nearCard.distance_km <= 57);
    assert.ok(![c, d].some(actor => includes(wide, actor)));
    assert.ok(!('region_code' in nearCard) && !('lat' in nearCard) && !('lon' in nearCard));
    await putProfile(d, { region_code: '01' });
    assert.equal((await nearby()).find(row => row.user.user_id === d.userId)?.distance_km, 0);
    const clearedRegion = (await putProfile(a, { region_code: '' })).data;
    assert.equal(clearedRegion.region_code, null);
    assert.equal(clearedRegion.preferences.distance_filter_enabled, false);
    await models.Friendship.destroy({ where: friendPair(c, d) });
    await models.Friendship.create(friendPair(b, d));
    await assertRanksBefore(c, b);
    assert.ok((await nearby()).every(row => !('distance_km' in row)));
    const publicProfile = (await b.request('dating/profiles/' + a.userId)).data;
    assert.equal(publicProfile.user.date_of_birth, undefined);
    assert.equal(publicProfile.preferences, undefined);
    assert.ok(publicProfile.age >= 18);
    const blob = await b.request(mediaPath, { responseType: 'blob' });
    assert.equal(blob.type, 'image/png');
    assert.equal(blob.size, photo.length);
    assert.equal((await fetch(host + primary.url)).status, 404);
    await assert.rejects(b.request('dating/profile/media/' + other.media_id, { method: 'DELETE' }), { status: 404 });
    await a.request('dating/profile/media/' + other.media_id + '/primary', { method: 'PUT' });
    assert.equal((await a.request('dating/profile')).data.media[0].media_id, other.media_id);
    const profileAttempts = await Promise.allSettled([putProfile(a, {}, Array(3).fill(photo)), putProfile(a, {}, Array(3).fill(photo))]);
    assert.equal(profileAttempts.filter(result => result.status === 'fulfilled').length, 1);
    assert.equal(profileAttempts.find(result => result.status === 'rejected').reason.status, 400);
    assert.equal((await a.request('dating/profile')).data.media.length, 5);

    await a.request('dating/preferences', { method: 'PUT', body: { min_age: 24, max_age: 38, preferred_gender: 'FEMALE' } });
    await assert.rejects(a.request('dating/preferences', { method: 'PUT', body: { min_age: 39 } }), { status: 400 });
    const suggestions = (await a.request('dating/suggestions', { query: { limit: 30 } })).data;
    assert.ok(suggestions.some(row => row.user.user_id === b.userId));
    assert.ok(suggestions.every(row => row.user.gender === 'FEMALE' && row.age >= 24 && row.age <= 38 &&
      !row.user.date_of_birth && !('like_direction' in row)));
    await assert.rejects(swipe(a, minor, 'SUPER'), { status: 404 });
    await assert.rejects(swipe(a, a, 'LEFT'), { status: 400 });

    assert.equal((await a.request('dating/swipe/' + b.userId)).data.direction, null);
    const superResults = await Promise.all(Array.from({ length: 6 }, () => swipe(a, b, 'SUPER')));
    assert.ok(superResults.every(row => row.data.direction === 'SUPER' && row.data.is_match === false &&
      row.meta.super_like_quota.remaining === 0));
    assert.equal(await models.SwipeInteraction.count({ where: { swiper_id: a.userId, swiped_id: b.userId } }), 1);
    const confirmedSuper = await a.request('dating/swipe/' + b.userId);
    assert.equal(confirmedSuper.data.direction, 'SUPER');
    assert.equal(confirmedSuper.meta.super_like_quota.remaining, 0);
    assert.equal((await b.request('dating/swipe/' + a.userId)).data.direction, null);
    await assert.rejects(swipe(a, b, 'LEFT'), { status: 409 });
    assert.equal((await b.request('dating/likes')).data.some(row => row.user.user_id === a.userId), true);
    assert.equal((await c.request('dating/likes')).data.some(row => row.user.user_id === a.userId), false);
    await swipe(c, b, 'RIGHT');
    const newest = await b.request('dating/likes', { query: { page: 1, limit: 1 } });
    assert.equal(newest.data[0].user.user_id, c.userId);
    assert.equal(newest.data[0].like_direction, 'RIGHT');
    assert.equal(newest.meta.has_next, true);
    const older = (await b.request('dating/likes', { query: { page: 2, limit: 1 } })).data[0];
    assert.equal(older.user.user_id, a.userId);
    assert.equal(older.like_direction, 'SUPER');
    const cPass = await swipe(b, c, 'LEFT');
    assert.equal(cPass.data.direction, 'LEFT');
    assert.equal((await b.request('dating/likes')).data.some(row => row.user.user_id === c.userId), false);
    await swipe(d, b, 'SUPER');
    assert.equal((await b.request('dating/likes')).data.find(row => row.user.user_id === d.userId)?.like_direction, 'SUPER');
    assert.equal((await swipe(b, d, 'LEFT')).data.is_match, false);
    assert.ok(!(await b.request('dating/likes')).data.some(row => row.user.user_id === d.userId));

    await putProfile(a, { is_active: false });
    assert.equal((await b.request('dating/likes')).data.some(row => row.user.user_id === a.userId), false);
    await assert.rejects(b.request(mediaPath, { responseType: 'blob' }), { status: 404 });
    assert.equal((await a.request(mediaPath, { responseType: 'blob' })).size, photo.length);
    await assert.rejects(a.request('dating/suggestions'), { status: 403 });
    await putProfile(a, { is_active: true });

    const opened = await a.request('conversations', { method: 'POST', body: { type: 'DIRECT', participant_id: b.userId } });
    const chatId = opened.data.conversation_id;
    const results = await Promise.all(Array.from({ length: 8 }, () => swipe(b, a, 'RIGHT')));
    const match = results[0].data.match;
    assert.ok(results.every(row => row.data.match.match_id === match.match_id && row.data.match.conversation_id === chatId));
    assert.equal(await models.Message.count({ where: { conversation_id: chatId, type: 'SYSTEM' } }), 1);
    assert.equal((await b.request('dating/swipe/' + a.userId)).data.match.match_id, match.match_id);
    assert.equal((await b.request('dating/likes')).data.some(row => row.user.user_id === a.userId), false);
    const openMatch = actor => actor.request('dating/matches/' + match.match_id + '/conversation', { method: 'POST' });
    assert.equal((await openMatch(a)).data.conversation_id, chatId);
    await assert.rejects(openMatch(c), { status: 404 });
    const matches = () => a.request('dating/matches');
    assert.equal((await matches()).data.find(row => row.match_id === match.match_id).last_message.type, 'SYSTEM');
    await models.ConversationMember.update({ cleared_at: new Date() }, { where: { conversation_id: chatId, user_id: a.userId } });
    assert.equal((await matches()).data.find(row => row.match_id === match.match_id).last_message, null);

    for (const [blocker, blocked] of [[a, b], [b, a]]) {
      await blocker.request('friends/block', { method: 'POST', body: { blocked_id: blocked.userId } });
      await assert.rejects(openMatch(a), { status: 404 });
      assert.ok(!(await matches()).data.some(row => row.match_id === match.match_id));
      await assert.rejects(b.request(mediaPath, { responseType: 'blob' }), { status: 404 });
      await blocker.request('friends/block/' + blocked.userId, { method: 'DELETE' });
    }
    await models.Account.update({ is_active: false }, { where: { account_id: b.accountId } });
    await assert.rejects(openMatch(a), { status: 404 });
    assert.ok(!(await matches()).data.some(row => row.match_id === match.match_id));
    await models.Account.update({ is_active: true }, { where: { account_id: b.accountId } });

    const cancel = (actor, id) => actor.request('dating/matches/' + id, { method: 'DELETE' });
    const chat = (actor, id, suffix = '', options) => actor.request('conversations/' + id + suffix, options);
    const send = (actor, id, content, key = randomUUID()) => chat(actor, id, '/messages', {
      method: 'POST', body: { content, client_message_id: key },
    });
    const hasMatch = async (actor, id) => (await actor.request('dating/matches')).data.some(row => row.match_id === id);
    await assert.rejects(cancel(c, match.match_id), { status: 404 });
    assert.equal((await cancel(a, match.match_id)).data.is_active, false);
    assert.deepEqual((await cancel(b, match.match_id)).data, { match_id: match.match_id, is_active: false });
    assert.equal(await hasMatch(a, match.match_id), false);
    assert.equal(await hasMatch(b, match.match_id), false);
    await assert.rejects(openMatch(a), { status: 404 });
    assert.equal((await chat(b, chatId)).data.dating_read_only, false);
    assert.equal((await send(b, chatId, 'Hội thoại đã có vẫn gửi được')).data.content, 'Hội thoại đã có vẫn gửi được');
    assert.equal((await swipe(b, a, 'RIGHT')).data.is_match, false);
    assert.equal((await swipe(a, b, 'SUPER')).data.is_match, false);
    await assert.rejects(swipe(b, a, 'SUPER'), { status: 409 });

    const legacy = await models.DatingMatch.create({ user_id_1: c.userId, user_id_2: a.userId, is_active: true });
    const openLegacy = () => a.request('dating/matches/' + legacy.match_id + '/conversation', { method: 'POST' });
    const legacyChats = await Promise.all(Array.from({ length: 4 }, openLegacy));
    assert.equal(new Set(legacyChats.map(row => row.data.conversation_id)).size, 1);
    assert.equal(await models.Message.count({ where: { conversation_id: legacyChats[0].data.conversation_id } }), 0);
    const newChatId = legacyChats[0].data.conversation_id;
    assert.equal((await models.Conversation.findByPk(newChatId)).dating_match_id, legacy.match_id);
    assert.equal((await chat(a, newChatId)).data.dating_read_only, false);
    const oldKey = randomUUID();
    const oldMessage = (await send(a, newChatId, 'Tin cũ vẫn đọc được', oldKey)).data;
    const { io } = await import('socket.io-client');
    const socket = c.session.openRealtime(options => io(host, { ...options, autoConnect: false, transports: ['websocket'] }));
    connections.push(socket);
    const socketReady = new Promise((resolve, reject) => {
      socket.socket.once('connect', resolve);
      socket.socket.once('connect_error', reject);
    });
    socket.socket.connect();
    await socketReady;
    const unmatchHint = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Missing unmatch hint')), 4500);
      socket.socket.on('conversation_changed', event => {
        if (event.kind === 'dating' && event.conversation_id === newChatId) { clearTimeout(timer); resolve(event); }
      });
    });
    await models.SwipeInteraction.create({ swiper_id: c.userId, swiped_id: a.userId, direction: 'RIGHT' });
    const outcomes = await Promise.allSettled([openLegacy(), cancel(a, legacy.match_id), cancel(c, legacy.match_id), unmatchHint]);
    assert.ok(outcomes[0].status === 'fulfilled' || outcomes[0].reason.status === 404);
    assert.ok(outcomes.slice(1).every(result => result.status === 'fulfilled'));
    assert.equal(await hasMatch(c, legacy.match_id), false);
    assert.ok(!(await a.request('dating/likes')).data.some(row => row.user.user_id === c.userId));
    await assert.rejects(swipe(a, c, 'SUPER'), { status: 404 });
    await assert.rejects(openLegacy(), { status: 404 });
    const reopened = (await a.request('conversations', { method: 'POST', body: { type: 'DIRECT', participant_id: c.userId } })).data;
    assert.equal(reopened.conversation_id, newChatId);
    assert.equal(reopened.dating_read_only, true);
    assert.equal((await chat(c, newChatId, '/messages')).data[0].content, 'Tin cũ vẫn đọc được');
    const synced = await chat(c, newChatId, '/messages', { query: { sync: '1' } });
    assert.deepEqual(synced.data.map(row => row.message_id), [oldMessage.message_id]);
    const caughtUp = await chat(c, newChatId, '/messages', { query: { sync: '1', after: oldMessage.message_id } });
    assert.deepEqual(caughtUp.data, []);
    assert.equal(caughtUp.meta.next_after, oldMessage.message_id);
    assert.equal((await chat(a, newChatId, '/messages/by-client-id/' + oldKey)).data.message_id, oldMessage.message_id);
    await assert.rejects(send(a, newChatId, 'Không được gửi'), { status: 403 });
    await assert.rejects(send(c, newChatId, 'Không được gửi'), { status: 403 });
    const file = new FormData();
    file.append('files', new Blob([photo], { type: 'image/png' }), 'qa.png');
    await assert.rejects(chat(c, newChatId, '/messages/media', { method: 'POST', body: file }), { status: 403 });
    await assert.rejects(chat(c, newChatId, '/calls', { method: 'POST', body: { type: 'AUDIO', participant_ids: [a.userId] } }), { status: 403 });
    const socketSend = await socket.socket.timeout(4000).emitWithAck('send_message', { conversation_id: newChatId, content: 'Không gửi qua socket' });
    assert.match(socketSend.error, /hủy tương hợp/);
    assert.equal(await models.Message.count({ where: { conversation_id: newChatId } }), 1);
    await a.request('dating/profile/media/' + other.media_id, { method: 'DELETE' });
    assert.equal((await a.request('dating/profile')).data.media.filter(item => item.is_primary).length, 1);
    await assert.rejects(a.request('dating/media/' + other.media_id, { responseType: 'blob' }), { status: 404 });

    const quotaSender = await register('QA Hẹn hò Hạn mức');
    await putProfile(quotaSender, { is_active: true });
    const secondDevice = await login(quotaSender);
    sessions.push(secondDevice.session);
    const readQuota = async actor => (await actor.request('dating/suggestions')).meta.super_like_quota;
    const initialQuota = await readQuota(quotaSender);
    assert.equal(initialQuota.limit, 1);
    assert.equal(initialQuota.remaining, 1);
    assert.match(initialQuota.resets_at, /T17:00:00\.000Z$/);
    const targets = [b, c];
    const sends = await Promise.allSettled([swipe(quotaSender, b, 'SUPER'), swipe(secondDevice, c, 'SUPER')]);
    const winner = sends.findIndex(result => result.status === 'fulfilled');
    assert.ok(winner >= 0);
    const accepted = targets[winner], rejected = targets[1 - winner];
    const rejection = sends[1 - winner];
    assert.equal(rejection.status, 'rejected');
    assert.equal(rejection.reason.status, 429);
    assert.equal(rejection.reason.errors.super_like_quota.remaining, 0);
    assert.equal((await readQuota(secondDevice)).remaining, 0);
    assert.equal((await secondDevice.request('dating/swipe/' + rejected.userId)).data.direction, null);
    assert.equal((await swipe(secondDevice, accepted, 'SUPER')).meta.super_like_quota.remaining, 0);
    assert.equal(await models.SwipeInteraction.count({ where: { swiper_id: quotaSender.userId, direction: 'SUPER' } }), 1);

    // Move only this fixture across Vietnam midnight, without changing the server clock.
    const dayStart = Date.parse(initialQuota.resets_at) - 86_400_000;
    const moveSend = timestamp => sequelize.getQueryInterface().bulkUpdate(
      { schema: 'dating', tableName: 'swipe_interactions' },
      { created_at: new Date(timestamp) },
      { swiper_id: quotaSender.userId, swiped_id: accepted.userId },
    );
    await moveSend(dayStart);
    assert.equal((await readQuota(quotaSender)).remaining, 0);
    await moveSend(dayStart - 1);
    assert.equal((await readQuota(quotaSender)).remaining, 1);
    assert.equal((await swipe(quotaSender, accepted, 'SUPER')).meta.super_like_quota.remaining, 1);
    assert.equal((await swipe(quotaSender, rejected, 'SUPER')).meta.super_like_quota.remaining, 0);
    assert.equal((await swipe(quotaSender, d, 'RIGHT')).data.direction, 'RIGHT');
    assert.equal((await swipe(quotaSender, a, 'LEFT')).data.direction, 'LEFT');

    console.log('PASS: adult opt-in, scoped media, concurrent photo limit, preferences, private incoming likes, pass, pause, retry/status, match reuse, legacy chat, block both ways, inactive accounts and cleared history.');
    console.log('PASS: scoped/idempotent unmatch, concurrent open, both lists updated, real socket hint, existing DIRECT still writable, dating DIRECT history readable and new text/media/call/socket send denied.');
    console.log('PASS: Super Like retry, receiver-only label, normal like order, like back, pass and no rematch.');
    console.log('PASS: region catalog, opt-in radius, near/far/unknown/same region, private location and reset on clear.');
    console.log('PASS: reciprocal age/gender/radius, mutual friends tie-break, missing criteria/region fallback and private preferences.');
    console.log('PASS: daily Super Like quota across two sessions, retries, Vietnam midnight and unlimited normal swipes.');
    if (testPort) {
      const { runMatchingGolden } = require('./matchingGolden.cjs');
      await runMatchingGolden({ register, putProfile, swipe, models });
      const { runMatchingConsentIntegration } = require('./matchingConsentIntegration.cjs');
      await runMatchingConsentIntegration({ register, putProfile, models });
      const { runDatingCatalogIntegration } = require('./datingCatalogIntegration.cjs');
      await runDatingCatalogIntegration({ register, putProfile, swipe, models });
    } else {
      console.log('SKIP: Matching Golden, scoped consent and Dating catalog require an explicitly isolated PostgreSQL/API target.');
    }
  } finally {
    try {
      connections.forEach(connection => connection.close());
      await Promise.allSettled(sessions.map(session => session.logout()));
      await cleanupFixtures(backend, fixtures);
    } finally { await sequelize.close(); }
  }
}

if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 1; });
module.exports = { createFixture, cleanupFixtures };
