import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { createCommentStore, displayedComments } from '../src/features/comments/commentStore.js'
import { createCommentService } from '../src/features/comments/commentService.js'
import { createCommentDrafts } from '../src/features/comments/commentDrafts.js'
import { validateComment, commentLength } from '../src/features/comments/commentValidation.js'
import { createFeedStore } from '../src/features/feed/feedStore.js'
import { ApiError } from '../src/services/apiClient.js'

const comment = (id, parent = null) => ({ comment_id: id, post_id: 'p', content: id, parent_comment_id: parent, replies_count: 0 })
const page = (items = [], hasNext = false, nextPage = 2) => ({ items, hasNext, nextPage, total: items.length })
const service = (overrides = {}) => ({ list: async () => page([comment('a')]),
  create: async (_, { parentId }) => comment('new', parentId), getPost: async () => ({ comments_count: 7 }), ...overrides })
function deferred() { let resolve; let reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }

test('comments are lazy; collapse/reopen reuses data and count comes from post, not root total', async () => {
  let reads = 0; const counts = []
  const store = createCommentStore(service({ list: async () => { reads += 1; return page([comment('a')]) } }), 'p', { onCount: (_, count) => counts.push(count) })
  store.activate(); await setImmediate(); assert.equal(reads, 0)
  store.toggle(); await setImmediate()
  assert.equal(store.getSnapshot().roots.items.length, 1)
  assert.deepEqual(counts, [7])
  store.toggle(); store.toggle(); await setImmediate()
  assert.equal(reads, 1)
})

test('root pagination uses page numbers, deduplicates requests/IDs and retains cursor on failure', async () => {
  const gate = deferred(); const pages = []; let fail = true
  const store = createCommentStore(service({ list: async (_, parent, { page: number }) => {
    assert.equal(parent, null); pages.push(number)
    if (number === 1) return page([comment('b'), comment('a')], true)
    if (fail) return gate.promise
    return page([comment('a'), comment('older')])
  } }), 'p')
  store.toggle(); await setImmediate()
  const first = store.loadMore(); assert.equal(first, store.loadMore())
  gate.reject(new Error('offline')); await first
  assert.equal(store.getSnapshot().roots.nextPage, 2)
  assert.equal(store.getSnapshot().roots.items.length, 2)
  assert.equal(store.getSnapshot().roots.moreError.message, 'offline')
  fail = false; await store.loadMore()
  assert.deepEqual(pages, [1, 2, 2])
  assert.deepEqual(displayedComments(store.getSnapshot().roots).map(item => item.comment_id), ['b', 'a', 'older'])
})

test('replies load separately on demand and preserve oldest-first API order', async () => {
  const calls = []
  const store = createCommentStore(service({ list: async (_, key, { page: number }) => {
    calls.push([key, number]); return key ? page([comment('r1', key), comment('r2', key)]) : page([comment('a')])
  } }), 'p')
  store.toggle(); await setImmediate()
  assert.equal(store.getSnapshot().replies.a, undefined)
  store.toggleReplies('a'); await setImmediate()
  store.toggleReplies('a'); store.toggleReplies('a'); await setImmediate()
  assert.deepEqual(calls, [[null, 1], ['a', 1]])
  assert.deepEqual(displayedComments(store.getSnapshot().replies.a, true).map(item => item.comment_id), ['r1', 'r2'])
})

test('double send is one POST; a slower pre-write read cannot erase a confirmed comment', async () => {
  const old = deferred(); const create = deferred(); let reads = 0; let writes = 0
  const store = createCommentStore(service({ list: async () => ++reads === 1 ? old.promise : page([comment('a')]),
    create: async () => { writes += 1; return create.promise } }), 'p')
  store.toggle()
  const sending = store.send({ content: 'new' }); assert.equal(sending, store.send({ content: 'new' }))
  create.resolve(comment('new')); await sending; await setImmediate()
  old.resolve(page([comment('stale')])); await setImmediate()
  assert.equal(writes, 1)
  assert.deepEqual(displayedComments(store.getSnapshot().roots).map(item => item.comment_id), ['new', 'a'])
})

test('own insertion resets offset pages; confirmed reply stays visible outside unloaded pages', async () => {
  const pages = []
  const store = createCommentStore(service({ list: async (_, key, { page: number }) => {
    pages.push([key, number])
    return key ? (number === 1 ? page([comment('r1', key)], true) : page([comment('new', key)])) : page([comment('a')])
  } }), 'p')
  store.toggle(); await setImmediate(); store.toggleReplies('a'); await setImmediate()
  await store.send({ content: 'new reply', parentId: 'a' }); await setImmediate()
  const list = store.getSnapshot().replies.a
  assert.equal(list.hasNext, true); assert.equal(list.nextPage, 2)
  assert.equal(list.confirmed[0].comment_id, 'new')
  await store.loadMore('a')
  assert.equal(store.getSnapshot().replies.a.confirmed.length, 0)
  assert.deepEqual(displayedComments(store.getSnapshot().replies.a, true).map(item => item.comment_id), ['r1', 'new'])
  assert.deepEqual(pages.filter(([key]) => key === 'a').map(([, number]) => number), [1, 1, 2])
})

test('confirmed root is not duplicated when refreshed page contains it', async () => {
  const store = createCommentStore(service({ list: async () => page([comment('new'), comment('a')]) }), 'p')
  store.toggle(); await setImmediate(); await store.send({ content: 'new' }); await setImmediate()
  assert.equal(store.getSnapshot().roots.confirmed.length, 0)
  assert.deepEqual(displayedComments(store.getSnapshot().roots).map(item => item.comment_id), ['new', 'a'])
})

test('failed send retains text/reply target; network ambiguity never automatically replays POST', async () => {
  const draft = createCommentDrafts().forPost('u', 'p')
  draft.set({ content: 'Giữ bản nháp', replyTo: { parentId: 'a', name: 'An' } })
  let writes = 0
  const store = createCommentStore(service({ create: async () => { writes += 1; throw new ApiError('timeout', { code: 'TIMEOUT' }) } }), 'p')
  await assert.rejects(store.send({ content: draft.getSnapshot().content, parentId: 'a' }), { code: 'TIMEOUT' })
  await store.refresh()
  assert.equal(writes, 1); assert.equal(store.getSnapshot().uncertain, true)
  assert.equal(draft.getSnapshot().content, 'Giữ bản nháp'); assert.equal(draft.getSnapshot().replyTo.parentId, 'a')
})

test('a refreshed session requiring explicit retry is not reported as uncertain creation', async () => {
  const store = createCommentStore(service({ create: async () => { throw new ApiError('retry', { code: 'RETRY_REQUIRED' }) } }), 'p')
  await assert.rejects(store.send({ content: 'x' }), { code: 'RETRY_REQUIRED' })
  assert.equal(store.getSnapshot().uncertain, false)
})

test('count sync failure cannot turn a confirmed creation into failed POST or increment a guessed count', async () => {
  const counts = []
  const store = createCommentStore(service({ getPost: async () => { throw new Error('offline') } }), 'p', { onCount: (_, count) => counts.push(count) })
  const created = await store.send({ content: 'x' }); await setImmediate()
  assert.equal(created.comment_id, 'new'); assert.equal(store.getSnapshot().sendError, null)
  assert.equal(store.getSnapshot().countError.message, 'offline'); assert.deepEqual(counts, [])
})

test('missing post removes the card; missing reply parent only errors its thread', async () => {
  const removed = []
  const store = createCommentStore(service({ list: async (_, key) => {
    if (key) throw new ApiError('parent gone', { status: 404 })
    return page([comment('a')])
  } }), 'p', { onUnavailable: id => removed.push(id) })
  store.toggle(); await setImmediate(); store.toggleReplies('a'); await setImmediate()
  assert.equal(store.getSnapshot().replies.a.error.status, 404); assert.deepEqual(removed, [])
  const missing = createCommentStore(service({ list: async () => { throw new ApiError('post gone', { status: 404 }) } }), 'p', { onUnavailable: id => removed.push(id) })
  missing.toggle(); await setImmediate(); assert.deepEqual(removed, ['p'])
})

test('older count responses and disposed requests cannot overwrite a newer view', async () => {
  const old = deferred(); let countReads = 0; const counts = []
  const store = createCommentStore(service({ getPost: async () => ++countReads === 1 ? old.promise : { comments_count: 9 } }), 'p', { onCount: (_, count) => counts.push(count) })
  const pending = store.syncCount(); await store.syncCount(); old.resolve({ comments_count: 2 }); await pending
  assert.deepEqual(counts, [9])
  const read = deferred()
  const disposed = createCommentStore(service({ list: async () => read.promise }), 'p')
  disposed.toggle(); disposed.dispose(); read.resolve(page([comment('private')])); await setImmediate()
  assert.equal(disposed.getSnapshot().roots.items.length, 0)
})

test('StrictMode dispose/activate restarts an open aborted read and ignores its late response', async () => {
  const old = deferred(); let reads = 0
  const store = createCommentStore(service({ list: async () => ++reads === 1 ? old.promise : page([comment('fresh')]) }), 'p')
  store.toggle(); store.dispose(); store.activate(); await setImmediate()
  old.resolve(page([comment('old')])); await setImmediate()
  assert.equal(store.getSnapshot().roots.items[0].comment_id, 'fresh')
})

test('late successful POST after unmount does not clear a draft or publish private content/counts', async () => {
  const gate = deferred(); let counts = 0
  const store = createCommentStore(service({ create: async () => gate.promise }), 'p', { onCount: () => counts++ })
  const pending = assert.rejects(store.send({ content: 'x' }), { name: 'AbortError' })
  store.dispose(); gate.resolve(comment('late')); await pending
  assert.equal(store.getSnapshot().roots.confirmed.length, 0); assert.equal(counts, 0)
})

test('drafts are isolated by post/user; temporary auth errors keep them; explicit session end clears all', () => {
  const drafts = createCommentDrafts(); const a = drafts.forPost('u1', 'p1')
  a.set({ content: 'Riêng tư', replyTo: { parentId: 'a', name: 'An' } })
  assert.equal(drafts.forPost('u2', 'p1').getSnapshot().content, '')
  assert.equal(drafts.forPost('u1', 'p2').getSnapshot().content, '')
  drafts.observeSession({ status: 'error' }); assert.equal(drafts.forPost('u1', 'p1'), a)
  drafts.observeSession({ status: 'guest' }); assert.equal(a.getSnapshot().content, '')
  assert.equal(drafts.forPost('u1', 'p1').getSnapshot().replyTo, null)
})

test('comment validation trims whitespace and counts Unicode code points at the real backend limit', () => {
  assert.ok(validateComment(' \n ')); assert.equal(validateComment(' hello '), null)
  assert.equal(commentLength(' 🙂 '), 1)
  assert.equal(validateComment(` ${'🙂'.repeat(2000)} `), null)
  assert.ok(validateComment('a'.repeat(2001)))
})

test('service preserves page metadata and sends only trimmed text with the root parent ID', async () => {
  const calls = []
  const api = { request: async (path, options) => {
    calls.push([path, options])
    return options.method ? { data: comment('new', options.body.parent_comment_id || null) }
      : { data: [comment('r', 'a')], meta: { current_page: 2, per_page: 10, has_next: false, total_items: 11 } }
  } }
  const comments = createCommentService(api, { getPost: async () => ({ comments_count: 0 }) })
  await comments.create('p', { content: ' hello ', parentId: 'a' })
  assert.deepEqual(calls[0], ['/v1/posts/p/comments', { method: 'POST', auth: true, signal: undefined, body: { content: 'hello', parent_comment_id: 'a' } }])
  const result = await comments.list('p', 'a', { page: 2 })
  assert.equal(result.nextPage, 3); assert.equal(result.total, 11)
  assert.equal(calls[1][0], '/v1/comments/a/replies')
  assert.deepEqual(calls[1][1].query, { page: 2, limit: 10 })
})

test('service rejects mixed post/parent, invalid pagination and invalid confirmed response', async () => {
  const meta = { current_page: 1, per_page: 10, has_next: false, total_items: 1 }
  for (const payload of [{ data: [comment('wrong', 'other')], meta },
    { data: [comment('wrong')], meta: { ...meta, current_page: 2 } },
    { data: [], meta: { ...meta, has_next: true } }]) {
    const comments = createCommentService({ request: async () => payload }, {})
    await assert.rejects(comments.list('p', null), { code: 'INVALID_RESPONSE' })
  }
  const comments = createCommentService({ request: async () => ({ data: comment('wrong', 'other') }) }, {})
  await assert.rejects(comments.create('p', { content: 'hello' }), { code: 'INVALID_RESPONSE' })
})

test('count callback during a slow feed refresh survives it; reaction reconciliation only updates reactions', async () => {
  const gate = deferred(); const reaction = deferred(); let reads = 0
  const feed = createFeedStore({ getFeed: async () => ++reads === 1
    ? { posts: [{ post_id: 'p', comments_count: 0 }], hasNext: false, cursor: null } : gate.promise,
  getPost: async () => reaction.promise })
  await feed.start(); const refresh = feed.refresh(); feed.setCommentCount('p', 12)
  gate.resolve({ posts: [{ post_id: 'p', comments_count: 0 }], hasNext: false, cursor: null }); await refresh
  assert.equal(feed.getSnapshot().posts[0].comments_count, 12)
  const reconcile = feed.reconcilePost('p'); feed.setCommentCount('p', 13)
  reaction.resolve({ comments_count: 1, my_reaction: 'LIKE', reactions_count: { total: 2 } }); await reconcile
  assert.equal(feed.getSnapshot().posts[0].comments_count, 13)
  assert.equal(feed.getSnapshot().posts[0].my_reaction, 'LIKE')
})

test('post access revoked while feed is loading cannot reappear from that stale response', async () => {
  const gate = deferred(); let reads = 0
  const feed = createFeedStore({ getFeed: async () => ++reads === 1
    ? { posts: [{ post_id: 'p' }], hasNext: false, cursor: null } : gate.promise })
  await feed.start(); const refresh = feed.refresh()
  feed.removeUnavailablePost('p')
  gate.resolve({ posts: [{ post_id: 'p' }, { post_id: 'other' }], hasNext: false, cursor: null }); await refresh
  assert.deepEqual(feed.getSnapshot().posts.map(item => item.post_id), ['other'])
})
