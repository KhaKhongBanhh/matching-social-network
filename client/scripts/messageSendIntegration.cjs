const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = 'http://127.0.0.1:5173/api';
  const { sequelize, models } = localBackend(), { Op } = serverRequire('sequelize');
  const bcrypt = serverRequire('bcryptjs'), { createAuthSession } = await import('../src/features/auth/session.js');
  const { createMessageService } = await import('../src/features/messages/messageService.js');
  const { createMessageDrafts } = await import('../src/features/messages/messageDrafts.js');
  const { createMessageSender } = await import('../src/features/messages/messageSender.js');
  const TextMessageService = serverRequire('./modules/conversation/services/textMessage.service');
  const marker = `send-${randomUUID()}`, fixtures = [], sessions = [], convIds = [];
  const password = `Send-${randomUUID()}!`;
  async function client(label) {
    const accountId = randomUUID(), userId = randomUUID(), email = `send-${accountId}@example.test`;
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
    return { session, api, userId };
  }
  try {
    const viewer = await client('A'), peer = await client('B'), outsider = await client('C');
    for (const type of ['DIRECT', 'GROUP']) {
      const conv = await models.Conversation.create({ type, name: type === 'GROUP' ? marker : null, created_by: viewer.userId });
      convIds.push(conv.conversation_id);
      await models.ConversationMember.bulkCreate([viewer, peer].map(row => ({ conversation_id: conv.conversation_id, user_id: row.userId })));
    }
    const [id, group] = convIds, path = `conversations/${id}`;
    const send = (body, who = viewer, thread = id) => who.api(`conversations/${thread}/messages`, { method: 'POST', body });
    const lookup = (key, who = viewer, thread = id) => who.api(`conversations/${thread}/messages/by-client-id/${key}`);
    assert.equal((await fetch(`${baseUrl}/v1/${path}/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status, 401);
    const key = randomUUID(), body = { content: '  Chào bạn\nTiếng Việt 😊  ', client_message_id: key, sender_id: peer.userId };
    for (const value of ['', ' \n ', 1, null, '😊'.repeat(5001)]) await assert.rejects(send({ content: value, client_message_id: randomUUID() }), { status: 400 });
    await assert.rejects(send({ content: 'hello' }), { status: 400 });
    await assert.rejects(send({ ...body, type: 'SYSTEM' }), { status: 400 });
    await assert.rejects(send(body, outsider), { status: 404 });
    await assert.rejects(lookup(key, outsider), { status: 404 });
    assert.equal((await lookup(key)).data, null);
    const replies = await Promise.all(Array.from({ length: 8 }, () => send(body)));
    const message = replies[0].data;
    assert.equal((await viewer.api('conversations')).data[0].conversation_id, id, 'new send moves thread to top of inbox');
    assert.equal(new Set(replies.map(row => row.data.message_id)).size, 1);
    assert.equal(message.sender_id, viewer.userId); assert.equal(message.type, 'TEXT');
    assert.equal(message.content, body.content.trim()); assert.deepEqual(message.attachments, []);
    assert.equal(await models.Message.count({ where: { conversation_id: id, sender_id: viewer.userId, client_message_id: key } }), 1);
    await assert.rejects(models.Message.create({ conversation_id: id, sender_id: viewer.userId,
      client_message_id: key, content: 'bypass service', type: 'TEXT' }), { name: 'SequelizeUniqueConstraintError' });
    assert.equal(await models.Notification.count({ where: { recipient_id: peer.userId, 'data.message_id': message.message_id } }), 1);
    const timestamp = (await models.Conversation.findByPk(id)).updatedAt.toISOString();
    await send(body);
    assert.equal((await models.Conversation.findByPk(id)).updatedAt.toISOString(), timestamp, 'replay does not reorder conversation');
    await assert.rejects(send({ ...body, content: 'Different' }), { status: 409 });
    assert.equal((await lookup(key)).data.message_id, message.message_id);
    assert.equal((await lookup(key, peer)).data, null);
    assert.equal((await lookup(key, viewer, group)).data, null);
    assert.notEqual((await send(body, peer)).data.message_id, message.message_id);
    assert.notEqual((await send(body, viewer, group)).data.message_id, message.message_id);
    const long = await send({ content: '😊'.repeat(5000), client_message_id: randomUUID() });
    assert.equal([...long.data.content].length, 5000);

    // A real POST commits, but its response is intentionally discarded by the
    // transport adapter. The frontend must reconcile rather than send twice.
    const real = createMessageService(viewer.session), drafts = createMessageDrafts();
    const draft = drafts.forThread(viewer.userId, id); draft.set({ content: 'Tin thử mất phản hồi' });
    let writes = 0;
    const sender = createMessageSender({ ...real, send: async (...args) => { writes++; await real.send(...args); throw new Error('simulated response lost'); } }, id, viewer.userId, draft, randomUUID);
    await sender.send(); const pending = draft.getSnapshot().pending;
    assert.equal(draft.getSnapshot().phase, 'uncertain'); await sender.send(); assert.equal(writes, 1);
    const recovered = await sender.check(); assert.equal(recovered.client_message_id, pending.key);
    assert.equal(draft.getSnapshot().content, '');
    assert.equal(await models.Message.count({ where: { conversation_id: id, client_message_id: pending.key } }), 1);
    sender.dispose();

    // Roll back both message insertion and conversation timestamp if the latter
    // write fails. Hook is scoped to this fixture/process and always removed.
    const rollbackKey = randomUUID();
    const beforeRollback = (await models.Conversation.findByPk(id)).updatedAt.toISOString();
    models.Conversation.addHook('beforeUpdate', 'message-send-rollback', conversation => {
      if (conversation.conversation_id === id) throw new Error('forced conversation update failure');
    });
    try {
      await assert.rejects(TextMessageService.send(id, viewer.userId, { content: 'rollback', client_message_id: rollbackKey }), /forced/);
    } finally { models.Conversation.removeHook('beforeUpdate', 'message-send-rollback'); }
    assert.equal(await models.Message.count({ where: { conversation_id: id, client_message_id: rollbackKey } }), 0);
    assert.equal((await models.Conversation.findByPk(id)).updatedAt.toISOString(), beforeRollback);
    assert.equal(await models.Notification.count({ where: { recipient_id: peer.userId, body: 'rollback' } }), 0);

    for (const [blocker, blocked] of [[peer, viewer], [viewer, peer]]) {
      await blocker.api('friends/block', { method: 'POST', body: { blocked_id: blocked.userId } });
      await assert.rejects(send({ content: 'blocked', client_message_id: randomUUID() }), { status: 403 });
      await assert.rejects(lookup(key), { status: 403 });
      await blocker.api(`friends/block/${blocked.userId}`, { method: 'DELETE' });
    }
    // Exercise the existing socket adapter against the same real DB service;
    // legacy clients can omit a key while non-TEXT and whitespace are rejected.
    let connect; const handlers = {};
    serverRequire('./sockets/message.socket')({ on: (name, callback) => { connect = callback; } });
    connect({ userId: viewer.userId, on: (name, callback) => { handlers[name] = callback; } });
    let socketResult;
    await handlers.send_message({ conversation_id: id, content: 'Legacy TEXT' }, value => { socketResult = value; });
    assert.equal(socketResult.success, true); assert.equal(socketResult.data.type, 'TEXT');
    await handlers.send_message({ conversation_id: id, ...body }, value => { socketResult = value; });
    assert.equal(socketResult.data.message_id, message.message_id);
    await handlers.send_message({ conversation_id: id, content: ' ', type: 'TEXT' }, value => { socketResult = value; });
    assert.ok(socketResult.error);
    await handlers.send_message({ conversation_id: id, content: 'test', type: 'SYSTEM' }, value => { socketResult = value; });
    assert.ok(socketResult.error);
    const history = (await viewer.api(`${path}/messages`)).data;
    assert.ok(history.some(row => row.message_id === recovered.message_id));
    const inbox = (await viewer.api('conversations')).data;
    assert.ok(inbox.find(row => row.conversation_id === id).last_message.message_id);
    assert.equal(inbox.find(row => row.conversation_id === id).unread_count, 1);
    console.log('PASS: REST TEXT, Unicode boundaries, membership/block, concurrent idempotency, conflict/scoping, one notification, rollback, lost response reconciliation, history/inbox.');
  } finally {
    try {
      for (const session of sessions) await session.logout();
      await models.Conversation.destroy({ where: { conversation_id: { [Op.in]: convIds } } });
      await models.Notification.destroy({ where: { recipient_id: { [Op.in]: fixtures.map(row => row.userId) } } });
      for (const row of fixtures) {
        assert.equal(await models.Account.destroy({ where: { account_id: row.accountId, email: row.email } }), 1);
        assert.equal(await models.User.count({ where: { user_id: row.userId } }), 0);
      }
      console.log('CLEANUP: removed only message-send fixtures.');
    } finally { await sequelize.close(); }
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
