// Opt-in local integration. All writes target unique fixture identities/conversations.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = process.env.SHARE_TEST_API || 'http://localhost:5173/api', target = new URL(baseUrl);
  assert.ok(target.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(target.hostname)
    && ['3000', '5173'].includes(target.port) && target.pathname === '/api', 'Local backend only.');
  const { sequelize, models } = localBackend(), { Op } = serverRequire('sequelize'), bcrypt = serverRequire('bcryptjs');
  const { createAuthSession } = await import('../src/features/auth/session.js');
  const { createMessageService } = await import('../src/features/messages/messageService.js');
  const { createPostService } = await import('../src/features/feed/postService.js');
  const { createPostShareStore, matchingConversations } = await import('../src/features/sharing/postShare.js');
  const { messagePostLinks } = await import('../src/features/messages/postLinks.js');
  const marker = randomUUID(), fixtures = [], sessions = [], convIds = [], stores = [], password = `Share-${marker}!`;
  async function client(label) {
    const accountId = randomUUID(), userId = randomUUID(), email = `share-${label}-${marker}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, username: `${label}-${marker}`, email,
        password_hash: await bcrypt.hash(password, 4), role: 'USER', is_active: true, is_email_verified: true }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: `Share test ${label}` }, { transaction });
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
    return { userId, session, messages: createMessageService(session), posts: createPostService(session),
      api: (path, options = {}) => session.request(`/v1/${path}`, { auth: true, ...options }) };
  }
  const create = (who, visibility, content) => who.posts.createPost({ content: content || `Post ${marker}`, visibility, files: [] });
  async function open(who, post, conversationId, messageOverrides = {}) {
    const store = createPostShareStore({ messages: { ...who.messages, ...messageOverrides }, posts: who.posts, userId: who.userId, postId: post.post_id, origin: target.origin });
    stores.push(store); store.start(); await store.readSource(); await store.inbox.start();
    while (store.inbox.getSnapshot().next !== null) await store.inbox.more();
    if (conversationId) {
      const row = store.inbox.getSnapshot().items.find(item => item.conversation_id === conversationId);
      assert.ok(row); store.select(row);
    }
    return store;
  }
  try {
    const author = await client('author'), sender = await client('sender'), recipient = await client('recipient');
    for (let i = 0; i < 17; i++) {
      const conv = await models.Conversation.create({ type: i === 0 ? 'DIRECT' : 'GROUP', name: i === 0 ? null : `Share group ${i}`, created_by: sender.userId });
      convIds.push(conv.conversation_id);
      await models.ConversationMember.bulkCreate([sender, recipient].map(who => ({ conversation_id: conv.conversation_id, user_id: who.userId, role: who === sender ? 'ADMIN' : 'MEMBER' })));
    }
    const [direct, group] = convIds;
    const publicPost = await create(author, 'PUBLIC'), ownPrivate = await create(sender, 'PRIVATE', `PRIVATE SECRET ${marker}`), friendsPost = await create(author, 'FRIENDS', `FRIENDS SECRET ${marker}`);
    await models.Friendship.create({ user_id_1: author.userId, user_id_2: sender.userId });
    const sharing = await open(sender, publicPost, direct);
    assert.equal(sharing.inbox.getSnapshot().items.length, 17);
    assert.equal(matchingConversations(sharing.inbox.getSnapshot().items, 'Share group 16', sender.userId).length, 1);
    sharing.setNote('Đọc thử bài này 😊');
    const [sent] = await Promise.all([sharing.send(), sharing.send()]);
    assert.ok(sent); assert.equal(sharing.getSnapshot().receipt.messageId, sent.message_id);
    const content = `Đọc thử bài này 😊\n\n${target.origin}/posts/${publicPost.post_id}`;
    assert.equal(sent.content, content); assert.equal(sent.type, 'TEXT'); assert.deepEqual(sent.attachments, []);
    assert.equal(await models.Message.count({ where: { conversation_id: direct, client_message_id: sent.client_message_id } }), 1);
    const incoming = (await recipient.messages.history(direct)).items.find(item => item.message_id === sent.message_id);
    assert.equal(incoming.content, content);
    assert.equal(messagePostLinks(incoming.content, target.origin).find(part => part.path).path, `/posts/${publicPost.post_id}`);
    assert.equal((await recipient.posts.getPost(publicPost.post_id)).post_id, publicPost.post_id);
    assert.equal((await recipient.messages.inbox()).items.find(item => item.conversation_id === direct).unread_count, 1);
    assert.equal((await author.posts.getPost(publicPost.post_id)).shares_count, 0);
    console.log('PASS: 17-conversation pagination/search, DIRECT send/receive, note+link only, one message, recipient unread, canonical navigation and unchanged repost count.');

    for (const post of [ownPrivate, friendsPost]) {
      const privateShare = await open(sender, post, group);
      const result = await privateShare.send(); assert.ok(result);
      assert.equal(result.content, `${target.origin}/posts/${post.post_id}`);
      assert.ok(!result.content.includes('SECRET')); assert.deepEqual(result.attachments, []);
      await assert.rejects(recipient.posts.getPost(post.post_id), { status: 404 });
      assert.ok((await recipient.messages.history(group)).items.some(item => item.message_id === result.message_id));
    }
    await models.Post.update({ visibility: 'PRIVATE' }, { where: { post_id: publicPost.post_id } });
    const before = await models.Message.count({ where: { conversation_id: direct } });
    sharing.reset(); sharing.select({ conversation_id: direct, type: 'DIRECT' }); sharing.setNote('retained'); await sharing.send();
    assert.equal(sharing.getSnapshot().sourceError.status, 404); assert.equal(sharing.getSnapshot().note, 'retained');
    assert.equal(await models.Message.count({ where: { conversation_id: direct } }), before);
    await models.Post.update({ visibility: 'PUBLIC' }, { where: { post_id: publicPost.post_id } });
    console.log('PASS: GROUP receives no private/friends preview, recipient permission stays enforced, sender losing access blocks send without discarding note.');

    let writes = 0;
    const lost = await open(sender, publicPost, direct, { send: async (...args) => { writes++; await sender.messages.send(...args); throw new Error('response lost'); } });
    lost.setNote('Lost response fixture'); await lost.send(); const pending = lost.getSnapshot().pending;
    assert.equal(lost.getSnapshot().phase, 'uncertain'); lost.dispose(); lost.start();
    await lost.send(); assert.equal(writes, 1);
    const confirmed = await lost.check(); assert.ok(confirmed);
    assert.equal(await models.Message.count({ where: { conversation_id: direct, client_message_id: pending.key } }), 1);
    const rejected = await open(sender, publicPost, group);
    await models.ConversationMember.destroy({ where: { conversation_id: group, user_id: sender.userId } });
    await rejected.send(); assert.equal(rejected.getSnapshot().receipt, null); assert.equal(rejected.getSnapshot().pending, null); assert.ok(rejected.getSnapshot().error);
    await assert.rejects(author.messages.send(direct, author.userId, { key: randomUUID(), content: 'outsider' }), { status: 404 });
    await sender.api('friends/block', { method: 'POST', body: { blocked_id: recipient.userId } });
    const blocked = await open(sender, publicPost, direct); await blocked.send();
    assert.equal(blocked.getSnapshot().receipt, null); assert.equal(blocked.getSnapshot().pending, null);
    await sender.api(`friends/block/${recipient.userId}`, { method: 'DELETE' });
    console.log('PASS: committed lost-response lookup without replay, removed GROUP member, outsider and blocked DIRECT rejection.');
  } finally {
    try {
      stores.forEach(store => store.dispose());
      for (const session of sessions) await session.logout();
      if (convIds.length) await models.Conversation.destroy({ where: { conversation_id: { [Op.in]: convIds } } });
      const ids = fixtures.map(item => item.userId);
      if (ids.length) {
        const notices = await models.Notification.findAll({ where: { recipient_id: { [Op.in]: ids } }, attributes: ['notification_id'], raw: true });
        if (notices.length) await models.NotificationDeliveryLog.destroy({ where: { notification_id: { [Op.in]: notices.map(row => row.notification_id) } } });
        await models.Notification.destroy({ where: { recipient_id: { [Op.in]: ids } } });
        await models.UserNotificationSetting.destroy({ where: { user_id: { [Op.in]: ids } } });
        await models.Friendship.destroy({ where: { [Op.or]: [{ user_id_1: { [Op.in]: ids } }, { user_id_2: { [Op.in]: ids } }] } });
        await models.UserBlock.destroy({ where: { [Op.or]: [{ blocker_id: { [Op.in]: ids } }, { blocked_id: { [Op.in]: ids } }] } });
        await models.Post.destroy({ where: { user_id: { [Op.in]: ids } } });
        for (const item of fixtures) assert.equal(await models.Account.destroy({ where: { account_id: item.accountId, email: item.email } }), 1);
        assert.equal(await models.Message.count({ where: { conversation_id: { [Op.in]: convIds } } }), 0);
        assert.equal(await models.User.count({ where: { user_id: { [Op.in]: ids } } }), 0);
      }
      console.log('CLEANUP: only this run’s accounts/tokens, conversations/messages, notifications/settings, posts and relationships removed.');
    } finally { await sequelize.close(); }
  }
}
main().catch(error => { console.error('Post share integration failed:', error.message); process.exitCode = 1; });
