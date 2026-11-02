// Opt-in HTTP integration against the guarded local development DB only.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { localBackend, serverRequire } = require('./authDemo.cjs');

async function main() {
  const baseUrl = process.env.COMMENTS_TEST_API || 'http://localhost:5173/api';
  const target = new URL(baseUrl);
  assert.ok(target.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(target.hostname)
    && ['3000', '5173'].includes(target.port) && target.pathname === '/api', 'Chỉ kiểm thử backend/proxy local.');
  const { sequelize, models } = localBackend();
  const { Op } = serverRequire('sequelize');
  const bcrypt = serverRequire('bcryptjs');
  const { createAuthSession } = await import('../src/features/auth/session.js');
  const { createPostService } = await import('../src/features/feed/postService.js');
  const { createCommentService } = await import('../src/features/comments/commentService.js');
  const marker = randomUUID();
  const password = `CommentDemo-${marker}!`;
  const accounts = []; const sessions = [];

  async function client(label) {
    const accountId = randomUUID(); const userId = randomUUID();
    const email = `comment-${label}-${marker}@example.test`;
    await sequelize.transaction(async transaction => {
      await models.Account.create({ account_id: accountId, email, username: `${label}-${marker}`,
        password_hash: await bcrypt.hash(password, 4), role: 'USER', is_active: true, is_email_verified: true }, { transaction });
      await models.User.create({ user_id: userId, account_id: accountId, full_name: `Comments test ${label}` }, { transaction });
      // Only these new, temporary identities; avoids asynchronous notification
      // rows outliving test cleanup. Real/demo account settings are untouched.
      await models.UserNotificationSetting.create({ user_id: userId, post_comments: false }, { transaction });
    });
    accounts.push({ accountId, userId, email });
    let cookie = ''; let signedOut = true;
    const session = createAuthSession({ baseUrl,
      signedOut: { get: () => signedOut, set: value => { signedOut = value; } },
      fetchImpl: async (url, options) => {
        const headers = new Headers(options.headers);
        if (cookie) headers.set('Cookie', cookie);
        const response = await fetch(url, { ...options, headers });
        for (const value of response.headers.getSetCookie()) if (value.startsWith('refreshToken=')) cookie = value.split(';')[0];
        return response;
      },
    });
    sessions.push(session); await session.restore(); await session.login({ email, password });
    const posts = createPostService(session);
    return { session, posts, comments: createCommentService(session, posts), userId };
  }

  try {
    const owner = await client('owner'); const viewer = await client('viewer');
    const post = await owner.posts.createPost({ content: `Comments integration ${marker}`, files: [], visibility: 'PUBLIC' });
    assert.equal((await viewer.comments.list(post.post_id, null)).items.length, 0);
    const roots = [];
    for (let i = 0; i < 3; i++) {
      const author = i === 1 ? viewer : owner;
      const root = await author.comments.create(post.post_id, { content: `  Bình luận ${i}  ` });
      assert.equal(root.content, `Bình luận ${i}`); assert.equal(root.author.user_id, author.userId);
      roots.push(root);
    }
    const first = await viewer.comments.list(post.post_id, null, { page: 1, limit: 2 });
    const second = await viewer.comments.list(post.post_id, null, { page: 2, limit: 2 });
    assert.equal(first.hasNext, true); assert.equal(second.hasNext, false);
    assert.equal(new Set([...first.items, ...second.items].map(item => item.comment_id)).size, 3);
    assert.equal(first.total, 3);
    console.log('PASS: real comments from two identities, trimmed text, root pagination and author fields.');

    const rootId = roots[0].comment_id;
    const replies = [];
    for (let i = 0; i < 2; i++) replies.push(await owner.comments.create(post.post_id, { content: `Trả lời ${i}`, parentId: rootId }));
    // Backend flattens reply-to-reply; UI sends the root ID directly.
    const nested = await owner.session.request(`/v1/posts/${post.post_id}/comments`, {
      auth: true, method: 'POST', body: { content: 'Trả lời một trả lời', parent_comment_id: replies[0].comment_id },
    });
    assert.equal(nested.data.parent_comment_id, rootId);
    const replyPage1 = await viewer.comments.list(post.post_id, rootId, { page: 1, limit: 2 });
    const replyPage2 = await viewer.comments.list(post.post_id, rootId, { page: 2, limit: 2 });
    assert.equal(replyPage1.hasNext, true); assert.equal(replyPage2.hasNext, false);
    const allReplies = [...replyPage1.items, ...replyPage2.items];
    assert.equal(new Set(allReplies.map(item => item.comment_id)).size, 3);
    assert.ok(new Date(allReplies[0].created_at) <= new Date(allReplies[2].created_at));
    assert.equal((await viewer.comments.list(post.post_id, null)).items.find(item => item.comment_id === rootId).replies_count, 3);
    console.log('PASS: replies paginate separately, oldest first, with a maximum of two displayed levels.');

    const boundary = await owner.comments.create(post.post_id, { content: '🙂'.repeat(2000) });
    assert.equal(Array.from(boundary.content).length, 2000);
    for (const content of ['  \n  ', 'a'.repeat(2001)]) await assert.rejects(owner.session.request(`/v1/posts/${post.post_id}/comments`, {
      auth: true, method: 'POST', body: { content },
    }), { status: 400 });
    assert.equal((await owner.posts.getPost(post.post_id)).comments_count, 7); // 4 roots + 3 replies.
    console.log('PASS: backend Unicode/empty/length validation and server total includes replies.');

    for (const visibility of ['FRIENDS', 'PRIVATE']) {
      const hidden = await owner.posts.createPost({ content: `Privacy ${marker} ${visibility}`, files: [], visibility });
      const hiddenComment = await owner.comments.create(hidden.post_id, { content: 'Chỉ người được phép xem' });
      await assert.rejects(viewer.comments.list(hidden.post_id, null), { status: 404 });
      await assert.rejects(viewer.comments.list(hidden.post_id, hiddenComment.comment_id), { status: 404 });
      await assert.rejects(viewer.comments.create(hidden.post_id, { content: 'Không được phép' }), { status: 404 });
      await assert.rejects(owner.session.request(`/v1/posts/${post.post_id}/comments`, {
        auth: true, method: 'POST', body: { content: 'Sai bài', parent_comment_id: hiddenComment.comment_id },
      }), { status: 400 });
    }
    await owner.session.request(`/v1/posts/${post.post_id}`, { auth: true, method: 'DELETE' });
    await assert.rejects(owner.comments.list(post.post_id, null), { status: 404 });
    await assert.rejects(owner.comments.create(post.post_id, { content: 'Bài đã bị xóa' }), { status: 404 });
    console.log('PASS: visibility, mismatched parent and deleted post block reads/writes as expected.');
  } finally {
    try {
      for (const session of sessions) await session.logout();
      if (accounts.length) {
        const ids = accounts.map(account => account.userId);
        // Cross-schema user_id fields lack FKs: explicitly clean only this run.
        await models.Post.destroy({ where: { user_id: { [Op.in]: ids } } });
        await models.UserNotificationSetting.destroy({ where: { user_id: { [Op.in]: ids } } });
        for (const account of accounts) assert.equal(await models.Account.destroy({ where: { account_id: account.accountId, email: account.email } }), 1);
        assert.equal(await models.Comment.count({ where: { user_id: { [Op.in]: ids } } }), 0);
        assert.equal(await models.Post.count({ where: { user_id: { [Op.in]: ids } } }), 0);
        assert.equal(await models.User.count({ where: { user_id: { [Op.in]: ids } } }), 0);
        console.log('CLEANUP: only this run’s temporary identities, posts/comments and settings were removed.');
      }
    } finally { await sequelize.close(); }
  }
}

main().catch(error => { console.error('Comments integration failed:', error.message); process.exitCode = 1; });
