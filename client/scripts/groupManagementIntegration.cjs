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
  const { createMessageService } = await import('../src/features/messages/messageService.js');
  const { createManagementDraft, createGroupManager } = await import('../src/features/messages/groupManagement.js');
  const { createMessageRealtime } = await import('../src/features/messages/messageRealtime.js');
  const { io } = await import('socket.io-client');
  const live = [], sockets = [];
  async function until(check) { const end = Date.now() + 7000; while (!check()) { if (Date.now() > end) throw new Error('Group event timeout'); await new Promise(done => setTimeout(done, 30)); } }
  function runtime(client) {
    const value = createMessageRealtime(client.session, options => { const socket = io('http://127.0.0.1:5173', { ...options, transports: ['websocket'] }); sockets.push(socket); return socket; });
    live.push(value); value.start(); return value;
  }
  try {
    const viewer = await client('A'), peer = await client('B'), third = await client('C'), outsider = await client('D');
    const peerLive = runtime(peer), peerTab = runtime(peer), viewerLive = runtime(viewer); const events = [], secondEvents = [];
    peerLive.listen(event => events.push(event)); peerTab.listen(event => secondEvents.push(event));
    await until(() => live.every(value => value.getSnapshot().status === 'connected'));
    const create = async () => { const id = (await viewer.api('conversations', { method: 'POST', body: { type: 'GROUP', name: marker, participant_ids: [peer.userId, third.userId], client_creation_id: randomUUID() } })).data.conversation_id; convIds.push(id); return id; };
    const id = await create();
    const rename = (who, name, expected_name) => who.api(`conversations/${id}/group`, { method: 'PATCH', body: { name, expected_name } });
    const leave = (who, target = id, body = {}) => who.api(`conversations/${target}/leave`, { method: 'POST', body });
    await assert.rejects(rename(peer, 'bad'), error => error.status === 403);
    await assert.rejects(rename(outsider, 'bad'), error => error.status === 404);
    const renamed = await Promise.all(Array.from({ length: 8 }, () => rename(viewer, 'N', marker)));
    assert.ok(renamed.every(row => row.data.name === 'N'));
    assert.equal(await models.Message.count({ where: { conversation_id: id, type: 'SYSTEM' } }), 1);
    await until(() => events.some(event => event.kind === 'group' && event.conversation_id === id));
    const race = await Promise.allSettled([rename(viewer, 'X', 'N'), rename(viewer, 'Y', 'N')]);
    assert.equal(race.filter(row => row.status === 'fulfilled').length, 1);
    assert.equal(race.find(row => row.status === 'rejected').reason.status, 409);
    const service = createMessageService(viewer.session), originalDetail = await service.detail(id);
    const draft = createManagementDraft();
    const manager = createGroupManager({ ...service, renameGroup: async (...args) => { await service.renameGroup(...args); throw new Error('Dropped committed response'); } }, id, draft);
    await manager.rename({ name: 'Recovered', expected_name: originalDetail.name }); assert.ok(draft.getSnapshot().pending);
    assert.equal((await manager.check()).detail.name, 'Recovered'); manager.dispose();
    const png = require('node:fs').readFileSync(require('node:path').join(__dirname, '../tests/fixtures/feed-sample.png'));
    const media = await service.send(id, viewer.userId, { key: randomUUID(), content: '', files: [new File([png], 'group.png', { type: 'image/png' })] });
    let joined = false; sockets[0].on('joined_conversations', () => { joined = true }); sockets[0].emit('join_conversations'); await until(() => joined);
    const legacy = []; sockets[0].on('new_message', value => legacy.push(value));
    const peerDraft = createManagementDraft();
    const peerService = createMessageService(peer.session);
    const leaving = createGroupManager({ ...peerService, leave: async (...args) => { await peerService.leave(...args); throw new Error('Dropped leave response'); } }, id, peerDraft);
    await leaving.leave({}); assert.deepEqual(await leaving.check(), { left: true }); leaving.dispose();
    await until(() => events.some(event => event.kind === 'left' && event.conversation_id === id) && secondEvents.some(event => event.kind === 'left' && event.conversation_id === id));
    joined = false; sockets[0].emit('join_conversations'); await until(() => joined);
    await service.send(id, viewer.userId, { key: randomUUID(), content: 'After leave', files: [] });
    await new Promise(done => setTimeout(done, 150)); assert.equal(legacy.length, 0);
    for (const path of [`conversations/${id}`, `conversations/${id}/messages`, `conversations/${id}/media`, `conversations/${id}/attachments/${media.attachments[0].attachment_id}`,
      `conversations/${id}/read-status?message_ids=${encodeURIComponent(JSON.stringify([media.message_id]))}`]) {
      await assert.rejects(peer.api(path), error => error.status === 404);
    }
    await assert.rejects(peer.api(`conversations/${id}/read`, { method: 'POST', body: { message_ids: [media.message_id] } }), error => error.status === 404);
    await assert.rejects(peer.api(`conversations/${id}/messages`, { method: 'POST', body: { content: 'denied', client_message_id: randomUUID() } }), error => error.status === 404);
    const typing = []; sockets[0].on('user_typing', value => typing.push(value)); viewerLive.typing(id, true);
    await new Promise(done => setTimeout(done, 150)); assert.equal(typing.length, 0); viewerLive.typing(id, false);
    await assert.rejects(leave(viewer), error => error.status === 409);
    await leave(viewer, id, { successor_id: third.userId });
    assert.equal((await third.api(`conversations/${id}`)).data.members[0].role, 'ADMIN');
    await assert.rejects(viewer.api(`conversations/${id}`), error => error.status === 404);
    await leave(third); assert.equal(await models.ConversationMember.count({ where: { conversation_id: id } }), 0);
    assert.ok(await models.Conversation.findByPk(id)); assert.ok(await models.Message.count({ where: { conversation_id: id } }));
    const other = await create(); await models.ConversationMember.update({ role: 'ADMIN' }, { where: { conversation_id: other, user_id: peer.userId } });
    const names = await Promise.allSettled([viewer, peer].map((who, index) => who.api(`conversations/${other}/group`, { method: 'PATCH', body: { name: 'Concurrent ' + index, expected_name: marker } })));
    assert.equal(names.filter(row => row.status === 'fulfilled').length, 1);
    assert.equal(names.find(row => row.status === 'rejected').reason.status, 409);
    const leaves = await Promise.allSettled([leave(viewer, other), leave(peer, other)]);
    assert.equal(leaves.filter(row => row.status === 'fulfilled').length, 1); assert.equal(leaves.find(row => row.status === 'rejected').reason.status, 409);
    assert.equal(await models.ConversationMember.count({ where: { conversation_id: other, role: 'ADMIN' } }), 1);
    const admin = await models.ConversationMember.findOne({ where: { conversation_id: other, role: 'ADMIN' } });
    const before = await models.ConversationMember.count({ where: { conversation_id: other } });
    const original = models.Message.create; models.Message.create = async () => { throw new Error('forced group rollback'); };
    try { await assert.rejects(serverRequire('./modules/conversation/services/groupManagement.service').mutate(other, admin.user_id, 'leave', { successor_id: third.userId }), /forced/); }
    finally { models.Message.create = original; }
    assert.equal(await models.ConversationMember.count({ where: { conversation_id: other } }), before);
    assert.equal((await models.ConversationMember.findOne({ where: { conversation_id: other, user_id: third.userId } })).role, 'MEMBER');
    const raceId = await create();
    const sendLeave = await Promise.allSettled([
      peer.api(`conversations/${raceId}/messages`, { method: 'POST', body: { content: 'Race send', client_message_id: randomUUID() } }),
      leave(peer, raceId),
    ]);
    assert.equal(sendLeave[1].status, 'fulfilled');
    if (sendLeave[0].status === 'rejected') assert.equal(sendLeave[0].reason.status, 404);
    assert.equal(await models.Message.count({ where: { conversation_id: raceId, content: 'Race send' } }), sendLeave[0].status === 'fulfilled' ? 1 : 0);
    console.log('PASS: admin rename/concurrent conflict/dedup, lost responses, member leave/two tabs, transfer/last member retained, two-admin race, revoked REST/legacy socket/typing, rollback');
  } finally {
    live.forEach(value => value.dispose()); sockets.forEach(socket => socket.disconnect());
    for (const session of sessions) await session.logout().catch(() => {});
    const files = await models.MessageAttachment.findAll({ include: [{ model: models.Message, as: 'message', where: { conversation_id: { [Op.in]: convIds } } }] });
    for (const file of files) await serverRequire('./modules/conversation/helpers/privateAttachments').remove(file.url);
    await models.Conversation.destroy({ where: { conversation_id: { [Op.in]: convIds } } });
    await models.Notification.destroy({ where: { recipient_id: { [Op.in]: fixtures.map(row => row.userId) } } });
    await models.Account.destroy({ where: { account_id: { [Op.in]: fixtures.map(row => row.accountId) } } });
    await sequelize.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
