import test from 'node:test'
import assert from 'node:assert/strict'
import { createSearchService, createSearchPostsService } from '../src/features/search/searchService.js'
import { createSearchPeopleStore } from '../src/features/search/searchPeopleStore.js'
import { searchPath, validSearchQuery } from '../src/services/searchPath.js'
import { postReturnPath } from '../src/services/postPath.js'
import { safeReturnTo } from '../src/features/auth/returnTo.js'
import { createFeedStore } from '../src/features/feed/feedStore.js'

const person = id => ({ user_id: id, full_name: id, username: id })
const page = (items = [], hasNext = false) => ({ items, hasNext })
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }

test('query validation counts Unicode and navigation preserves encoded search only', () => {
  assert.equal(validSearchQuery('  '), false)
  assert.equal(validSearchQuery('🌿'.repeat(200)), true)
  assert.equal(validSearchQuery('🌿'.repeat(201)), false)
  const path = searchPath('cà phê & ảnh', 'posts')
  assert.equal(new URLSearchParams(path.split('?')[1]).get('q'), 'cà phê & ảnh')
  assert.equal(postReturnPath(path), path); assert.equal(safeReturnTo(path), path)
  for (const unsafe of ['//evil.test/search?q=a', '/search/../evil?q=a', '/search?q=a#//evil', '/search?q=a\\b']) assert.equal(postReturnPath(unsafe), '/feed')
})

test('service uses submitted query, pagination, auth/signal and strips extra identity fields', async () => {
  const calls = [], signal = new AbortController().signal
  const service = createSearchService({ request: async (path, options) => {
    calls.push({ path, options }); return { data: [{ ...person('other'), bio: 'secret', email: 'secret', role: 'ADMIN' }], meta: { current_page: 2, per_page: 12, total_items: 13, has_next: false } }
  } }, 'viewer')
  const result = await service.list('users', '  hello  ', { page: 2, signal })
  assert.equal(calls[0].path, '/v1/search/users')
  assert.deepEqual(calls[0].options.query, { q: 'hello', page: 2, limit: 12 })
  assert.equal(calls[0].options.signal, signal); assert.equal(calls[0].options.auth, true)
  assert.deepEqual(result.items, [{ ...person('other'), avatar_url: null }])
  await assert.rejects(service.list('users', ' '), { status: 400 }); assert.equal(calls.length, 1)
})

test('service rejects wrong metadata, self and malformed posts', async () => {
  for (const [type, data, meta] of [
    ['users', [person('viewer')], { current_page: 1, per_page: 12, total_items: 1, has_next: false }],
    ['users', [person('other')], { current_page: 2, per_page: 12, total_items: 1, has_next: false }],
    ['posts', [{ post_id: '../p', user_id: 'other' }], { current_page: 1, per_page: 12, total_items: 1, has_next: false }],
  ]) {
    const service = createSearchService({ request: async () => ({ data, meta }) }, 'viewer')
    await assert.rejects(service.list(type, 'hello'), { code: 'INVALID_RESPONSE' })
  }
})

test('people store deduplicates and retries the failed page without skipping', async () => {
  let failed = false; const pages = []
  const store = createSearchPeopleStore({ list: async (type, query, { page: number }) => {
    assert.equal(type, 'users'); assert.equal(query, 'query'); pages.push(number)
    if (number === 2 && !failed) { failed = true; throw new Error('offline') }
    return number === 1 ? page([person('a')], true) : page([person('a'), person('b')])
  } }, 'query')
  await store.start(); await store.more(); await store.more()
  assert.deepEqual(pages, [1, 2, 2]); assert.equal(store.getSnapshot().items.length, 2); store.dispose()
})

test('old search response cannot publish after dispose; new query has isolated results', async () => {
  const pending = deferred(); let signal
  const old = createSearchPeopleStore({ list: (type, query, options) => { signal = options.signal; return pending.promise } }, 'old')
  const newer = createSearchPeopleStore({ list: async () => page([person('new')]) }, 'new')
  const reading = old.start(); old.dispose(); await newer.start()
  pending.resolve(page([person('old')])); await reading
  assert.equal(signal.aborted, true); assert.deepEqual(old.getSnapshot().items, [])
  assert.equal(newer.getSnapshot().items[0].user_id, 'new'); newer.dispose()
})

test('StrictMode restart and refresh reject earlier data and clear errors on retry', async () => {
  const pending = deferred(); let calls = 0
  const store = createSearchPeopleStore({ list: async () => {
    calls++; if (calls === 1) return pending.promise
    if (calls === 3) throw new Error('offline')
    return page([person('latest')])
  } }, 'query')
  const old = store.start(); store.dispose(); await store.start()
  pending.resolve(page([person('old')])); await old
  assert.equal(store.getSnapshot().items[0].user_id, 'latest')
  await store.refresh(); assert.deepEqual(store.getSnapshot().items, []); assert.equal(store.getSnapshot().status, 'error')
  await store.refresh(); assert.equal(store.getSnapshot().error, null); store.dispose()
})

test('post adapter advances pages only through feed store and keeps mutation services', async () => {
  const calls = []
  const service = createSearchPostsService({ request: async (path, options) => {
    calls.push({ path, options }); const page = options.query.page
    return { data: [{ post_id: `p${page}`, user_id: 'author' }], meta: { current_page: page, per_page: 1, total_items: 2, has_next: page === 1 } }
  } }, 'viewer', 'keyword')
  const store = createFeedStore(service, 1, { clearOnRefresh: true })
  await store.start(); await store.loadMore()
  assert.deepEqual(store.getSnapshot().posts.map(p => p.post_id), ['p1', 'p2'])
  assert.equal(calls[1].options.query.q, 'keyword'); assert.equal(typeof service.toggleLike, 'function'); store.dispose()
})
