const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = 'http://127.0.0.1:5173/api';
  const { sequelize, models } = localBackend(), { Op } = serverRequire('sequelize');
  const bcrypt = serverRequire('bcryptjs'), { createAuthSession } = await import('../src/features/auth/session.js');
  const marker = `inbox-${randomUUID()}`, fixtures = [], sessions = [], password = `Inbox-${randomUUID()}!`;
  async function client(label) {
    const accountId = randomUUID(), userId = randomUUID(), email = `inbox-${accountId}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, username: `${label}-${marker}`, email, password_hash: await bcrypt.hash(password, 4), role: 'USER', is_active: true, is_email_verified: true }, { transaction });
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
    return { session, api, accountId, userId };
  }
  const convIds = [];
  try {
    const viewer = await client('A'), peer = await client('B'), outsider = await client('C');
    for (const type of ['DIRECT','GROUP']) {
      const conv = await models.Conversation.create({ type, name: type === 'GROUP' ? 'Group fixture' : null, created_by: peer.userId });
      convIds.push(conv.conversation_id);
      await models.ConversationMember.bulkCreate([viewer, peer].map(u => ({ conversation_id: conv.conversation_id, user_id: u.userId })));
    }
    const [id, other] = convIds;
    const path = 'conversations/' + id;
    const history = query => viewer.api(path + '/messages', { query });
    const messages = [];
    for (let i = 0; i < 5; i++) messages.push(await models.Message.create({ conversation_id: id, sender_id: peer.userId, content: 'Tin ' + i, createdAt: new Date('2026-01-01T00:00:00Z') }));
    const foreign = await models.Message.create({ conversation_id: other, sender_id: viewer.userId, content: 'Another thread' });
    assert.equal((await fetch(baseUrl+'/v1/'+path+'/messages')).status, 401);
    for (const suffix of ['', '/messages', '/read']) await assert.rejects(outsider.api(path+suffix, suffix === '/read' ? { method:'POST' } : {}), { status:404 });
    const ids = [];
    let cursor = null;
    do {
      const page = await history({ cursor, limit: 2 });
      ids.unshift(...page.data.map(m => m.message_id));
      cursor = page.meta.next_cursor;
      assert.ok(ids.length <= messages.length);
    } while (cursor);
    assert.deepEqual(ids, messages.map(m => m.message_id).sort(), 'all five tied messages must appear once in chronological ID order');
    await assert.rejects(history({ cursor:foreign.message_id }), { status:400 });
    const unread = async () => (await viewer.api('conversations')).data.find(row => row.conversation_id === id).unread_count;
    const { createMessageService } = await import('../src/features/messages/messageService.js');
    const { createInboxReader } = await import('../src/features/messages/inboxReader.js');
    const service = createMessageService(viewer.session);
    assert.ok((await service.inbox()).items.some(row => row.conversation_id === id));
    assert.equal((await service.detail(id)).conversation_id, id);
    const reader = createInboxReader((cursor, signal) => service.history(id, cursor, signal), row => row.message_id, true);
    try { await reader.start(); assert.deepEqual(reader.getSnapshot().items.map(row => row.message_id), ids); }
    finally { reader.dispose(); }
    assert.equal(await unread(), 5);
    const read = () => viewer.api(path+'/read', {method:'POST',body:{message_ids:ids.slice(2)}});
    await Promise.all([read(),read()]);
    assert.equal(await unread(), 2);
    await service.acknowledge(id, ids.slice(0,2));
    assert.equal(await unread(), 0);
    await viewer.api(path+'/messages', {method:'DELETE'});
    assert.equal((await history({})).data.length, 0);
    assert.equal((await viewer.api('conversations')).data.find(row=>row.conversation_id===id).last_message,null);
    console.log('PASS: membership, tied timestamps, foreign cursor, concurrent receipts, unread counts, cleared history/preview.');
  } finally {
    try {
      for(const session of sessions) await session.logout();
      await models.Conversation.destroy({where:{conversation_id:{[Op.in]:convIds}}});
      for(const row of fixtures) {
        assert.equal(await models.Account.destroy({where:{account_id:row.accountId,email:row.email}}),1);
        assert.equal(await models.User.count({where:{user_id:row.userId}}),0);
      }
      console.log('CLEANUP: removed only inbox fixture conversations and accounts.');
    } finally { await sequelize.close(); }
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
