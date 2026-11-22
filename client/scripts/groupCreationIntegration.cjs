const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = 'http://127.0.0.1:5173/api';
  const { sequelize, models } = localBackend(), { Op } = serverRequire('sequelize');
  const bcrypt = serverRequire('bcryptjs'), { createAuthSession } = await import('../src/features/auth/session.js');
  const { createMessageService } = await import('../src/features/messages/messageService.js');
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
  const Group = serverRequire('./modules/conversation/services/groupCreation.service');
  const { createGroupService, createGroupDraft, createGroupController } = await import('../src/features/messages/groupCreation.js');
  const { createMessageRealtime } = await import('../src/features/messages/messageRealtime.js');
  const { io } = await import('socket.io-client');
  const runtimes = [];
  async function until(check) {
    const deadline = Date.now() + 7000;
    while (!check()) { if (Date.now() > deadline) throw new Error('Socket timeout'); await new Promise(resolve => setTimeout(resolve, 30)); }
  }
  try {
    const viewer = await client('A'), peer = await client('B'), third = await client('C'), outsider = await client('D');
    const events = [];
    const live = createMessageRealtime(peer.session, options => io('http://127.0.0.1:5173', { ...options, transports: ['websocket'] }));
    runtimes.push(live); live.listen(event => events.push(event)); live.start();
    await until(() => live.getSnapshot().status === 'connected'); events.length = 0;
    const key = randomUUID();
    const body = { type: 'GROUP', name: marker, participant_ids: [peer.userId, third.userId], client_creation_id: key };
    const create = payload => viewer.api('conversations', { method: 'POST', body: payload });
    const results = await Promise.all(Array.from({ length: 12 }, () => create(body)));
    const id = results[0].data.conversation_id; convIds.push(id);
    assert.equal(new Set(results.map(result => result.data.conversation_id)).size, 1);
    assert.equal(results[0].data.members.length, 3);
    assert.equal(results[0].data.members.find(member => member.user_id === viewer.userId).role, 'ADMIN');
    await until(() => events.some(event => event.conversation_id === id));
    assert.equal(events.filter(event => event.conversation_id === id).length, 1);
    assert.equal((await peer.api('conversations')).data.some(row => row.conversation_id === id), true);
    await assert.rejects(outsider.api(`conversations/${id}`), error => error.status === 404);
    await assert.rejects(create({ ...body, name: 'changed' }), error => error.status === 409);
    const service = createGroupService(viewer.session.request, viewer.userId);
    assert.equal(await service({ name: marker, participant_ids: [third.userId, peer.userId], client_creation_id: key }), '/messages/' + id);
    const otherOwner = await third.api('conversations', { method: 'POST', body: { ...body, participant_ids: [viewer.userId, peer.userId] } });
    assert.notEqual(otherOwner.data.conversation_id, id);
    let dropped = false;
    const unreliable = createGroupService(async (endpoint, options) => {
      const response = await viewer.session.request(endpoint, options);
      if (!dropped) { dropped = true; throw new Error('Dropped committed response'); }
      return response;
    }, viewer.userId);
    const draft = createGroupDraft();
    draft.set({ name: 'Retry ' + marker, selected: [{ user_id: peer.userId }, { user_id: third.userId }] });
    const controller = createGroupController(unreliable, draft);
    assert.equal(await controller.submit(), null);
    assert.ok(draft.getSnapshot().pending);
    assert.ok((await controller.submit()).startsWith('/messages/'));
    assert.equal(await models.Conversation.count({ where: { created_by: viewer.userId, name: 'Retry ' + marker } }), 1);
    controller.dispose();

    await assert.rejects(create({ ...body, client_creation_id: randomUUID(), participant_ids: [peer.userId, peer.userId] }), error => error.status === 400);
    await assert.rejects(create({ ...body, client_creation_id: 'invalid' }), error => error.status === 400);
    await assert.rejects(create({ ...body, client_creation_id: randomUUID(), participant_ids: Array(50).fill(peer.userId) }), error => error.status === 400);
    await models.Account.update({ is_active: false }, { where: { account_id: third.accountId } });
    await assert.rejects(create({ ...body, client_creation_id: randomUUID() }), error => error.status === 404);
    await models.Account.update({ is_active: true }, { where: { account_id: third.accountId } });
    await peer.api('friends/block', { method: 'POST', body: { blocked_id: viewer.userId } });
    await assert.rejects(create({ ...body, client_creation_id: randomUUID() }), error => error.status === 403);
    await peer.api(`friends/block/${viewer.userId}`, { method: 'DELETE' });
    const send = (who, content) => who.api(`conversations/${id}/messages`, { method: 'POST', body: { content, client_message_id: randomUUID() } });
    await send(viewer, 'A'); await send(peer, 'B'); await send(third, 'C');
    assert.equal((await third.api(`conversations/${id}/messages`)).data.length, 3);
    const png = require('node:fs').readFileSync(require('node:path').join(__dirname, '../tests/fixtures/feed-sample.png'));
    const pending = { key: randomUUID(), content: '', files: [new File([png], 'group.png', { type: 'image/png' })] };
    const sent = await createMessageService(viewer.session).send(id, viewer.userId, pending);
    assert.ok((await peer.api(`conversations/${id}/attachments/${sent.attachments[0].attachment_id}`, { responseType: 'blob' })).size);
    await assert.rejects(outsider.api(`conversations/${id}/attachments/${sent.attachments[0].attachment_id}`, { responseType: 'blob' }), error => error.status === 404);
    const before = await models.Conversation.count({ where: { created_by: viewer.userId } });
    const original = models.ConversationMember.bulkCreate;
    models.ConversationMember.bulkCreate = async () => { throw new Error('forced group membership failure'); };
    try { await assert.rejects(Group.create(viewer.userId, { ...body, client_creation_id: randomUUID() }), /forced/); }
    finally { models.ConversationMember.bulkCreate = original; }
    assert.equal(await models.Conversation.count({ where: { created_by: viewer.userId } }), before);
    console.log('PASS: 12 concurrent creates one group/hint, roles, owner-scoped key, conflict, validation, inactive/block, three-user TEXT/media, outsider denial, rollback');
  } finally {
    runtimes.forEach(runtime => runtime.dispose());
    for (const session of sessions) await session.logout().catch(() => {});
    const groups = await models.Conversation.findAll({ where: { created_by: { [Op.in]: fixtures.map(row => row.userId) } } });
    const ids = groups.map(row => row.conversation_id);
    const files = await models.MessageAttachment.findAll({ include: [{ model: models.Message, as: 'message', where: { conversation_id: { [Op.in]: ids } } }] });
    const storage = serverRequire('./modules/conversation/helpers/privateAttachments');
    for (const file of files) await storage.remove(file.url);
    await models.Conversation.destroy({ where: { conversation_id: { [Op.in]: ids } } });
    await models.Notification.destroy({ where: { recipient_id: { [Op.in]: fixtures.map(row => row.userId) } } });
    await models.Account.destroy({ where: { account_id: { [Op.in]: fixtures.map(row => row.accountId) } } });
    await sequelize.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
