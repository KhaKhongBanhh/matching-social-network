const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = 'http://127.0.0.1:5173/api';
  const { sequelize, models } = localBackend(), { Op } = serverRequire('sequelize');
  const bcrypt = serverRequire('bcryptjs'), { createAuthSession } = await import('../src/features/auth/session.js');
  const marker = `direct-${randomUUID()}`, fixtures = [], sessions = [], convIds = [];
  const password = `Direct-${randomUUID()}!`;
  async function client(label) {
    const accountId = randomUUID(), userId = randomUUID(), email = `direct-${accountId}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, username: `${label}-${marker}`, email,
        password_hash: await bcrypt.hash(password, 4), role: 'USER', is_active: true, is_email_verified: true }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: `${marker} ${label}` }, { transaction });
      await models.UserProfile.create({ user_id: userId, privacy_level: 'PRIVATE' }, { transaction });
    });
    fixtures.push({ accountId, userId, email });
    let cookie = '', signedOut = true;
    const session = createAuthSession({ baseUrl, signedOut: { get: () => signedOut, set: value => { signedOut = value; } },
      fetchImpl: async (url, options) => {
        const headers = new Headers(options.headers); if (cookie) headers.set('Cookie', cookie);
        const response = await fetch(url, { ...options, headers });
        for (const value of response.headers.getSetCookie()) if (value.startsWith('refreshToken=')) cookie = value.split(';')[0];
        return response;
      },
    });
    sessions.push(session); await session.restore(); await session.login({ email, password });
    const api = (path, options = {}) => session.request(`/v1/${path}`, { auth: true, ...options });
    return { session, api, userId, accountId };
  }
  const { createMessageRealtime } = await import('../src/features/messages/messageRealtime.js');
  const { io } = await import('socket.io-client');
  const runtimes = [], sockets = [];
  async function until(check) {
    const end = Date.now() + 9000;
    while (!check()) { if (Date.now() > end) throw new Error('Typing timeout'); await new Promise(done => setTimeout(done, 40)); }
  }
  const pause = ms => new Promise(done => setTimeout(done, ms));
  function runtime(client) {
    const value = createMessageRealtime(client.session, options => {
      const socket = io('http://127.0.0.1:5173', { ...options, transports: ['websocket'] }); sockets.push(socket); return socket;
    }); runtimes.push(value); value.start(); return value;
  }
  try {
    const viewer = await client('A'), peer = await client('B'), third = await client('C'), outsider = await client('D');
    const first = runtime(viewer), second = runtime(viewer), receiver = runtime(peer), extra = runtime(third), outside = runtime(outsider);
    await until(() => runtimes.every(value => value.getSnapshot().status === 'connected'));
    const direct = (await viewer.api('conversations', { method: 'POST', body: { type: 'DIRECT', participant_id: peer.userId } })).data.conversation_id;
    convIds.push(direct);
    const group = (await viewer.api('conversations', { method: 'POST', body: { type: 'GROUP', participant_ids: [peer.userId, third.userId], client_creation_id: randomUUID() } })).data.conversation_id;
    convIds.push(group);
    const packets = []; sockets[2].on('user_typing', data => packets.push(data));
    first.typing(direct, true); await until(() => receiver.typingUsers(direct).includes(viewer.userId));
    assert.deepEqual(outside.typingUsers(direct), []); assert.deepEqual(first.typingUsers(direct), []);
    assert.deepEqual(Object.keys(packets[0]).sort(), ['conversation_id', 'expires_in_ms', 'lease_id', 'user_id']);
    second.typing(direct, true); await until(() => packets.length === 2);
    first.typing(direct, false); await pause(200); assert.deepEqual(receiver.typingUsers(direct), [viewer.userId]);
    second.typing(direct, false); await until(() => receiver.typingUsers(direct).length === 0);
    await pause(1100); packets.length = 0;
    for (let i = 0; i < 30; i++) sockets[0].emit('typing_start', { conversation_id: direct, user_id: outsider.userId, content: 'must not propagate' });
    await until(() => packets.length === 1); await pause(200); assert.equal(packets.length, 1);
    assert.equal(packets[0].user_id, viewer.userId);
    first.typing(direct, false); await until(() => receiver.typingUsers(direct).length === 0);
    await pause(1100);
    outside.typing(direct, true); await pause(250); assert.deepEqual(receiver.typingUsers(direct), []);
    await viewer.api('friends/block', { method: 'POST', body: { blocked_id: peer.userId } });
    first.typing(direct, true); await pause(250); assert.deepEqual(receiver.typingUsers(direct), []);
    await viewer.api(`friends/block/${peer.userId}`, { method: 'DELETE' });
    await pause(1100);
    first.typing(group, true); await until(() => receiver.typingUsers(group).length === 1 && extra.typingUsers(group).length === 1);
    first.typing(group, false); await until(() => receiver.typingUsers(group).length === 0);
    await viewer.api('friends/block', { method: 'POST', body: { blocked_id: third.userId } });
    await pause(1100); first.typing(group, true); await until(() => receiver.typingUsers(group).length === 1);
    await pause(200); assert.deepEqual(extra.typingUsers(group), []);
    first.typing(group, false); await until(() => receiver.typingUsers(group).length === 0);
    await viewer.api(`friends/block/${third.userId}`, { method: 'DELETE' });
    await models.ConversationMember.destroy({ where: { conversation_id: group, user_id: third.userId } });
    await pause(1100); first.typing(group, true); await until(() => receiver.typingUsers(group).length === 1);
    assert.deepEqual(extra.typingUsers(group), []);
    await until(() => receiver.typingUsers(group).length === 0);
    await pause(1100); second.typing(direct, true); await until(() => receiver.typingUsers(direct).length === 1);
    sockets[1].disconnect(); await until(() => receiver.typingUsers(direct).length === 0);
    await models.Account.update({ is_active: false }, { where: { account_id: viewer.accountId } });
    await pause(1100); first.typing(direct, true); await pause(200); assert.deepEqual(receiver.typingUsers(direct), []);
    await models.Account.update({ is_active: true }, { where: { account_id: viewer.accountId } });
    sockets[0].disconnect(); first.typing(direct, true); sockets[0].connect();
    await until(() => first.getSnapshot().status === 'connected'); await pause(250); assert.deepEqual(receiver.typingUsers(direct), []);
    console.log('PASS: real socket DIRECT/GROUP typing, multi-tab aggregate, throttle, no payload/user spoof, outsider/block/removed/inactive denial, expiry/disconnect/offline no replay');
  } finally {
    runtimes.forEach(value => value.dispose()); sockets.forEach(socket => socket.disconnect());
    for (const session of sessions) await session.logout().catch(() => {});
    await models.Conversation.destroy({ where: { conversation_id: { [Op.in]: convIds } } });
    await models.Notification.destroy({ where: { recipient_id: { [Op.in]: fixtures.map(row => row.userId) } } });
    await models.Account.destroy({ where: { account_id: { [Op.in]: fixtures.map(row => row.accountId) } } });
    await sequelize.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
