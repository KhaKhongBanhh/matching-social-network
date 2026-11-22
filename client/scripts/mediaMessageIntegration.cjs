const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = 'http://127.0.0.1:5173/api';
  const { sequelize, models } = localBackend(), { Op } = serverRequire('sequelize');
  const bcrypt = serverRequire('bcryptjs'), { createAuthSession } = await import('../src/features/auth/session.js');
  const { createMessageService } = await import('../src/features/messages/messageService.js');
  const marker = `media-${randomUUID()}`, fixtures = [], sessions = [], convIds = [];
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
  const fs = require('node:fs/promises');
  const path = require('node:path');
  const storage = serverRequire('./modules/conversation/helpers/privateAttachments');
  const Media = serverRequire('./modules/conversation/services/mediaMessage.service');
  const savedUrls = [], runtimes = [];
  const { createMessageRealtime } = await import('../src/features/messages/messageRealtime.js');
  const { io } = await import('socket.io-client');
  async function until(check) {
    const deadline = Date.now() + 8000;
    while (!check()) {
      if (Date.now() > deadline) throw new Error('Realtime media timeout');
      await new Promise(resolve => setTimeout(resolve, 30));
    }
  }
  const png = await fs.readFile(path.join(__dirname, '../tests/fixtures/feed-sample.png'));
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type /Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');
  const makeFile = (buffer = png, name = 'anh.png', type = 'image/png') => new File([buffer], name, { type });
  try {
    const viewer = await client('A'), peer = await client('B'), outsider = await client('C');
    const conv = await models.Conversation.create({ type: 'DIRECT', created_by: viewer.userId });
    const id = conv.conversation_id; convIds.push(id);
    await models.ConversationMember.bulkCreate([viewer, peer].map(user => ({ conversation_id: id, user_id: user.userId })));
    const mediaPath = `conversations/${id}/messages/media`;
    const send = (actor, key, files = [makeFile()], content = 'Ảnh thử nghiệm') => {
      const body = new FormData();
      if (key !== undefined) body.append('client_message_id', key);
      body.append('content', content); files.forEach(file => body.append('files', file, file.name));
      return actor.api(mediaPath, { method: 'POST', body });
    };
    const events = [];
    const runtime = createMessageRealtime(peer.session, options => io('http://127.0.0.1:5173', { ...options, transports: ['websocket'] }));
    runtimes.push(runtime); runtime.listen(event => events.push(event)); runtime.start();
    await until(() => runtime.getSnapshot().status === 'connected');
    events.length = 0;
    const key = randomUUID();
    const results = await Promise.all(Array.from({ length: 8 }, () => send(viewer, key)));
    assert.equal(new Set(results.map(result => result.data.message_id)).size, 1);
    const message = results[0].data, attachment = message.attachments[0];
    await until(() => events.some(event => event.conversation_id === id));
    assert.equal(events.filter(event => event.conversation_id === id && event.kind === 'messages').length, 1);
    assert.equal(await models.Message.count({ where: { conversation_id: id } }), 1);
    assert.equal(await models.MessageAttachment.count({ where: { message_id: message.message_id } }), 1);
    const download = `conversations/${id}/attachments/${attachment.attachment_id}`;
    assert.ok((await peer.api(download, { responseType: 'blob' })).size > 0);
    await assert.rejects(outsider.api(download, { responseType: 'blob' }), error => error.status === 404);
    assert.equal((await fetch(baseUrl + '/v1/' + download)).status, 401);
    const row = await models.MessageAttachment.findByPk(attachment.attachment_id); savedUrls.push(row.url);
    assert.equal((await fetch('http://127.0.0.1:5173' + '/uploads/messages/' + row.url.split('/').at(-1))).status, 404);
    await assert.rejects(send(viewer, key, [makeFile()], 'Đã đổi'), error => error.status === 409);
    await assert.rejects(send(viewer, key, [makeFile(png, 'khac.png')]), error => error.status === 409);
    await assert.rejects(send(outsider, randomUUID()), error => error.status === 404);
    await assert.rejects(send(viewer, randomUUID(), [makeFile(Buffer.from('fake'))]), error => error.status === 400);
    await assert.rejects(send(viewer, randomUUID(), [makeFile(Buffer.alloc(10 * 1024 * 1024 + 1))]), error => error.status === 400 || error.status === 413);
    await assert.rejects(send(viewer, randomUUID(), Array.from({ length: 6 }, () => makeFile())), error => error.status === 400);
    const service = createMessageService({ request: viewer.session.request });
    const pending = { key: randomUUID(), content: '', files: [makeFile(pdf, 'tai-lieu.pdf', 'application/pdf')] };
    const sent = await service.send(id, viewer.userId, pending);
    assert.equal((await service.lookup(id, viewer.userId, pending)).message_id, sent.message_id);
    assert.equal((await service.send(id, viewer.userId, pending)).message_id, sent.message_id);
    assert.deepEqual(Buffer.from(await (await peer.api(`conversations/${id}/attachments/${sent.attachments[0].attachment_id}`, { responseType: 'blob' })).arrayBuffer()), pdf);
    const { createMessageSender } = await import('../src/features/messages/messageSender.js');
    const { createMessageDrafts } = await import('../src/features/messages/messageDrafts.js');
    let lost = false;
    const unreliable = createMessageService({ request: async (endpoint, options) => {
      const response = await viewer.session.request(endpoint, options);
      if (!lost && endpoint.endsWith('/messages/media')) { lost = true; throw new Error('Dropped response after commit'); }
      return response;
    } });
    const draft = createMessageDrafts().forThread(viewer.userId, id);
    draft.set({ files: [makeFile()], content: 'Mất phản hồi' });
    const sender = createMessageSender(unreliable, id, viewer.userId, draft);
    await sender.send(); assert.equal(draft.getSnapshot().phase, 'uncertain');
    const confirmed = await sender.check(); assert.equal(confirmed.content, 'Mất phản hồi');
    assert.equal(await models.Message.count({ where: { conversation_id: id, content: 'Mất phản hồi' } }), 1);
    assert.deepEqual(draft.getSnapshot().files, []); sender.dispose();

    const legacyName = `fixture-${randomUUID()}.png`;
    await fs.mkdir(path.dirname(storage.resolveStored('/uploads/messages/' + legacyName)), { recursive: true });
    await fs.writeFile(storage.resolveStored('/uploads/messages/' + legacyName), png);
    savedUrls.push('/uploads/messages/' + legacyName);
    const legacy = await models.MessageAttachment.create({ message_id: message.message_id, url: '/uploads/messages/' + legacyName, mime_type: 'image/png', file_name: 'cu.png', file_size: png.length });
    for (const url of ['/uploads/messages/', '/uploads/%6dessages/', '/uploads/MESSAGES/', '/uploads/messages./', '/uploads/messages%20/', '/uploads/posts/../messages/']) {
      assert.equal((await fetch('http://127.0.0.1:5173' + url + legacyName)).status, 404);
    }
    assert.equal((await peer.api(`conversations/${id}/attachments/${legacy.attachment_id}`, { responseType: 'blob' })).size, png.length);
    await models.ConversationMember.update({ cleared_at: new Date() }, { where: { conversation_id: id, user_id: peer.userId } });
    await assert.rejects(peer.api(download, { responseType: 'blob' }), error => error.status === 404);
    assert.equal((await peer.api(`conversations/${id}/media`)).data.length, 0);
    assert.ok((await viewer.api(`conversations/${id}/media`)).data.length > 0);
    await models.ConversationMember.update({ cleared_at: null }, { where: { conversation_id: id, user_id: peer.userId } });
    await models.Message.update({ is_deleted: true }, { where: { message_id: message.message_id } });
    await assert.rejects(peer.api(download, { responseType: 'blob' }), error => error.status === 404);
    await models.Message.update({ is_deleted: false }, { where: { message_id: message.message_id } });
    await models.Account.update({ is_active: false }, { where: { account_id: peer.accountId } });
    await assert.rejects(peer.api(download, { responseType: 'blob' }), error => error.status === 404);
    await models.Account.update({ is_active: true }, { where: { account_id: peer.accountId } });
    await viewer.api('friends/block', { method: 'POST', body: { blocked_id: peer.userId } });
    await assert.rejects(send(peer, randomUUID()), error => error.status === 403);
    assert.ok((await peer.api(download, { responseType: 'blob' })).size > 0);
    await viewer.api(`friends/block/${peer.userId}`, { method: 'DELETE' });
    const before = await fs.readdir(path.dirname(storage.resolveStored(row.url)));
    const original = models.MessageAttachment.create;
    models.MessageAttachment.create = async () => { throw new Error('forced attachment write failure'); };
    try {
      await assert.rejects(Media.send(id, viewer.userId, { client_message_id: randomUUID() }, [{ buffer: png, originalname: 'rollback.png', mimetype: 'image/png' }]), /forced/);
    } finally { models.MessageAttachment.create = original; }
    assert.deepEqual(await fs.readdir(path.dirname(storage.resolveStored(row.url))), before);
    const group = await models.Conversation.create({ type: 'GROUP', created_by: viewer.userId }); convIds.push(group.conversation_id);
    await models.ConversationMember.bulkCreate([viewer, peer].map(user => ({ conversation_id: group.conversation_id, user_id: user.userId })));
    const groupMessage = await Media.send(group.conversation_id, viewer.userId, {}, [{ buffer: png, originalname: 'group.png', mimetype: 'image/png' }]);
    const groupPath = `conversations/${group.conversation_id}/attachments/${groupMessage.attachments[0].attachment_id}`;
    assert.ok((await peer.api(groupPath, { responseType: 'blob' })).size > 0);
    await models.ConversationMember.destroy({ where: { conversation_id: group.conversation_id, user_id: peer.userId } });
    await assert.rejects(peer.api(groupPath, { responseType: 'blob' }), error => error.status === 404);
    console.log('PASS: concurrent dedup/conflicts, private and legacy files, outsider/guest/inactive, clear/recall/list, PDF/service retry, rollback cleanup, GROUP removal, real WebSocket hint once, block/history policy');
  } finally {
    for (const runtime of runtimes) runtime.dispose();
    for (const session of sessions) await session.logout().catch(() => {});
    const rows = await models.MessageAttachment.findAll({ include: [{ model: models.Message, as: 'message', where: { conversation_id: { [Op.in]: convIds } } }] });
    for (const url of new Set([...savedUrls, ...rows.map(row => row.url)])) await storage.remove(url).catch(() => {});
    await models.Conversation.destroy({ where: { conversation_id: { [Op.in]: convIds } } });
    await models.Notification.destroy({ where: { recipient_id: { [Op.in]: fixtures.map(row => row.userId) } } });
    await models.Account.destroy({ where: { account_id: { [Op.in]: fixtures.map(user => user.accountId) } } });
    await sequelize.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
