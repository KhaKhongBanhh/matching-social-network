import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { createCommentStore, displayedComments } from '../src/features/comments/commentStore.js'
import { createCommentDrafts } from '../src/features/comments/commentDrafts.js'
import { createCommentService } from '../src/features/comments/commentService.js'
import { ApiError } from '../src/services/apiClient.js'

const item = (id = 'a', parent = null, changes = {}) => ({ comment_id: id, parent_comment_id: parent, post_id: 'p',
  content: id, user_id: 'u', is_liked: false, likes_count: 0, replies_count: 1, ...changes })
const page = (items = [item()]) => ({ items, nextPage: 2, hasNext: false, total: items.length })
const service = (overrides = {}) => ({ list: async (_, key) => page(key ? [item('r', key)] : [item()]),
  create: async () => item('new'), update: async (_, comment, content) => ({ ...comment, content }),
  remove: async comment => ({ comment_id: comment.comment_id, deleted_count: 1 }),
  toggleLike: async () => ({ is_liked: true, likes_count: 5 }),
  get: async (_, comment) => ({ ...comment, is_liked: true, likes_count: 5 }), getPost: async () => ({ comments_count: 3 }), ...overrides })
function deferred() { let resolve; let reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
async function opened(overrides = {}, callbacks = {}) {
  const store = createCommentStore(service(overrides), 'p', callbacks); store.toggle(); await setImmediate(); return store
}

test('edit updates only the confirmed root/reply, retaining other content and page position', async () => {
  const store = await opened()
  store.toggleReplies('a'); await setImmediate()
  await store.update(item('r', 'a'), 'updated reply')
  assert.equal(store.getSnapshot().replies.a.items[0].content, 'updated reply')
  assert.equal(store.getSnapshot().roots.items[0].content, 'a')
  assert.equal(store.getSnapshot().replies.a.open, true)
})

test('double click shares one mutation; conflicting action/create is refused while it is pending', async () => {
  const gate = deferred(); let writes = 0
  const store = await opened({ toggleLike: async () => { writes++; return gate.promise } })
  const first = store.toggleLike(item()); assert.equal(first, store.toggleLike(item()))
  await assert.rejects(store.remove(item()), { code: 'BUSY' })
  await assert.rejects(store.send({ content: 'another' }), { code: 'BUSY' })
  gate.resolve({ is_liked: true, likes_count: 8 }); await first
  assert.equal(writes, 1); assert.equal(store.getSnapshot().roots.items[0].likes_count, 8)
  assert.equal(store.getSnapshot().action, null)
})

test('an old load-more/refresh cannot undo an edit or LIKE even if transport ignores abort', async () => {
  const old = deferred(); let reads = 0
  const store = await opened({ list: async () => ++reads === 1 ? page() : old.promise })
  const reading = store.retry()
  await store.update(item(), 'new text')
  old.resolve(page()); await reading
  assert.equal(store.getSnapshot().roots.items[0].content, 'new text')
  assert.equal(store.getSnapshot().roots.status, 'ready')
})

test('unknown mutation result locks edit/delete/LIKE until a single safe read succeeds', async () => {
  let writes = 0; let reads = 0
  const store = await opened({ toggleLike: async () => { writes++; throw new ApiError('timeout', { code: 'TIMEOUT' }) },
    get: async (_, comment) => { reads++; return { ...comment, is_liked: true, likes_count: 2 } } })
  await assert.rejects(store.toggleLike(item()), { code: 'TIMEOUT' })
  await assert.rejects(store.toggleLike(item()), { code: 'RECONCILE_REQUIRED' })
  await assert.rejects(store.update(item(), 'text'), { code: 'RECONCILE_REQUIRED' })
  await store.recover(item())
  assert.equal(reads, 1); assert.equal(writes, 1)
  assert.equal(store.getSnapshot().uncertainItems.a, false)
  assert.equal(store.getSnapshot().roots.items[0].is_liked, true)
})

test('failed reconciliation stays locked; HTTP 403 and retry-required do not mark a fresh mutation ambiguous', async () => {
  const store = await opened({ toggleLike: async () => { throw new ApiError('denied', { status: 403 }) },
    get: async () => { throw new ApiError('offline', { code: 'NETWORK_ERROR' }) } })
  await assert.rejects(store.toggleLike(item()), { status: 403 })
  assert.equal(store.getSnapshot().uncertainItems.a, false)
  await assert.rejects(store.recover(item()), { code: 'NETWORK_ERROR' })
  assert.equal(store.getSnapshot().uncertainItems.a, true)
  const retry = await opened({ update: async () => { throw new ApiError('retry', { code: 'RETRY_REQUIRED' }) } })
  await assert.rejects(retry.update(item(), 'text'), { code: 'RETRY_REQUIRED' })
  assert.equal(retry.getSnapshot().uncertainItems.a, false)
})

test('root deletion drops its entire loaded thread and fetches the authoritative total, not minus one', async () => {
  let removed = false; const counts = []
  const store = await opened({ list: async (_, key) => page(removed ? [] : key ? [item('r', key)] : [item()]),
    remove: async () => { removed = true; return { comment_id: 'a', deleted_count: 7 } },
    getPost: async () => ({ comments_count: removed ? 4 : 11 }) }, { onCount: (_, count) => counts.push(count) })
  store.toggleReplies('a'); await setImmediate()
  await store.remove(item()); await setImmediate()
  assert.equal(displayedComments(store.getSnapshot().roots).length, 0)
  assert.equal(store.getSnapshot().replies.a, undefined)
  assert.deepEqual(counts, [11, 4])
})

test('reply deletion preserves its root/siblings and refreshes replies_count from the server', async () => {
  let removed = false
  const store = await opened({ list: async (_, key) => key
    ? page(removed ? [item('s', key)] : [item('r', key), item('s', key)])
    : page([item('a', null, { replies_count: removed ? 1 : 2 })]),
  remove: async () => { removed = true; return { comment_id: 'r', deleted_count: 1 } } })
  store.toggleReplies('a'); await setImmediate()
  await store.remove(item('r', 'a')); await setImmediate()
  assert.deepEqual(store.getSnapshot().replies.a.items.map(value => value.comment_id), ['s'])
  assert.equal(store.getSnapshot().roots.items[0].replies_count, 1)
})

test('confirmed edit/delete/LIKE cannot publish into a disposed account view', async () => {
  for (const type of ['update', 'remove', 'toggleLike']) {
    const gate = deferred(); const store = await opened({ [type]: async () => gate.promise })
    const pending = assert.rejects(store[type](item(), 'text'), { name: 'AbortError' })
    store.dispose(); gate.resolve({ ...item(), content: 'late', deleted_count: 1, is_liked: true, likes_count: 1 }); await pending
    assert.equal(store.getSnapshot().roots.items[0].content, 'a')
    assert.equal(store.getSnapshot().roots.items[0].is_liked, false)
  }
})

test('GET 404 during reconciliation removes stale content; post 404 also removes its feed card', async () => {
  const removed = []
  const store = await opened({ get: async () => { throw new ApiError('gone', { status: 404 }) },
    getPost: async () => ({ comments_count: 1 }), list: async () => page([]) }, { onUnavailable: id => removed.push(id) })
  await store.recover(item()); await setImmediate()
  assert.equal(displayedComments(store.getSnapshot().roots).length, 0); assert.deepEqual(removed, [])
  let postReads = 0
  const missingPost = await opened({ get: async () => { throw new ApiError('gone', { status: 404 }) },
    getPost: async () => { if (++postReads > 1) throw new ApiError('post gone', { status: 404 }); return { comments_count: 1 } } }, { onUnavailable: id => removed.push(id) })
  await missingPost.recover(item()); await setImmediate(); assert.ok(removed.includes('p'))
})

test('edit drafts survive failed writes/navigation and are isolated from the new-comment composer', async () => {
  const registry = createCommentDrafts(); const draft = registry.forPost('u', 'p')
  draft.startEdit(item()); draft.edit('a', 'unsaved'); draft.set({ content: 'new comment' })
  const store = await opened({ update: async () => { throw new ApiError('offline', { code: 'NETWORK_ERROR' }) } })
  await assert.rejects(store.update(item(), draft.getSnapshot().edits.a))
  registry.observeSession({ status: 'error' }); draft.startEdit(item())
  assert.equal(draft.getSnapshot().edits.a, 'unsaved')
  draft.clearComposer(); assert.equal(draft.getSnapshot().edits.a, 'unsaved')
  draft.discardEdit('a'); assert.equal(draft.getSnapshot().edits.a, undefined)
  draft.startEdit(item()); registry.observeSession({ status: 'signing-out' })
  assert.deepEqual(draft.getSnapshot().edits, {})
})

test('service uses exact endpoints, validates new contracts and never sends an invalid edit', async () => {
  const calls = []; let response = { data: item() }
  const api = { request: async (path, options) => { calls.push([path, options]); return response } }
  const comments = createCommentService(api, {})
  await comments.get('p', item()); assert.equal(calls[0][0], '/v1/comments/a')
  await comments.update('p', item(), ' trimmed '); assert.equal(calls[1][1].method, 'PUT'); assert.deepEqual(calls[1][1].body, { content: 'trimmed' })
  const before = calls.length; await assert.rejects(comments.update('p', item(), '  ')); assert.equal(calls.length, before)
  response = { data: { comment_id: 'a', deleted_count: 3 } }; await comments.remove(item()); assert.equal(calls.at(-1)[1].method, 'DELETE')
  response = { data: { comment_id: 'a', is_liked: true, likes_count: 9 } }; await comments.toggleLike(item())
  assert.equal(calls.at(-1)[0], '/v1/comments/a/likes'); assert.equal(calls.at(-1)[1].method, 'POST')
  for (const payload of [{ ...item(), comment_id: 'other' }, { ...item(), post_id: 'other' }, { ...item(), is_liked: undefined }]) {
    response = { data: payload }; await assert.rejects(comments.get('p', item()), { code: 'INVALID_RESPONSE' })
  }
  response = { data: { comment_id: 'a', is_liked: true, likes_count: -1 } }
  await assert.rejects(comments.toggleLike(item()), { code: 'INVALID_RESPONSE' })
})
