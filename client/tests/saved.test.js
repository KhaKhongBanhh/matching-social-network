import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createSavedService, createSavedPostsService } from '../src/features/saved/savedService.js'
import { createSavedStore } from '../src/features/saved/savedStore.js'
import { createFeedStore } from '../src/features/feed/feedStore.js'
import { safeReturnTo } from '../src/features/auth/returnTo.js'
import { postReturnPath } from '../src/services/postPath.js'

const post = (id, saved = true) => ({ post_id: id, is_saved: saved, content: id, my_reaction: 'LIKE', reactions_count: { total: 2 } })
const page = (posts, hasNext = false, cursor = null) => ({ posts, hasNext, cursor })
function deferred() { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
const service = overrides => ({ set: async (id, desired) => desired, check: async () => true, ...overrides })

test('save service sends explicit authenticated PUT/DELETE and validates response identity and state', async () => {
  const calls = [], controller = new AbortController()
  const api = createSavedService({ request: async (url, options) => {
    calls.push([url, options]); return { data: { post_id: 'abc', is_saved: options.method === 'PUT' } }
  } })
  assert.equal(await api.set('abc', true, controller.signal), true)
  assert.equal(await api.set('abc', false, controller.signal), false)
  assert.deepEqual(calls.map(([url, { method, auth, signal }]) => [url, method, auth, signal]), [
    ['/v1/posts/abc/save', 'PUT', true, controller.signal], ['/v1/posts/abc/save', 'DELETE', true, controller.signal],
  ])
  await assert.rejects(api.set('bad/id', true), { code: 'INVALID_RESPONSE' })
  await assert.rejects(api.set('abc', 'true'), { code: 'INVALID_RESPONSE' })
  for (const data of [{ post_id: 'other', is_saved: true }, { post_id: 'abc', is_saved: false }, {}]) {
    await assert.rejects(createSavedService({ request: async () => ({ data }) }).set('abc', true), { code: 'INVALID_RESPONSE' })
  }
})

test('saved list validates page and state, maps pagination and keeps return-to links inside the app', async () => {
  const calls = []
  const saved = createSavedPostsService({ request: async (url, options) => {
    calls.push([url, options]); return { data: [post('a')], meta: { current_page: options.query.page, has_next: options.query.page === 1 } }
  } })
  assert.deepEqual(await saved.getFeed(), page([post('a')], true, 2))
  assert.deepEqual(await saved.getFeed({ cursor: 2 }), page([post('a')]))
  assert.equal(calls[1][1].query.page, 2)
  assert.equal(calls[0][0], '/v1/posts/saved')
  await assert.rejects(saved.getFeed({ cursor: '2' }), { code: 'INVALID_RESPONSE' })
  for (const payload of [{ data: [post('a', false)], meta: { current_page: 1, has_next: false } },
    { data: [], meta: { current_page: 2, has_next: false } }, { data: null }]) {
    await assert.rejects(createSavedPostsService({ request: async () => payload }).getFeed(), { code: 'INVALID_RESPONSE' })
  }
  assert.equal(safeReturnTo('/saved'), '/saved')
  assert.equal(postReturnPath('/saved'), '/saved')
  assert.equal(postReturnPath('//evil.test/saved'), '/feed')
})

test('duplicate clicks share one job; uncertain write is never replayed and GET reconciles it', async () => {
  const gate = deferred(); let writes = 0, reads = 0
  const store = createSavedStore(service({ set: async () => { writes++; return gate.promise }, check: async () => { reads++; return true } }))
  store.observe([post('a', false)], 0)
  const one = store.set('a', true)
  assert.equal(one, store.set('a', false))
  assert.equal(store.getSnapshot().entries.a.busy, true)
  gate.reject(new TypeError('offline')); await one
  assert.equal(store.getSnapshot().entries.a.saved, false)
  assert.equal(store.getSnapshot().entries.a.uncertain, true)
  await store.set('a', true); assert.equal(writes, 1)
  await store.check('a'); assert.equal(reads, 1)
  assert.equal(store.getSnapshot().entries.a.saved, true)
  assert.equal(store.getSnapshot().entries.a.uncertain, false)
})

test('known rejection stays retryable, malformed success and failed check require reconciliation', async () => {
  const store = createSavedStore(service({ set: async () => { throw Object.assign(new Error('Denied'), { status: 403 }) },
    check: async () => { throw Object.assign(new Error('Offline'), { status: 503 }) } }))
  await store.set('a', true)
  assert.equal(store.getSnapshot().entries.a.uncertain, false)
  await store.check('a')
  assert.equal(store.getSnapshot().entries.a.uncertain, true)
  const malformed = createSavedStore(service({ set: async () => { throw Object.assign(new Error('bad'), { code: 'INVALID_RESPONSE', status: 200 }) } }))
  await malformed.set('a', true)
  assert.equal(malformed.getSnapshot().entries.a.uncertain, true)
})

test('late list cannot reverse save; shared state survives collection remount and never replaces LIKE or content', async () => {
  const gate = deferred(), saved = createSavedStore(service())
  const first = createFeedStore({ getFeed: async () => gate.promise }, 10, { savedStore: saved })
  const loading = first.start()
  await saved.set('a', true)
  gate.resolve(page([post('a', false)])); await loading
  assert.equal(first.getSnapshot().posts[0].is_saved, true)
  await saved.set('a', false)
  assert.equal(first.getSnapshot().posts[0].my_reaction, 'LIKE')
  assert.equal(first.getSnapshot().posts[0].content, 'a')
  first.dispose()
  const next = createFeedStore({ getFeed: async () => page([post('a', false)]) }, 10, { savedStore: saved })
  await next.start()
  assert.equal(next.getSnapshot().posts[0].is_saved, false)
  first.dispose(); next.dispose(); saved.dispose()
})

test('unsave removes saved card, invalidates offset pagination and refresh clears invalidation', async () => {
  const saved = createSavedStore(service()); let calls = 0
  const store = createFeedStore({ getFeed: async () => { calls++; return calls === 1 ? page([post('a'), post('b')], true, 2) : page([post('b')]) } }, 2, { savedStore: saved, savedOnly: true })
  await store.start()
  assert.equal(store.getSnapshot().savedChanged, false)
  await saved.set('a', false)
  assert.deepEqual(store.getSnapshot().posts.map(p => p.post_id), ['b'])
  assert.equal(store.getSnapshot().savedChanged, true)
  await store.loadMore(); assert.equal(calls, 1)
  await store.refresh()
  assert.equal(store.getSnapshot().savedChanged, false)
  assert.deepEqual(store.getSnapshot().posts.map(p => p.post_id), ['b'])
  store.dispose(); saved.dispose()
})

test('save change during a slow refresh preserves pagination warning and does not restore removed card', async () => {
  const gate = deferred(), saved = createSavedStore(service())
  const store = createFeedStore({ getFeed: async () => gate.promise }, 1, { savedStore: saved, savedOnly: true })
  const loading = store.start()
  await saved.set('a', false)
  gate.resolve(page([post('a')], true, 2)); await loading
  assert.deepEqual(store.getSnapshot().posts, [])
  assert.equal(store.getSnapshot().savedChanged, true)
  store.dispose(); saved.dispose()
})

test('404 reconciliation removes unavailable posts from every subscribed collection', async () => {
  const saved = createSavedStore(service({ check: async () => { throw Object.assign(new Error('missing'), { status: 404 }) } }))
  const stores = [false, true].map(savedOnly => createFeedStore({ getFeed: async () => page([post('a')]) }, 10, { savedStore: saved, savedOnly }))
  await Promise.all(stores.map(store => store.start()))
  await saved.check('a')
  stores.forEach(store => { assert.deepEqual(store.getSnapshot().posts, []); store.dispose() })
  saved.dispose()
})

test('losing access invalidates saved offsets until a fresh first page, without blocking the regular feed', async () => {
  for (const savedOnly of [true, false]) {
    const saved = createSavedStore(service()); let calls = 0
    const store = createFeedStore({ getFeed: async () => {
      calls++
      return calls === 1 ? page([post('a'), post('b')], true, 2) : page([post('b'), post('c')], true, 2)
    } }, 2, { savedStore: saved, savedOnly })
    await store.start()
    store.removeUnavailablePost('a')
    assert.deepEqual(store.getSnapshot().posts.map(p => p.post_id), ['b'])
    assert.equal(store.getSnapshot().savedChanged, savedOnly)
    await store.loadMore()
    assert.equal(calls, savedOnly ? 1 : 2)
    await store.refresh()
    assert.equal(store.getSnapshot().savedChanged, false)
    assert.deepEqual(store.getSnapshot().posts.map(p => p.post_id), ['b', 'c'])
    await store.loadMore()
    assert.equal(calls, savedOnly ? 3 : 4)
    store.dispose(); saved.dispose()
  }
})

test('access removal during an in-flight saved read cannot restore a card or clear the pagination warning', async () => {
  for (const mode of ['refresh', 'more']) {
    const gate = deferred(), saved = createSavedStore(service()); let calls = 0
    const store = createFeedStore({ getFeed: async () => {
      calls++
      return calls === 1 ? page([post('a'), post('b')], true, 2) : calls === 2 ? gate.promise : page([post('b'), post('c')], true, 2)
    } }, 2, { savedStore: saved, savedOnly: true, clearOnRefresh: true })
    await store.start()
    const pending = mode === 'refresh' ? store.refresh() : store.loadMore()
    store.removeUnavailablePost('a')
    gate.resolve(page([post('a'), post('c')], true, 3)); await pending
    assert.equal(store.getSnapshot().posts.some(p => p.post_id === 'a'), false)
    assert.equal(store.getSnapshot().savedChanged, true)
    await store.loadMore(); assert.equal(calls, 2)
    await store.refresh()
    assert.equal(store.getSnapshot().savedChanged, false)
    assert.deepEqual(store.getSnapshot().posts.map(p => p.post_id), ['b', 'c'])
    store.dispose(); saved.dispose()
  }
})

test('logout aborts pending request, ignores late response and new account has empty saved state; restart remains usable', async () => {
  const gate = deferred(); let signal
  const saved = createSavedStore(service({ set: async (id, desired, requestSignal) => { signal = requestSignal; return gate.promise } }))
  const writing = saved.set('a', true)
  saved.dispose(); assert.equal(signal.aborted, true)
  const before = saved.getSnapshot()
  gate.resolve(true); await writing
  assert.equal(saved.getSnapshot(), before)
  assert.equal(saved.getSnapshot().entries.a.busy, false)
  saved.start(); await saved.check('a'); assert.equal(saved.getSnapshot().entries.a.saved, true)
  assert.deepEqual(createSavedStore(service()).getSnapshot().entries, {})
  saved.dispose()
})

test('a failed saved refresh clears its old cursor so load more cannot skip the first page on recovery', async () => {
  const saved = createSavedStore(service()); let calls = 0
  const store = createFeedStore({ getFeed: async ({ cursor }) => {
    calls++
    assert.equal(cursor, null)
    if (calls === 2) throw new TypeError('offline')
    return page([post('a'), post('b')], true, 2)
  } }, 2, { savedStore: saved, savedOnly: true, clearOnRefresh: true })
  await store.start()
  assert.equal(store.getSnapshot().hasNext, true)
  await store.refresh()
  assert.equal(store.getSnapshot().status, 'error')
  assert.deepEqual(store.getSnapshot().posts, [])
  assert.equal(store.getSnapshot().hasNext, false)
  assert.equal(store.getSnapshot().cursor, null)
  await store.loadMore(); assert.equal(calls, 2)
  await store.refresh()
  assert.equal(store.getSnapshot().status, 'ready')
  assert.deepEqual(store.getSnapshot().posts.map(p => p.post_id), ['a', 'b'])
  assert.equal(store.getSnapshot().cursor, 2)
  store.dispose(); saved.dispose()
})
