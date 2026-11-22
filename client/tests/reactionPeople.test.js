import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createReactionPeopleService, reactionCounts } from '../src/features/reactions/reactionPeopleService.js'
import { createReactionPeopleStore, mergeReactionPeople } from '../src/features/reactions/reactionPeopleStore.js'
import { REACTIONS } from '../src/features/feed/reactions.js'

const row = (id, type = 'LIKE') => ({ reaction_id: `rx-${id}`, type, user: { user_id: id, full_name: `Bạn ${id}`, avatar_url: null } })
const counts = (changes = {}) => ({ total: 0, ...Object.fromEntries(REACTIONS.map(item => [item.type, 0])), ...changes })
const result = (reactions = [], changes = {}) => ({ reactions, counts: counts({ total: reactions.length, LIKE: reactions.length }), page: 1, hasNext: false, total: reactions.length, ...changes })
const payload = (reactions = [], changes = {}) => ({ data: { reactions, reactions_count: { total: reactions.length, LIKE: reactions.length } },
  meta: { current_page: 1, per_page: 20, total_items: reactions.length, total_pages: reactions.length ? 1 : 0, has_next: false, has_prev: false }, ...changes })
const deferred = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }

test('all reaction filters use an authenticated read, preserve cancellation and expose only user-card fields', async () => {
  const calls = [], signal = new AbortController().signal
  const service = createReactionPeopleService({ request: async (path, options) => {
    calls.push({ path, options })
    const type = options.query.type || 'LIKE'
    return payload([{ ...row('người-1', type), user: { ...row('người-1').user, email: 'not-for-card@example.test' } }], {
      data: { reactions: [{ ...row('người-1', type), user: { ...row('người-1').user, email: 'not-for-card@example.test' } }], reactions_count: { total: 1, [type]: 1 } },
    })
  } })
  for (const type of [null, ...REACTIONS.map(item => item.type)]) {
    const value = await service.getReactions('bài-1', { type, signal })
    assert.equal(value.reactions[0].type, type || 'LIKE')
    assert.equal(value.reactions[0].user.email, undefined)
    assert.equal(value.counts.total, 1); assert.equal(Object.keys(value.counts).length, 7)
  }
  assert.ok(calls.every(call => call.path === '/v1/posts/b%C3%A0i-1/reactions' && call.options.auth === true
    && call.options.query.page === 1 && call.options.query.limit === 20 && call.options.signal === signal && !call.options.method))
})

test('unsafe post IDs, unsupported filters and invalid page/limit never issue a request', async () => {
  let calls = 0
  const service = createReactionPeopleService({ request: async () => { calls++; return payload() } })
  for (const [id, options] of [['../private', {}], ['a', { type: 'INVALID' }], ['a', { page: 0 }], ['a', { page: 1.5 }], ['a', { limit: 51 }], ['a', { limit: 0 }]]) {
    await assert.rejects(service.getReactions(id, options), { code: 'INVALID_FILTER' })
  }
  assert.equal(calls, 0)
})

test('malformed counts, users, filter results and pagination fail before a list is displayed', async () => {
  let response = payload([row('a')])
  const service = createReactionPeopleService({ request: async () => response })
  const valid = payload([row('a')])
  for (const invalid of [null, {}, { ...valid, data: { ...valid.data, reactions_count: { total: 2, LIKE: 1 } } },
    { ...valid, data: { ...valid.data, reactions_count: { total: 1, LIKE: '1' } } },
    { ...valid, data: { ...valid.data, reactions: [null] } },
    { ...valid, data: { ...valid.data, reactions: [row('../bad')] } },
    { ...valid, data: { ...valid.data, reactions: [{ ...row('a'), user: null }] } },
    { ...valid, data: { ...valid.data, reactions: [row('a', 'INVALID')] } },
    { ...valid, meta: { ...valid.meta, current_page: 2 } },
    { ...valid, meta: { ...valid.meta, has_next: true } },
    { ...valid, meta: { ...valid.meta, total_items: -1 } },
    { ...valid, meta: { ...valid.meta, per_page: 50 } }]) {
    response = invalid
    await assert.rejects(service.getReactions('a'), { code: 'INVALID_RESPONSE' })
  }
  response = valid
  await assert.rejects(service.getReactions('a', { type: 'LOVE' }), { code: 'INVALID_RESPONSE' })
  assert.deepEqual(reactionCounts({ total: 0 }), counts())
  assert.throws(() => reactionCounts({ total: 0, LOVE: null }), { code: 'INVALID_RESPONSE' })
  assert.throws(() => reactionCounts({ total: 0, LIKE: -1 }), { code: 'INVALID_RESPONSE' })
})

test('opening waits for a fresh read; pagination deduplicates people and only one load-more is sent', async () => {
  const first = deferred(), more = deferred(), calls = []
  const store = createReactionPeopleStore({ getReactions: (_id, options) => { calls.push(options); return options.page === 1 ? first.promise : more.promise } }, 'post')
  const opening = store.start()
  assert.equal(store.getSnapshot().status, 'loading'); assert.deepEqual(store.getSnapshot().reactions, [])
  first.resolve(result([row('a'), row('b')], { hasNext: true, total: 3 })); await opening
  const next = store.loadMore()
  assert.equal(store.loadMore(), next); assert.equal(store.getSnapshot().loadingMore, true)
  more.resolve(result([row('b'), row('c')], { page: 2, total: 3 })); await next
  assert.deepEqual(store.getSnapshot().reactions.map(item => item.user.user_id), ['a', 'b', 'c'])
  assert.equal(store.getSnapshot().hasNext, false); assert.equal(calls.length, 2)
  await store.loadMore(); assert.equal(calls.length, 2)
  store.dispose()
})

test('a fast filter switch clears old people, aborts old reads and ignores late responses', async () => {
  const old = deferred(), love = deferred(), calls = []
  const store = createReactionPeopleStore({ getReactions: (_id, options) => {
    calls.push(options); return options.type === 'LOVE' ? love.promise : old.promise
  } }, 'post')
  const opening = store.start(), changed = store.selectType('LOVE')
  assert.equal(calls[0].signal.aborted, true)
  assert.equal(store.getSnapshot().type, 'LOVE'); assert.deepEqual(store.getSnapshot().reactions, [])
  love.resolve(result([row('b', 'LOVE')], { counts: counts({ total: 1, LOVE: 1 }) })); await changed
  old.resolve(result([row('old')])); await opening
  assert.deepEqual(store.getSnapshot().reactions.map(item => item.user.user_id), ['b'])
  assert.equal(store.getSnapshot().counts.LOVE, 1)
  store.dispose()
})

test('changing filter while loading more never appends the previous filter or page', async () => {
  const pending = deferred(), signals = []
  const store = createReactionPeopleStore({ getReactions: async (_id, options) => {
    signals.push(options)
    if (options.type === 'SAD') return result([], { counts: counts({ total: 1, LIKE: 1 }) })
    return options.page === 1 ? result([row('a')], { hasNext: true, total: 2 }) : pending.promise
  } }, 'post', 1)
  await store.start(); const more = store.loadMore(); await store.selectType('SAD')
  assert.equal(signals[1].signal.aborted, true); assert.equal(signals[2].page, 1)
  pending.resolve(result([row('b')], { page: 2 })); await more
  assert.equal(store.getSnapshot().type, 'SAD'); assert.deepEqual(store.getSnapshot().reactions, [])
  assert.equal(store.getSnapshot().status, 'ready')
  store.dispose()
})

test('load-more failure preserves the loaded page and retries that exact next page', async () => {
  const calls = []; let failed = false
  const store = createReactionPeopleStore({ getReactions: async (_id, options) => {
    calls.push(options.page)
    if (options.page === 1) return result([row('a')], { hasNext: true, total: 2 })
    if (!failed) { failed = true; throw new Error('Network unavailable') }
    return result([row('b')], { page: 2, total: 2 })
  } }, 'post', 1)
  await store.start(); await store.loadMore()
  assert.equal(store.getSnapshot().page, 1); assert.equal(store.getSnapshot().reactions.length, 1)
  assert.ok(store.getSnapshot().moreError)
  await store.loadMore()
  assert.deepEqual(calls, [1, 2, 2]); assert.equal(store.getSnapshot().reactions.length, 2)
  assert.equal(store.getSnapshot().moreError, null)
  store.dispose()
})

test('a post disappearing or losing permission clears names/counts even after earlier successful pages', async () => {
  for (const status of [401, 403, 404]) {
    const store = createReactionPeopleStore({ getReactions: async (_id, options) => {
      if (options.page === 1) return result([row('a')], { hasNext: true, total: 2 })
      throw Object.assign(new Error('Unavailable'), { status })
    } }, 'post', 1)
    await store.start(); await store.loadMore()
    assert.equal(store.getSnapshot().status, 'unavailable'); assert.deepEqual(store.getSnapshot().reactions, [])
    assert.equal(store.getSnapshot().counts, null); assert.equal(store.getSnapshot().hasNext, false)
    store.dispose()
  }
})

test('refresh cancels a pending page, starts at page one and removes stale rows on network failure', async () => {
  const pending = deferred(); let calls = 0
  const store = createReactionPeopleStore({ getReactions: async (_id, options) => {
    calls++
    if (calls === 1) return result([row('a')], { hasNext: true, total: 2 })
    if (options.page === 2) return pending.promise
    throw new Error('Offline')
  } }, 'post', 1)
  await store.start(); const more = store.loadMore(); await store.refresh()
  assert.equal(store.getSnapshot().status, 'error'); assert.deepEqual(store.getSnapshot().reactions, [])
  pending.resolve(result([row('old')], { page: 2 })); await more
  assert.deepEqual(store.getSnapshot().reactions, []); assert.ok(store.getSnapshot().error)
  store.dispose()
})

test('closing/logout clears personal data; a late response cannot reach a reopened dialog or another user', async () => {
  const pending = deferred(); let calls = 0, signal
  const old = createReactionPeopleStore({ getReactions: async (_id, options) => { signal = options.signal; return ++calls === 1 ? pending.promise : result([row('new')]) } }, 'post')
  const reading = old.start(); old.dispose()
  assert.equal(signal.aborted, true); assert.deepEqual(old.getSnapshot().reactions, [])
  const other = createReactionPeopleStore({ getReactions: async () => result() }, 'post')
  await other.start(); await old.start()
  pending.resolve(result([row('stale')])); await reading
  assert.deepEqual(old.getSnapshot().reactions.map(item => item.user.user_id), ['new'])
  assert.deepEqual(other.getSnapshot().reactions, [])
  old.dispose(); other.dispose()
})

test('empty filters are valid; refresh reflects new reactions and repeated/invalid filters do not fetch', async () => {
  let calls = 0
  const store = createReactionPeopleStore({ getReactions: async () => ++calls < 3 ? result() : result([row('new', 'WOW')], { counts: counts({ total: 1, WOW: 1 }) }) }, 'post')
  await store.start(); await store.selectType('WOW')
  assert.equal(store.getSnapshot().status, 'ready'); assert.equal(store.getSnapshot().reactions.length, 0)
  await store.selectType('WOW'); await store.selectType('INVALID'); assert.equal(calls, 2)
  await store.refresh(); assert.equal(store.getSnapshot().reactions[0].type, 'WOW')
  store.dispose(); await store.refresh(); assert.equal(calls, 3)
})

test('duplicate people within one response and across pages keep one most recently ordered entry', () => {
  assert.deepEqual(mergeReactionPeople([row('a', 'LOVE')], [row('a', 'LIKE'), row('b'), row('b')])
    .map(item => [item.user.user_id, item.type]), [['a', 'LOVE'], ['b', 'LIKE']])
})
