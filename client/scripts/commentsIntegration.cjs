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
  const { createReactionPeopleService } = await import('../src/features/reactions/reactionPeopleService.js');
  const { createReactionPeopleStore } = await import('../src/features/reactions/reactionPeopleStore.js');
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
    let cookie = ''; let signedOut = true; let likesCacheControl = null;
    const session = createAuthSession({ baseUrl,
      signedOut: { get: () => signedOut, set: value => { signedOut = value; } },
      fetchImpl: async (url, options) => {
        const headers = new Headers(options.headers);
        if (cookie) headers.set('Cookie', cookie);
        const response = await fetch(url, { ...options, headers });
        if (options.method === 'GET' && new URL(url).pathname.endsWith('/likes')) likesCacheControl = response.headers.get('cache-control');
        for (const value of response.headers.getSetCookie()) if (value.startsWith('refreshToken=')) cookie = value.split(';')[0];
        return response;
      },
    });
    sessions.push(session); await session.restore(); await session.login({ email, password });
    const posts = createPostService(session);
    return { session, posts, comments: createCommentService(session, posts), accountId, userId, likesCacheControl: () => likesCacheControl };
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
      const stored = await models.Comment.findByPk(root.comment_id);
      assert.equal(stored.post_id, post.post_id); assert.equal(stored.user_id, author.userId);
      assert.equal(stored.content, root.content); assert.equal(stored.parent_comment_id, null);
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
    assert.equal((await models.Comment.findByPk(nested.data.comment_id)).parent_comment_id, rootId);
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

    const update = (actor, id, content) => actor.session.request(`/v1/comments/${id}`, { auth: true, method: 'PUT', body: { content } });
    const remove = (actor, id) => actor.session.request(`/v1/comments/${id}`, { auth: true, method: 'DELETE' });
    const like = (actor, id) => actor.session.request(`/v1/comments/${id}/likes`, { auth: true, method: 'POST' });
    const likers = (actor, id, query) => actor.session.request(`/v1/comments/${id}/likes`, { auth: true, query });
    assert.equal((await update(owner, rootId, '  Nội dung đã sửa  ')).data.content, 'Nội dung đã sửa');
    await assert.rejects(update(viewer, rootId, 'Không phải chủ'), { status: 403 });
    await assert.rejects(remove(viewer, rootId), { status: 403 });
    for (const content of ['', 'a'.repeat(2001)]) await assert.rejects(update(owner, rootId, content), { status: 400 });
    assert.equal((await like(viewer, rootId)).data.is_liked, true);
    assert.equal(await models.CommentLike.count({ where: { comment_id: rootId, user_id: viewer.userId } }), 1);
    const likedRoot = (await viewer.comments.list(post.post_id, null)).items.find(item => item.comment_id === rootId);
    assert.equal(likedRoot.is_liked, true); assert.equal(likedRoot.likes_count, 1);
    const detail = await viewer.session.request(`/v1/comments/${rootId}`, { auth: true });
    assert.equal(detail.data.is_liked, true); assert.equal(detail.data.likes_count, 1);
    assert.equal(detail.data.author.user_id, owner.userId);
    assert.equal((await fetch(`${baseUrl}/v1/comments/${rootId}`)).status, 401);
    assert.equal((await like(viewer, rootId)).data.likes_count, 0);
    assert.equal(await models.CommentLike.count({ where: { comment_id: rootId, user_id: viewer.userId } }), 0);
    await Promise.all(Array.from({ length: 24 }, () => like(viewer, rootId)));
    const afterConcurrentLikes = await viewer.session.request(`/v1/comments/${rootId}`, { auth: true });
    assert.equal(afterConcurrentLikes.data.likes_count, 0); assert.equal(afterConcurrentLikes.data.is_liked, false);

    assert.equal((await fetch(`${baseUrl}/v1/comments/${rootId}/likes`)).status, 401);
    await assert.rejects(likers(viewer, rootId, { page: 0 }), { status: 400 });
    await assert.rejects(likers(viewer, rootId, { limit: 51 }), { status: 400 });
    const empty = await likers(viewer, rootId);
    assert.deepEqual(empty.data, { reactions: [], reactions_count: { total: 0, LIKE: 0 } });
    assert.equal(empty.meta.total_items, 0);
    const third = await client('extra');
    for (const actor of [owner, viewer, third]) assert.equal((await like(actor, rootId)).data.is_liked, true);
    await models.CommentLike.update({ createdAt: new Date('2026-01-01T00:00:00Z') }, { where: { comment_id: rootId } });
    const storedLikes = await models.CommentLike.findAll({ where: { comment_id: rootId }, raw: true });
    assert.equal(new Set(storedLikes.map(row => row.createdAt.toISOString())).size, 1);
    const sortedLikes = storedLikes.map(row => row.like_id).sort().reverse();
    const firstLikers = await likers(viewer, rootId, { page: 1, limit: 2 });
    const moreLikers = await likers(viewer, rootId, { page: 2, limit: 2 });
    assert.equal(viewer.likesCacheControl(), 'private, no-store');
    assert.equal(firstLikers.meta.has_next, true);
    assert.equal(moreLikers.meta.has_next, false);
    for (const page of [firstLikers, moreLikers]) {
      assert.equal(page.meta.total_items, 3);
      assert.deepEqual(page.data.reactions_count, { total: 3, LIKE: 3 });
    }
    const people = [...firstLikers.data.reactions, ...moreLikers.data.reactions];
    assert.deepEqual(people.map(row => row.reaction_id), sortedLikes);
    assert.deepEqual(new Set(people.map(row => row.user.user_id)), new Set([owner.userId, viewer.userId, third.userId]));
    for (const row of people) {
      assert.equal(row.type, 'LIKE');
      assert.deepEqual(Object.keys(row.user).sort(), ['avatar_url', 'full_name', 'user_id']);
      assert.match(row.user.full_name, /^Comments test /);
    }
    const peopleStore = createReactionPeopleStore(createReactionPeopleService(viewer.session, { comment: true }), rootId, 2);
    try {
      assert.equal(await peopleStore.start(), true);
      assert.equal(await peopleStore.loadMore(), true);
      assert.deepEqual(peopleStore.getSnapshot().reactions.map(row => row.reaction_id), sortedLikes);
    } finally { peopleStore.dispose(); }
    for (const [blocker, blocked] of [[viewer, third], [third, viewer]]) {
      const block = await models.UserBlock.create({ blocker_id: blocker.userId, blocked_id: blocked.userId });
      try {
        const filtered = await likers(viewer, rootId);
        assert.deepEqual(new Set(filtered.data.reactions.map(row => row.user.user_id)), new Set([owner.userId, viewer.userId]));
        assert.deepEqual(filtered.data.reactions_count, { total: 2, LIKE: 2 });
        assert.equal(filtered.meta.total_items, 2);
      } finally { await block.destroy(); }
    }
    await models.Account.update({ is_active: false }, { where: { account_id: third.accountId, is_active: true } });
    assert.deepEqual(new Set((await likers(viewer, rootId)).data.reactions.map(row => row.user.user_id)), new Set([owner.userId, viewer.userId]));
    assert.equal((await like(viewer, rootId)).data.is_liked, false);
    const afterUnlike = await likers(viewer, rootId);
    assert.deepEqual(afterUnlike.data.reactions.map(row => row.user.user_id), [owner.userId]);
    assert.deepEqual(afterUnlike.data.reactions_count, { total: 1, LIKE: 1 });
    await like(viewer, replies[0].comment_id);
    const replyPeople = await likers(owner, replies[0].comment_id);
    assert.deepEqual(replyPeople.data.reactions.map(row => row.user.user_id), [viewer.userId]);
    assert.deepEqual(replyPeople.data.reactions_count, { total: 1, LIKE: 1 });
    console.log('PASS: comment and reply likers, auth and no-store, timestamp-tied pagination, exact user fields, unlike and both block directions and inactive account filters.');

    assert.equal((await update(owner, replies[0].comment_id, 'Trả lời đã sửa')).data.content, 'Trả lời đã sửa');
    const deletedReply = await remove(owner, replies[0].comment_id);
    assert.equal(deletedReply.data.deleted_count, 1);
    await assert.rejects(likers(owner, replies[0].comment_id), { status: 404 });
    assert.equal((await owner.comments.list(post.post_id, rootId)).total, 2);
    assert.equal((await owner.posts.getPost(post.post_id)).comments_count, 6);
    const deletedRoot = await remove(owner, rootId);
    assert.equal(deletedRoot.data.deleted_count, 3); // Root + remaining two replies.
    assert.equal(await models.Comment.count({ where: { parent_comment_id: rootId, is_deleted: false } }), 0);
    assert.equal((await owner.posts.getPost(post.post_id)).comments_count, 3);
    await assert.rejects(likers(viewer, rootId), { status: 404 });
    await assert.rejects(likers(viewer, replies[1].comment_id), { status: 404 });
    await assert.rejects(like(viewer, replies[1].comment_id), { status: 404 });
    await assert.rejects(viewer.session.request(`/v1/comments/${replies[1].comment_id}`, { auth: true }), { status: 404 });
    await assert.rejects(update(owner, rootId, 'Không khôi phục'), { status: 404 });
    await assert.rejects(owner.comments.create(post.post_id, { content: 'Gốc đã xóa', parentId: rootId }), { status: 400 });
    // Post owner can moderate another user's comment; UI milestone exposes own comments only.
    assert.equal((await remove(owner, roots[1].comment_id)).data.deleted_count, 1);
    console.log('PASS: owner edit/delete, non-owner 403, comment LIKE persistence, reply-only delete, whole-thread soft delete and exact counts.');

    // Deliberately fail after the bulk update in this process only: transaction
    // must roll back both the root and its replies, with their content retained.
    const CommentService = serverRequire('./modules/content/services/comment.service');
    const rollbackRoot = await owner.comments.create(post.post_id, { content: 'Rollback root' });
    await owner.comments.create(post.post_id, { content: 'Rollback reply', parentId: rollbackRoot.comment_id });
    models.Comment.addHook('afterBulkUpdate', 'commentIntegrationRollback', () => { throw new Error('intentional rollback'); });
    try {
      await assert.rejects(CommentService.deleteComment(rollbackRoot.comment_id, { userId: owner.userId, role: 'USER' }), /intentional rollback/);
    } finally { models.Comment.removeHook('afterBulkUpdate', 'commentIntegrationRollback'); }
    assert.equal((await owner.comments.list(post.post_id, rollbackRoot.comment_id)).total, 1);
    assert.equal((await models.Comment.findByPk(rollbackRoot.comment_id)).is_deleted, false);
    await remove(owner, rollbackRoot.comment_id);
    console.log('PASS: forced failure rolls back the entire thread deletion.');

    for (let i = 0; i < 3; i++) {
      const root = await owner.comments.create(post.post_id, { content: `Concurrent root ${i}` });
      const [created, deleted] = await Promise.allSettled([
        owner.comments.create(post.post_id, { content: 'Concurrent reply', parentId: root.comment_id }), remove(owner, root.comment_id),
      ]);
      assert.equal(deleted.status, 'fulfilled');
      if (created.status === 'fulfilled') assert.equal((await models.Comment.findByPk(created.value.comment_id)).is_deleted, true);
      else assert.ok([400, 404].includes(created.reason.status));
      assert.equal(await models.Comment.count({ where: { parent_comment_id: root.comment_id, is_deleted: false } }), 0);
    }
    console.log('PASS: concurrent create/delete leaves no live orphan replies (three real HTTP races).');

    for (const visibility of ['FRIENDS', 'PRIVATE']) {
      const hidden = await owner.posts.createPost({ content: `Privacy ${marker} ${visibility}`, files: [], visibility });
      const hiddenComment = await owner.comments.create(hidden.post_id, { content: 'Chỉ người được phép xem' });
      await assert.rejects(viewer.comments.list(hidden.post_id, null), { status: 404 });
      await assert.rejects(viewer.comments.list(hidden.post_id, hiddenComment.comment_id), { status: 404 });
      await assert.rejects(viewer.comments.create(hidden.post_id, { content: 'Không được phép' }), { status: 404 });
      await assert.rejects(update(viewer, hiddenComment.comment_id, 'Không được phép'), { status: 404 });
      await assert.rejects(remove(viewer, hiddenComment.comment_id), { status: 404 });
      await assert.rejects(like(viewer, hiddenComment.comment_id), { status: 404 });
      await assert.rejects(likers(viewer, hiddenComment.comment_id), { status: 404 });
      await assert.rejects(viewer.session.request(`/v1/comments/${hiddenComment.comment_id}`, { auth: true }), { status: 404 });
      await assert.rejects(owner.session.request(`/v1/posts/${post.post_id}/comments`, {
        auth: true, method: 'POST', body: { content: 'Sai bài', parent_comment_id: hiddenComment.comment_id },
      }), { status: 400 });
      if (visibility === 'FRIENDS') {
        const friendship = await models.Friendship.create({ user_id_1: owner.userId, user_id_2: viewer.userId });
        try {
          assert.equal((await viewer.session.request(`/v1/comments/${hiddenComment.comment_id}`, { auth: true })).data.comment_id, hiddenComment.comment_id);
          assert.equal((await like(viewer, hiddenComment.comment_id)).data.is_liked, true);
          assert.deepEqual((await likers(viewer, hiddenComment.comment_id)).data.reactions.map(row => row.user.user_id), [viewer.userId]);
          await assert.rejects(update(viewer, hiddenComment.comment_id, 'Không phải chủ'), { status: 403 });
        } finally { await friendship.destroy(); }
      }
    }
    const blockedComment = await viewer.comments.create(post.post_id, { content: 'Comment from a blocked author' });
    const replyToBlocked = await owner.comments.create(post.post_id, { content: 'Reply to a blocked thread', parentId: blockedComment.comment_id });
    const block = await models.UserBlock.create({ blocker_id: owner.userId, blocked_id: viewer.userId });
    try {
      await assert.rejects(owner.session.request(`/v1/comments/${blockedComment.comment_id}`, { auth: true }), { status: 404 });
      await assert.rejects(like(owner, blockedComment.comment_id), { status: 404 });
      await assert.rejects(likers(owner, blockedComment.comment_id), { status: 404 });
      await assert.rejects(likers(owner, replyToBlocked.comment_id), { status: 404 });
      // Post owners retain moderation rights, including blocked authors.
      assert.equal((await remove(owner, blockedComment.comment_id)).data.deleted_count, 2);
    } finally { await block.destroy(); }
    await owner.session.request(`/v1/posts/${post.post_id}`, { auth: true, method: 'DELETE' });
    await assert.rejects(owner.comments.list(post.post_id, null), { status: 404 });
    await assert.rejects(owner.comments.create(post.post_id, { content: 'Bài đã bị xóa' }), { status: 404 });
    await assert.rejects(update(owner, boundary.comment_id, 'Bài đã bị xóa'), { status: 404 });
    await assert.rejects(remove(owner, boundary.comment_id), { status: 404 });
    await assert.rejects(likers(owner, boundary.comment_id), { status: 404 });
    console.log('PASS: visibility, mismatched parent and deleted post block reads/writes as expected.');
  } finally {
    try {
      for (const session of sessions) await session.logout();
      if (accounts.length) {
        const ids = accounts.map(account => account.userId);
        // Cross-schema user_id fields lack FKs: explicitly clean only this run.
        await models.Post.destroy({ where: { user_id: { [Op.in]: ids } } });
        await models.Friendship.destroy({ where: { user_id_1: { [Op.in]: ids }, user_id_2: { [Op.in]: ids } } });
        await models.UserBlock.destroy({ where: { blocker_id: { [Op.in]: ids }, blocked_id: { [Op.in]: ids } } });
        await models.UserNotificationSetting.destroy({ where: { user_id: { [Op.in]: ids } } });
        for (const account of accounts) assert.equal(await models.Account.destroy({ where: { account_id: account.accountId, email: account.email } }), 1);
        assert.equal(await models.Comment.count({ where: { user_id: { [Op.in]: ids } } }), 0);
        assert.equal(await models.CommentLike.count({ where: { user_id: { [Op.in]: ids } } }), 0);
        assert.equal(await models.Post.count({ where: { user_id: { [Op.in]: ids } } }), 0);
        assert.equal(await models.User.count({ where: { user_id: { [Op.in]: ids } } }), 0);
        console.log('CLEANUP: only this run’s temporary identities, posts/comments and settings were removed.');
      }
    } finally { await sequelize.close(); }
  }
}

main().catch(error => { console.error('Comments integration failed:', error.message); process.exitCode = 1; });
