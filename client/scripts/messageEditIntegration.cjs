const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = 'http://127.0.0.1:5173/api';
  const { sequelize, models } = localBackend(), { Op } = serverRequire('sequelize');
  const bcrypt = serverRequire('bcryptjs'), { createAuthSession } = await import('../src/features/auth/session.js');
  const { createMessageService } = await import('../src/features/messages/messageService.js');
  const marker = `edit-${randomUUID()}`, fixtures = [], sessions = [], convIds = [];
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
  const { createThreadReader } = await import('../src/features/messages/threadReader.js');
  const { createEditDraft, createMessageEditor } = await import('../src/features/messages/messageEdit.js');
  const { io } = await import('socket.io-client');
  const editService = serverRequire('./modules/conversation/services/messageEdit.service');
  const live = [], sockets = [];
  async function until(check) {
    const end = Date.now() + 8000;
    while (!check()) { if (Date.now() > end) throw new Error('Edit hint timeout'); await new Promise(done => setTimeout(done, 25)); }
  }
  try {
    const viewer = await client('A'), peer = await client('B'), third = await client('C'), outsider = await client('D');
    const actor = who => createMessageService(who.session), own = actor(viewer), other = actor(peer);
    async function make(type = 'DIRECT', members = [viewer, peer]) {
      const row = await models.Conversation.create({ type, name: type === 'GROUP' ? marker : null, created_by: viewer.userId });
      convIds.push(row.conversation_id);
      await models.ConversationMember.bulkCreate(members.map(member => ({ conversation_id: row.conversation_id, user_id: member.userId, role: member === viewer ? 'ADMIN' : 'MEMBER' })));
      return row.conversation_id;
    }
    const direct = await make(), group = await make('GROUP', [viewer, peer, third]), foreign = await make('DIRECT', [viewer, third]);
    const send = (id, content, who = viewer, key = randomUUID()) => actor(who).send(id, who.userId, { key, content, files: [] });
    const payload = (content, expected_version = 0) => ({ content, expected_version });
    const original = await send(direct, 'Nội dung ban đầu');
    const key = original.client_message_id, mid = original.message_id;
    const order = (await models.Conversation.findByPk(direct)).updatedAt.toISOString();
    const count = await models.Message.count({ where: { conversation_id: direct } });
    await peer.api(`conversations/${direct}/read`, { method: 'POST', body: { message_ids: [mid] } });
    const oldReader = createThreadReader(other, direct); await oldReader.start(); await oldReader.sync();
    assert.equal(oldReader.getSnapshot().items[0].content, original.content);
    let events = [];
    for (const who of [viewer, peer]) {
      const runtime = createMessageRealtime(who.session, options => { const socket = io('http://127.0.0.1:5173', { ...options, transports: ['websocket'] }); sockets.push(socket); return socket; });
      live.push(runtime); runtime.listen(event => events.push(event)); runtime.start();
    }
    await until(() => live.every(runtime => runtime.getSnapshot().status === 'connected')); events = [];
    assert.equal((await own.edit(direct, mid, payload(original.content))).edit_version, 0);
    await assert.rejects(other.edit(direct, mid, payload('nonowner')), { status: 403 });
    await assert.rejects(actor(outsider).edit(direct, mid, payload('outsider')), { status: 404 });
    await assert.rejects(own.edit(foreign, mid, payload('foreign')), { status: 404 });
    await assert.rejects(own.edit(direct, mid, payload('bad', -1)), { status: 400 });
    for (const content of ['', '  ', '😊'.repeat(5001)]) await assert.rejects(own.edit(direct, mid, payload(content)), { status: 400 });
    const next = 'Đã sửa Unicode 😊\nDòng thứ hai';
    const replies = await Promise.all(Array.from({ length: 8 }, () => own.edit(direct, mid, payload(next))));
    assert.ok(replies.every(row => row.edit_version === 1 && row.content === next && row.created_at === original.created_at));
    assert.equal(new Set(replies.map(row => row.edited_at)).size, 1);
    await until(() => events.filter(event => event.kind === 'edit' && event.conversation_id === direct).length === 2);
    assert.equal(events.filter(event => event.kind === 'edit').length, 2);
    assert.equal(await models.Message.count({ where: { conversation_id: direct } }), count);
    assert.equal((await models.Conversation.findByPk(direct)).updatedAt.toISOString(), order);
    const inbox = (await peer.api('conversations')).data.find(row => row.conversation_id === direct);
    assert.equal(inbox.last_message.content, next); assert.equal(inbox.unread_count, 0);
    assert.equal((await own.readStatus(direct, [mid]))[0].count, 1);
    const preview = await models.Notification.findAll({ where: { 'data.message_id': mid } });
    assert.equal(preview.length, 1); assert.equal(preview[0].body, next);
    assert.equal((await send(direct, original.content, viewer, key)).content, next);
    assert.equal((await own.lookup(direct, viewer.userId, { key, content: original.content, files: [] })).message_id, mid);
    await assert.rejects(send(direct, next, viewer, key), { status: 409 });
    assert.deepEqual(await other.states(direct, [mid], undefined, [1]), []);
    assert.equal((await other.states(direct, [mid], undefined, [0]))[0].content, next);
    await assert.rejects(other.states(direct, [mid, 'foreign']), { status: 404 });
    await assert.rejects(other.states(direct, Array(51).fill(mid)), { status: 400 });
    await assert.rejects(other.states(direct, [mid], undefined, [-1]), { status: 400 });
    // The reader was deliberately not subscribed to the hint; resume must still catch up.
    await oldReader.sync(); assert.equal(oldReader.getSnapshot().items[0].content, next);
    assert.equal(oldReader.getSnapshot().incomingTotal, 0); oldReader.dispose();
    const competing = await Promise.allSettled(['thiết bị A', 'thiết bị B'].map(content => own.edit(direct, mid, payload(content, 1))));
    assert.equal(competing.filter(row => row.status === 'fulfilled').length, 1);
    assert.equal(competing.find(row => row.status === 'rejected').reason.status, 409);
    const [latest] = await own.states(direct, [mid]); assert.equal(latest.edit_version, 2);
    const draft = createEditDraft(); draft.begin(latest); draft.set({ content: 'Recovered edit' });
    const lost = createMessageEditor({ ...own, edit: async (...args) => { await own.edit(...args); throw new Error('Lost committed edit response'); } }, direct, mid, draft);
    assert.equal(await lost.save(), null); assert.ok(draft.getSnapshot().pending);
    assert.equal((await lost.check()).row.edit_version, 3); lost.dispose();
    const legacy = await models.Message.create({ conversation_id: group, sender_id: viewer.userId, type: 'TEXT', content: 'Legacy send payload', client_message_id: randomUUID() });
    assert.equal(legacy.text_send_hash, null);
    const revised = await own.edit(group, legacy.message_id, payload('Edited legacy'));
    assert.equal((await send(group, 'Legacy send payload', viewer, legacy.client_message_id)).content, revised.content);
    const peerMessage = await send(group, 'Peer text', peer);
    await assert.rejects(own.edit(group, peerMessage.message_id, payload('Admin cannot edit peer')), { status: 403 });
    for (const type of ['IMAGE', 'FILE', 'SYSTEM']) {
      const row = await models.Message.create({ conversation_id: group, sender_id: viewer.userId, type, content: 'caption' });
      await assert.rejects(own.edit(group, row.message_id, payload('not text')), { status: 400 });
    }
    const originalUpdate = models.Notification.update;
    models.Notification.update = async () => { throw new Error('Forced edit rollback'); };
    try { await assert.rejects(editService.edit(group, viewer.userId, legacy.message_id, payload('rollback', 1)), /Forced edit rollback/); }
    finally { models.Notification.update = originalUpdate; }
    assert.equal((await models.Message.findByPk(legacy.message_id)).edit_version, 1);
    assert.equal((await models.Message.findByPk(legacy.message_id)).content, 'Edited legacy');
    const race = await Promise.allSettled([own.edit(group, legacy.message_id, payload('Concurrent recall', 1)), own.recall(group, legacy.message_id)]);
    assert.equal(race[1].status, 'fulfilled'); if (race[0].status === 'rejected') assert.equal(race[0].reason.status, 409);
    const [deleted] = await other.states(group, [legacy.message_id]); assert.equal(deleted.is_deleted, true); assert.equal(deleted.content, null);
    await assert.rejects(own.edit(group, legacy.message_id, payload('Restore attempt', deleted.edit_version)), { status: 409 });
    await viewer.api('friends/block', { method: 'POST', body: { blocked_id: peer.userId } });
    await assert.rejects(own.edit(direct, mid, payload('blocked', 3)), { status: 403 });
    assert.equal((await other.states(direct, [mid]))[0].edit_version, 3);
    await viewer.api(`friends/block/${peer.userId}`, { method: 'DELETE' });
    await models.Account.update({ is_active: false }, { where: { account_id: viewer.accountId } });
    await assert.rejects(editService.edit(direct, viewer.userId, mid, payload('inactive', 3)), error => error.statusCode === 404);
    await models.Account.update({ is_active: true }, { where: { account_id: viewer.accountId } });
    await models.ConversationMember.update({ cleared_at: new Date(Date.now() + 1000) }, { where: { conversation_id: direct, user_id: viewer.userId } });
    await assert.rejects(own.edit(direct, mid, payload('cleared', 3)), { status: 404 });
    await models.ConversationMember.destroy({ where: { conversation_id: group, user_id: viewer.userId } });
    await assert.rejects(own.edit(group, legacy.message_id, payload('left', 1)), { status: 404 });
    console.log('PASS: TEXT DIRECT/GROUP edit scope, Unicode, concurrent dedup/CAS, stale loaded sync, receipt/unread/inbox stable, send hash/legacy/replay, notification preview, rollback, lost response, recall race, block/inactive/cleared/left, cleanup.');
  } finally {
    live.forEach(runtime => runtime.dispose()); sockets.forEach(socket => socket.disconnect());
    for (const session of sessions) await session.logout().catch(() => {});
    await models.Notification.destroy({ where: { recipient_id: { [Op.in]: fixtures.map(row => row.userId) } } });
    await models.Conversation.destroy({ where: { conversation_id: { [Op.in]: convIds } } });
    await models.Account.destroy({ where: { account_id: { [Op.in]: fixtures.map(row => row.accountId) } } });
    await sequelize.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
