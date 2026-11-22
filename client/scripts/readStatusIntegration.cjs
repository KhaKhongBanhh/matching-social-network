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
  const { createMessageRealtime } = await import('../src/features/messages/messageRealtime.js');
  const { io } = await import('socket.io-client');
  const runtimes = [];
  async function until(check) {
    const end = Date.now() + 8000;
    while (!check()) { if (Date.now() > end) throw new Error('Receipt hint timeout'); await new Promise(done => setTimeout(done, 30)); }
  }
  try {
    const viewer = await client('A'), peer = await client('B'), third = await client('C'), outsider = await client('D');
    const events = [];
    const live = createMessageRealtime(viewer.session, options => io('http://127.0.0.1:5173', { ...options, transports: ['websocket'] }));
    runtimes.push(live); live.listen(event => events.push(event)); live.start(); await until(() => live.getSnapshot().status === 'connected');
    const create = type => viewer.api('conversations', { method: 'POST', body: type === 'GROUP' ? { type, participant_ids: [peer.userId, third.userId], client_creation_id: randomUUID() } : { type, participant_id: peer.userId } });
    for (const type of ['DIRECT', 'GROUP']) {
      const id = (await create(type)).data.conversation_id; convIds.push(id);
      const message = (await viewer.api(`conversations/${id}/messages`, { method: 'POST', body: { content: 'Receipt', client_message_id: randomUUID() } })).data;
      const service = createMessageService(viewer.session);
      const get = () => service.readStatus(id, [message.message_id]);
      assert.equal((await get())[0].count, 0);
      events.length = 0;
      await Promise.all(Array.from({ length: 12 }, () => peer.api(`conversations/${id}/read`, { method: 'POST', body: { message_ids: [message.message_id] } })));
      await until(() => events.some(event => event.conversation_id === id && event.kind === 'receipts'));
      assert.equal(events.filter(event => event.conversation_id === id && event.kind === 'receipts').length, 1);
      assert.equal(await models.MessageReadReceipt.count({ where: { message_id: message.message_id, user_id: peer.userId } }), 1);
      assert.equal((await get())[0].readers[0].user_id, peer.userId);
      assert.deepEqual(Object.keys((await get())[0].readers[0]).sort(), ['full_name', 'read_at', 'user_id']);
      await assert.rejects(outsider.api(`conversations/${id}/read-status`, { query: { message_ids: JSON.stringify([message.message_id]) } }), error => error.status === 404);
      await assert.rejects(peer.api(`conversations/${id}/read-status`, { query: { message_ids: JSON.stringify([message.message_id]) } }), error => error.status === 404);
      await assert.rejects(viewer.api(`conversations/${id}/read-status`, { query: { message_ids: JSON.stringify([message.message_id, 'foreign']) } }), error => error.status === 404);
      await assert.rejects(viewer.api(`conversations/${id}/read-status`, { query: { message_ids: JSON.stringify(Array(51).fill(message.message_id)) } }), error => error.status === 400);
      await models.Account.update({ is_active: false }, { where: { account_id: peer.accountId } });
      if (type === 'GROUP') assert.equal((await get())[0].count, 0);
      else await assert.rejects(get(), error => error.status === 404);
      await models.Account.update({ is_active: true }, { where: { account_id: peer.accountId } });
      if (type === 'GROUP') {
        await third.api(`conversations/${id}/read`, { method: 'POST', body: { message_ids: [message.message_id] } });
        assert.equal((await get())[0].count, 2);
        await models.ConversationMember.destroy({ where: { conversation_id: id, user_id: third.userId } });
        assert.equal((await get())[0].count, 1);
      } else {
        await viewer.api('friends/block', { method: 'POST', body: { blocked_id: peer.userId } });
        await assert.rejects(get(), error => error.status === 403);
        await viewer.api(`friends/block/${peer.userId}`, { method: 'DELETE' });
      }
      await models.Message.update({ is_deleted: true }, { where: { message_id: message.message_id } });
      await assert.rejects(get(), error => error.status === 404);
      await models.Message.update({ is_deleted: false }, { where: { message_id: message.message_id } });
      live.dispose();
      const missed = (await viewer.api(`conversations/${id}/messages`, { method: 'POST', body: { content: 'Offline read', client_message_id: randomUUID() } })).data;
      const { createReadStatusReader } = await import('../src/features/messages/readStatusReader.js');
      const receiptReader = createReadStatusReader(service, id);
      const stop = live.listen(event => { if (!event.conversation_id || event.conversation_id === id) return receiptReader.refresh(); });
      receiptReader.activate(); receiptReader.setIds([missed.message_id]);
      await until(() => receiptReader.getSnapshot().items[missed.message_id]?.count === 0);
      await peer.api(`conversations/${id}/read`, { method: 'POST', body: { message_ids: [missed.message_id] } });
      assert.equal(receiptReader.getSnapshot().items[missed.message_id].count, 0);
      live.start();
      await until(() => receiptReader.getSnapshot().items[missed.message_id]?.count === 1);
      receiptReader.dispose(); stop();
      await viewer.api(`conversations/${id}/messages`, { method: 'DELETE' });
      await assert.rejects(get(), error => error.status === 404);
    }
    console.log('PASS: DIRECT/GROUP, twelve concurrent ACKs one receipt/hint, scoped batch, outsider/foreign/clear/deleted/block, inactive/departed readers filtered');
  } finally {
    runtimes.forEach(runtime => runtime.dispose());
    for (const session of sessions) await session.logout().catch(() => {});
    await models.Conversation.destroy({ where: { conversation_id: { [Op.in]: convIds } } });
    await models.Notification.destroy({ where: { recipient_id: { [Op.in]: fixtures.map(row => row.userId) } } });
    await models.Account.destroy({ where: { account_id: { [Op.in]: fixtures.map(row => row.accountId) } } });
    await sequelize.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
