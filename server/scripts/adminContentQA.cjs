const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

module.exports = async ({ base, m, profile, account, login, token }) => {
  const author = await account('post_qa', 'USER');
  const reader = await account('comment_qa', 'USER');
  const uid = (await m.User.create({ account_id: author.account_id, full_name: 'Review Author' })).user_id;
  const peer = (await m.User.create({ account_id: reader.account_id, full_name: 'Review Reader' })).user_id;
  const writer = await login(author);
  const viewer = await login(reader);
  const createdAt = new Date('2024-02-28T17:00:00Z');
  const post = await m.Post.create({ user_id: uid, visibility: 'PUBLIC', content: 'reviewneedle #ganqa', createdAt });
  const pid = post.post_id;
  const tag = await m.Hashtag.create({ name: 'ganqa', post_count: 1 });
  await m.PostHashtag.create({ post_id: pid, hashtag_id: tag.hashtag_id });
  await m.SavedPost.create({ post_id: pid, user_id: peer });
  const makeComment = async (parent = null) => (await m.Comment.create({
    post_id: pid, parent_comment_id: parent, user_id: peer, content: 'reviewtext', createdAt })).comment_id;
  const root = await makeComment();
  const reply = await makeComment(root);
  const another = await makeComment(root);
  const snippet = await m.Notification.create({ recipient_id: uid, type: 'POST_COMMENT', title: 'QA',
    body: 'reviewtext', data: { post_id: pid, comment_id: reply, parent_comment_id: root } });
  const url = '/uploads/posts/qa.png';
  const media = await m.PostMedia.create({ post_id: pid, url, type: 'IMAGE' });
  await fs.mkdir(path.join(process.env.UPLOAD_ROOT, 'posts'), { recursive: true });
  await fs.writeFile(path.join(process.env.UPLOAD_ROOT, 'posts', 'qa.png'), 'fixture');
  const permissions = (...permissions) => profile.update({ permissions });
  const grant = () => permissions('CONTENT_MODERATE', 'DASHBOARD_VIEW');
  const request = async (route, expected = 200, bearer = token, body, method = body ? 'POST' : 'GET') => {
    const res = await fetch(base.replace('/admin', '') + route, { method,
      headers: { 'Content-Type': 'application/json', ...(bearer && { Authorization: 'Bearer ' + bearer }) },
      body: JSON.stringify(body) });
    const raw = await res.text();
    if (route.startsWith('/admin')) {
      assert.match(res.headers.get('cache-control'), /private, no-store/);
      assert.doesNotMatch(raw, /password_hash|@example.invalid|auth_version|access_token|QA audit failure/);
    }
    if (expected) assert.equal(res.status, expected, method + ' ' + route + ' ' + raw.slice(0, 160));
    return { status: res.status, ...JSON.parse(raw) };
  };
  const postPath = '/posts/' + pid;
  const commentPath = '/comments/' + root;
  const replyPath = '/comments/' + reply;
  const reason = { reason: 'QA review' };
  const remove = (target, code = 201) => request('/admin' + target + '/removals', code, token, reason);
  const restore = (id, code = 200) => request('/admin/actions/' + id + '/reverse', code, token, { reason: 'QA restore' });
  const getPreview = async () => (await request('/notifications', 200, writer)).data
    .find(n => n.notification_id === snippet.notification_id).body;
  const list = async (endpoint, present) => {
    const data = (await request(endpoint, 200, viewer)).data;
    const rows = data.posts || data;
    assert.equal(rows.some(p => p.post_id === pid), present, endpoint);
  };
  const mediaCheck = async visible => {
    const original = await fetch(new URL(url, base));
    assert.equal(original.status, visible ? 200 : 404);
    await original.arrayBuffer();
    const endpoint = base + postPath + '/media/' + media.media_id;
    const reviewed = await fetch(endpoint, { headers: { Authorization: 'Bearer ' + token } });
    assert.equal(reviewed.status, 200);
    assert.equal(await reviewed.text(), 'fixture');
    assert.equal((await fetch(endpoint, { headers: { Authorization: 'Bearer ' + viewer } })).status, 403);
  };
  const totals = async () => (await request('/admin/dashboard/content')).data.groups.content.totals;
  for (const [route, body] of [['/posts'], ['/comments'], [postPath], [commentPath],
    [postPath + '/removals',reason], [commentPath + '/removals',reason]]) {
    await request('/admin' + route, 401, null, body);
    await request('/admin' + route, 403, viewer, body);
    await request('/admin' + route, 403, token, body);
  }
  await grant();
  await request('/admin/posts?from=2024-02-30&to=2024-03-01', 400);
  await request('/admin/comments?status=INVALID', 400);
  await request('/admin' + postPath + '/removals', 400, token, { reason: ' ' });
  const query = '/admin/posts?author=post_qa&q=REVIEWNEEDLE&from=2024-02-29&to=2024-02-29&status=VISIBLE';
  assert.equal((await request(query)).meta.total_items, 1);
  assert.equal((await request('/admin/comments?author=' + peer + '&q=reviewtext&limit=1&page=2')).meta.total_items, 3);
  assert.equal((await request('/admin' + postPath)).data.media[0].media_id, media.media_id);
  assert.equal((await request('/admin' + commentPath)).data.content, 'reviewtext');
  await request(postPath, 403, token, undefined, 'DELETE');
  await request(commentPath, 403, token, undefined, 'DELETE');
  await mediaCheck(true);
  const lists = ['/posts/feed', '/posts/saved', '/posts/users/' + uid, '/search/posts?q=reviewneedle', '/hashtags/ganqa/posts'];
  for (const endpoint of lists) await list(endpoint, true);
  const initial = await totals();
  assert.equal(await getPreview(), 'reviewtext');
  const hiddenReply = (await remove(replyPath)).data;
  const hiddenRoot = (await remove(commentPath)).data;
  await request('/comments/' + another, 404, viewer);
  await request(commentPath + '/replies', 404, viewer);
  assert.equal((await request('/admin/comments/' + another)).data.status, 'HIDDEN');
  assert.equal((await request(postPath, 200, viewer)).data.comments_count, 0);
  assert.equal((await totals()).comments, initial.comments - 3);
  assert.equal(await getPreview(), null);
  assert.equal((await request('/notifications/' + snippet.notification_id + '/read', 200, writer, {}, 'PUT')).data.body, null);
  await restore(hiddenRoot.action_id);
  await request(replyPath, 404, viewer);
  await request('/comments/' + another, 200, viewer);
  await restore(hiddenReply.action_id);
  assert.equal(await getPreview(), 'reviewtext');
  assert.equal((await totals()).comments, initial.comments);
  const actionsBefore = await m.ModerationAction.count();
  const notesBefore = await m.Notification.count();
  m.AdminAuditLog.addHook('beforeCreate', 'failContent', () => { throw Error('QA audit failure'); });
  try { await remove(postPath, 500); }
  finally { m.AdminAuditLog.removeHook('beforeCreate', 'failContent'); }
  assert.equal(await m.ModerationAction.count(), actionsBefore);
  assert.equal(await m.Notification.count(), notesBefore);
  assert.equal((await tag.reload()).post_count, 1);
  const race = await Promise.all([remove(postPath, null), remove(postPath, null)]);
  assert.deepEqual(race.map(x => x.status).sort(), [201,409]);
  const decision = race.find(x => x.status === 201).data;
  assert.equal((await tag.reload()).post_count, 0);
  assert.equal((await totals()).posts, initial.posts - 1);
  assert.equal((await totals()).comments, initial.comments - 3);
  assert.equal((await request(query)).meta.total_items, 0);
  assert.equal((await request('/admin' + postPath)).data.status, 'REMOVED');
  assert.equal((await request('/admin/posts?status=REMOVED')).data[0].removal_action_id, decision.action_id);
  assert.equal((await request('/admin' + commentPath)).data.status, 'HIDDEN');
  assert.equal(await getPreview(), null);
  await request(postPath, 404, writer);
  await request(postPath + '/comments', 404, viewer);
  await request(replyPath, 404, viewer);
  await request(postPath + '/comments', 404, viewer, { content: 'no' });
  await request(postPath + '/reactions', 404, viewer, { type: 'LIKE' });
  await request(postPath, 404, writer, { content: 'cannot change' }, 'PUT');
  for (const endpoint of lists) await list(endpoint, false);
  await mediaCheck(false);
  await permissions('USER_MANAGE');
  await restore(decision.action_id, 403);
  assert.ok((await request('/admin/users/' + author.account_id + '/actions')).data.some(row => row.action_id === decision.action_id));
  await grant();
  await restore(decision.action_id);
  await restore(decision.action_id, 409);
  await mediaCheck(true);
  for (const endpoint of lists) await list(endpoint, true);
  assert.equal((await tag.reload()).post_count, 1);
  assert.deepEqual(await totals(), initial);
  const audit = await m.AdminAuditLog.findAll({ where: { action_id: decision.action_id } });
  assert.deepEqual(audit.map(x => x.action).sort(), ['REMOVE','RESTORE']);
  assert.ok(!JSON.stringify(audit).includes('reviewneedle'));
  const notes = (await request('/notifications', 200, writer)).data.filter(n => n.data?.action_id === decision.action_id);
  assert.deepEqual(notes.map(n => n.data.action).sort(), ['REMOVE','RESTORE']);
  const privatePost = await m.Post.create({ user_id: uid, content: 'privateQA', visibility: 'PRIVATE' });
  const privatePath = '/posts/' + privatePost.post_id;
  const priv = await remove(privatePath);
  await restore(priv.data.action_id);
  await request(privatePath, 404, viewer);
  await request(privatePath, 200, writer);
  const edited = await request(privatePath, 200, writer, { content: 'updated' }, 'PUT');
  assert.equal(edited.data.content, 'updated');
  const regular = await request(postPath + '/comments', 201, writer, { content: 'normal comment' });
  const regularPath = '/comments/' + regular.data.comment_id;
  assert.equal((await request(regularPath, 200, writer, { content: 'edited comment' }, 'PUT')).data.content, 'edited comment');
  await request(regularPath, 200, writer, undefined, 'DELETE');
  await remove(regularPath, 404);
  const removedChild = (await remove(replyPath)).data;
  await request(replyPath, 200, viewer, undefined, 'DELETE');
  await restore(removedChild.action_id, 404);
  const second = (await remove(postPath)).data;
  await restore(decision.action_id, 409);
  await request(postPath, 200, writer, undefined, 'DELETE');
  await restore(second.action_id, 404);
  await request('/admin' + postPath, 404);
  assert.equal((await tag.reload()).post_count, 0);
  console.log('CONTENT_OK filters, media, permissions, notifications, parent and reply visibility, counts, rollback, concurrent removal, privacy and author deletion');
};
