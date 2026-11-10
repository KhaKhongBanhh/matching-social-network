import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { ApiError } from '../src/services/apiClient.js'
import { createAuthSession } from '../src/features/auth/session.js'
import { createFriendsService, validateFriendFilters } from '../src/features/friends/friendsService.js'
import { createFriendsMemory } from '../src/features/friends/friendsMemory.js'
import { createFriendsStore } from '../src/features/friends/friendsStore.js'

const person = (id = 'other') => ({ user_id: id, full_name: `Bạn ${id}`, avatar_url: null })
const item = (id = 'other', relationship = { status: 'NONE' }) => ({ user: person(id), relationship })
const page = (items = [], current = 1, total = items.length) => ({ items, meta: { current_page: current, per_page: 12, total_items: total, total_pages: Math.ceil(total / 12), has_next: current < Math.ceil(total / 12) } })
const wire = (data, current = 1, total = data.length, limit = 12) => ({ data, meta: { current_page: current, per_page: limit, total_items: total, total_pages: Math.ceil(total / limit), has_next: current < Math.ceil(total / limit) } })
function deferred() { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
function workspace(service = {}, tab = 'friends') {
  const registry = createFriendsMemory(), memory = registry.forUser('me'), calls = []
  const defaults = { list: async () => page(), status: async () => ({ status: 'NONE' }), mutate: async (...args) => { calls.push(args); return { status: 'REQUEST_SENT', request_id: 'req' } } }
  const store = createFriendsStore({ ...defaults, ...service }, memory, tab)
  return { store, memory, registry, calls }
}

test('friend service maps all four list contracts and retains pagination without guessing IDs from search', async () => {
  const calls = [], service = createFriendsService({ request: async (path, options) => {
    calls.push({ path, options })
    return path.endsWith('/received') ? wire([{ sender: person(), request_id: 'req' }])
      : path.endsWith('/sent') ? wire([{ receiver: person(), request_id: 'req' }])
        : path.endsWith('/search/users') ? wire([{ ...person(), friendship_status: 'PENDING_RECEIVED' }])
          : wire([{ friend: person(), friendship_id: 'friend' }])
  } }, 'me')
  assert.equal((await service.list('friends')).items[0].relationship.friendship_id, 'friend')
  assert.equal((await service.list('received')).items[0].relationship.status, 'REQUEST_RECEIVED')
  assert.equal((await service.list('sent')).items[0].relationship.status, 'REQUEST_SENT')
  assert.deepEqual((await service.list('search', { query: ' Bạn %_ ' })).items[0].relationship, { status: 'REQUEST_RECEIVED' })
  assert.equal(calls[3].options.query.q, 'Bạn %_'); assert.ok(calls.every(call => call.options.auth))
})

test('invalid list/meta/self/unknown statuses and invalid filters cannot produce actionable cards', async () => {
  for (const payload of [wire([{ friend: person('me'), friendship_id: 'f' }]), wire([{ friend: {}, friendship_id: 'f' }]),
    wire([{ friend: person() }]), { ...wire([]), meta: { ...wire([]).meta, current_page: 2 } }, { ...wire([]), meta: { ...wire([]).meta, has_next: true } }]) {
    const service = createFriendsService({ request: async () => payload }, 'me')
    await assert.rejects(service.list('friends'), { code: 'INVALID_RESPONSE' })
  }
  assert.throws(() => validateFriendFilters('bad', '', 'recent'), { status: 400 })
  assert.throws(() => validateFriendFilters('friends', '🌿'.repeat(101), 'recent'), { status: 400 })
  assert.doesNotThrow(() => validateFriendFilters('search', '🌿'.repeat(200), 'name'))
  const service = createFriendsService({ request: async () => wire([{ ...person(), friendship_status: 'UNKNOWN' }]) }, 'me')
  await assert.rejects(service.list('search', { query: 'x' }), { code: 'INVALID_RESPONSE' })
  await assert.rejects(service.list('search'), { status: 400 })
})

test('profile friend lists retain the viewer and use the selected profile endpoint without inventing relationships', async () => {
  const calls = []
  const signal = new AbortController().signal
  const service = createFriendsService({ request: async (path, options) => {
    calls.push({ path, options })
    return wire([{ friend: person('me'), friendship_id: 'belongs-to-profile-owner' }], 2, 2, 1)
  } }, 'me')
  const result = await service.listProfileFriends('member id', { query: ' Bạn ', page: 2, limit: 1, signal })
  assert.deepEqual(result.users, [person('me')])
  assert.equal(result.meta.has_next, false)
  assert.equal(calls[0].path, '/v1/friends/users/member%20id')
  assert.deepEqual(calls[0].options.query, { page: 2, limit: 1, search: 'Bạn', sort: 'name' })
  assert.equal(calls[0].options.signal, signal)
  assert.equal(calls[0].options.auth, true)
  await service.listProfileFriends('me', { page: 2, limit: 1 })
  assert.equal(calls[1].path, '/v1/friends')
})

test('profile friend lists reject malformed pages and filters and preserve permission errors', async () => {
  for (const payload of [
    wire([null]),
    wire([{ friend: {} }]),
    { ...wire([]), meta: { ...wire([]).meta, total_items: -1 } },
    { ...wire([]), meta: { ...wire([]).meta, has_next: true } },
  ]) {
    const service = createFriendsService({ request: async () => payload }, 'me')
    await assert.rejects(service.listProfileFriends('other'), { code: 'INVALID_RESPONSE' })
  }
  let calls = 0
  const service = createFriendsService({ request: async () => { calls++; throw new ApiError('Hidden', { status: 403 }) } }, 'me')
  await assert.rejects(service.listProfileFriends(''), { status: 400 })
  await assert.rejects(service.listProfileFriends('other', { query: '🌿'.repeat(101) }), { status: 400 })
  await assert.rejects(service.listProfileFriends('other', { page: 0 }), { status: 400 })
  await assert.rejects(service.listProfileFriends('other', { limit: 51 }), { status: 400 })
  assert.equal(calls, 0)
  await assert.rejects(service.listProfileFriends('other'), { status: 403 })
})

test('status validation requires IDs for pending/friends; malformed response is uncertain', async () => {
  for (const data of [{ status: 'REQUEST_SENT' }, { status: 'FRIENDS' }, { status: 'UNKNOWN' }]) {
    const service = createFriendsService({ request: async () => ({ data }) }, 'me')
    await assert.rejects(service.status('other'), { code: 'INVALID_RESPONSE' })
  }
})

test('service writes exact endpoints and validates confirmed participants, request/friendship IDs and outcomes', async () => {
  const calls = [], service = createFriendsService({ request: async (path, options) => {
    calls.push({ path, options })
    if (options.method === 'POST') return { data: { request_id: 'req', sender_id: 'me', receiver_id: 'other', status: 'PENDING' } }
    if (options.method === 'DELETE') return { data: { friendship_id: 'f', friend_id: 'other' } }
    if (path.endsWith('/accept')) return { data: { friendship_id: 'f', user_id_1: 'other', user_id_2: 'me' } }
    return { data: { request_id: 'req', sender_id: 'me', receiver_id: 'other', status: 'CANCELLED' } }
  } }, 'me')
  assert.equal((await service.mutate('send', 'other', { status: 'NONE' })).request_id, 'req')
  assert.deepEqual(calls[0].options.body, { receiver_id: 'other' })
  assert.equal((await service.mutate('accept', 'other', { status: 'REQUEST_RECEIVED', request_id: 'req' })).friendship_id, 'f')
  await service.mutate('cancel', 'other', { status: 'REQUEST_SENT', request_id: 'req' })
  assert.deepEqual(await service.mutate('unfriend', 'other', { status: 'FRIENDS', friendship_id: 'f' }), { status: 'NONE' })
  assert.equal(calls[1].path, '/v1/friends/requests/req/accept'); assert.equal(calls[2].options.method, 'PUT'); assert.equal(calls[3].path, '/v1/friends/f')
  const wrong = createFriendsService({ request: async () => ({ data: { request_id: 'req', sender_id: 'me', receiver_id: 'wrong', status: 'PENDING' } }) }, 'me')
  await assert.rejects(wrong.mutate('send', 'other', { status: 'NONE' }), { code: 'INVALID_RESPONSE' })
  await assert.rejects(service.mutate('send', 'me', { status: 'NONE' }), { code: 'STATUS_CHANGED' })
})

test('memory isolates accounts, retains ambiguity on temporary auth errors, clears on logout/guest/login', () => {
  const registry = createFriendsMemory(), a = registry.forUser('a'), b = registry.forUser('b')
  a.mark(person(), 'send'); registry.observeSession({ status: 'error' })
  assert.ok(a.getSnapshot().other); assert.deepEqual(b.getSnapshot(), {})
  for (const status of ['guest', 'signing-out', 'authenticating']) {
    const memory = registry.forUser('a'); memory.mark(person(), 'send'); registry.observeSession({ status }); assert.deepEqual(memory.getSnapshot(), {})
  }
})

test('search is lazy, tab pages and applied filters are independent, pagination deduplicates by user', async () => {
  const calls = [], { store } = workspace({ list: async (tab, options) => {
    calls.push([tab, options]); return page(options.page === 1 ? [item('a')] : [item('a'), item('b')], options.page, 13)
  } }, 'search')
  await store.start(); assert.equal(calls.length, 0)
  await store.filter(' Bạn ', 'recent'); await store.loadMore()
  assert.deepEqual(store.getSnapshot().views.search.items.map(entry => entry.user.user_id), ['a', 'b'])
  await store.selectTab('friends'); assert.equal(store.getSnapshot().views.friends.query, '')
  await store.selectTab('search'); assert.equal(store.getSnapshot().views.search.query, 'Bạn'); assert.equal(calls.length, 3)
})

test('load-more failure retains page/items and retries same page; successful mutation resets offset lists', async () => {
  let fail = true; const pages = []
  const { store } = workspace({ list: async (_, options) => {
    pages.push(options.page); if (options.page === 2 && fail) throw new ApiError('offline')
    return page([item(`${options.page}`)], options.page, 13)
  } })
  await store.start(); await store.loadMore(); assert.equal(store.getSnapshot().views.friends.page, 1)
  assert.equal(store.getSnapshot().views.friends.items[0].user.user_id, '1')
  fail = false; await store.loadMore(); assert.deepEqual(pages, [1, 2, 2])
  await store.act('send', person(), { status: 'NONE' }); await setImmediate()
  assert.equal(store.getSnapshot().views.friends.page, 1)
})

test('changed query ignores old read even if transport ignores AbortSignal', async () => {
  const gate = deferred(); const { store } = workspace({ list: async (_, options) => options.query === 'old' ? gate.promise : page([item('new')]) }, 'search')
  const old = store.filter('old'); await store.filter('new'); gate.resolve(page([item('old')])); await old
  assert.equal(store.getSnapshot().views.search.items[0].user.user_id, 'new')
})

test('action deduplicates, blocks conflicting targets/checks and preflights authoritative status before one write', async () => {
  const gate = deferred(); let writes = 0
  const { store, memory } = workspace({ mutate: async () => { writes++; return gate.promise } })
  const first = store.act('send', person(), { status: 'NONE' }); assert.equal(first, store.act('send', person(), { status: 'NONE' }))
  await assert.rejects(store.check(person()), { code: 'BUSY' }); await assert.rejects(store.act('send', person('x')), { code: 'BUSY' })
  await setImmediate(); assert.ok(memory.getSnapshot().other)
  gate.resolve({ status: 'REQUEST_SENT', request_id: 'req' }); await first
  assert.equal(writes, 1); assert.deepEqual(memory.getSnapshot(), {})
})

test('stale status or replaced request/friendship ID refuses destructive operation and updates visible relationship', async () => {
  for (const [action, expected, actual] of [
    ['send', { status: 'NONE' }, { status: 'REQUEST_RECEIVED', request_id: 'new' }],
    ['accept', { status: 'REQUEST_RECEIVED', request_id: 'old' }, { status: 'REQUEST_RECEIVED', request_id: 'new' }],
    ['unfriend', { status: 'FRIENDS', friendship_id: 'old' }, { status: 'FRIENDS', friendship_id: 'new' }],
  ]) {
    const { store, calls, memory } = workspace({ status: async () => actual })
    await assert.rejects(store.act(action, person(), expected), { code: 'STATUS_CHANGED' })
    assert.equal(calls.length, 0); assert.deepEqual(memory.getSnapshot(), {}); assert.deepEqual(store.getSnapshot().relations.other, actual)
  }
})

test('confirmed write survives a stale list response; list reload failure cannot turn success into an uncertain write', async () => {
  const gate = deferred(); let reads = 0
  const { store, memory } = workspace({ list: async () => { if (++reads === 1) return gate.promise; throw new ApiError('offline') } })
  const reading = store.start(); await store.act('send', person(), { status: 'NONE' })
  gate.resolve(page([item()])); await reading; await setImmediate()
  assert.equal(store.getSnapshot().relations.other.status, 'REQUEST_SENT'); assert.deepEqual(memory.getSnapshot(), {})
  assert.equal(store.getSnapshot().views.friends.status, 'error'); assert.equal(store.getSnapshot().views.friends.items.length, 0)
})

test('known 4xx/retry errors unlock; network/500/malformed confirmations require explicit status GET', async () => {
  for (const error of [new ApiError('bad', { status: 400 }), new ApiError('retry', { code: 'RETRY_REQUIRED' }),
    new ApiError('offline', { code: 'NETWORK_ERROR' }), new ApiError('server', { status: 500 }), new ApiError('invalid', { code: 'INVALID_RESPONSE' })]) {
    const { store, memory } = workspace({ mutate: async () => { throw error } })
    await assert.rejects(store.act('send', person(), { status: 'NONE' }))
    assert.equal(Boolean(memory.getSnapshot().other), !(error.status === 400 || error.code === 'RETRY_REQUIRED'))
  }
})

test('ambiguous write remains locked across remount; failed GET keeps flag and successful/404 GET resolves it', async () => {
  const { store, memory } = workspace({ mutate: async () => { throw new ApiError('offline') } })
  await assert.rejects(store.act('send', person(), { status: 'NONE' })); store.dispose()
  let fail = true
  const reopened = createFriendsStore({ status: async () => { if (fail) throw new ApiError('offline'); throw new ApiError('hidden', { status: 404 }) }, list: async () => page() }, memory)
  await assert.rejects(reopened.act('send', person(), { status: 'NONE' }), { code: 'BUSY' })
  await assert.rejects(reopened.check(person())); assert.ok(memory.getSnapshot().other)
  fail = false; assert.deepEqual(await reopened.check(person()), { status: 'UNAVAILABLE' }); assert.deepEqual(memory.getSnapshot(), {})
})

test('preflight offline/blocked/hidden/self never sends a write or marks a new write ambiguous', async () => {
  for (const status of ['BLOCKED', 'SELF', 'UNAVAILABLE', 'offline']) {
    const { store, memory, calls } = workspace({ status: async () => {
      if (status === 'offline') throw new ApiError('offline')
      if (status === 'UNAVAILABLE') throw new ApiError('hidden', { status: 404 })
      return { status }
    } })
    await assert.rejects(store.act('send', person(), { status: 'NONE' })); assert.equal(calls.length, 0); assert.deepEqual(memory.getSnapshot(), {})
  }
})

test('dispose aborts and prevents late success from clearing unresolved write or leaking into another user view', async () => {
  const gate = deferred(); let signal
  const { store, memory } = workspace({ mutate: async (_, __, ___, options) => { signal = options.signal; return gate.promise } })
  const writing = store.act('send', person(), { status: 'NONE' }), rejected = assert.rejects(writing, { name: 'AbortError' })
  await setImmediate(); store.dispose(); const other = workspace()
  gate.resolve({ status: 'REQUEST_SENT', request_id: 'req' }); await rejected
  assert.equal(signal.aborted, true); assert.ok(memory.getSnapshot().other); assert.deepEqual(other.store.getSnapshot().relations, {})
})

test('401 on friend POST refreshes credentials once and requests manual retry without replaying invitation', async () => {
  let signedOut = true, writes = 0
  const ok = data => Response.json({ success: true, data })
  const session = createAuthSession({ signedOut: { get: () => signedOut, set: value => { signedOut = value } }, fetchImpl: async path => {
    if (path.endsWith('/auth/login') || path.endsWith('/auth/refresh-token')) return ok({ access_token: 'test-token' })
    if (path.endsWith('/account/me')) return ok({ account: { account_id: 'a' }, user: person('me') })
    if (path.endsWith('/friends/requests')) { writes++; return Response.json({}, { status: 401 }) }
  } })
  await session.restore(); await session.login({ email: 'test@example.test', password: 'test' })
  const service = createFriendsService(session, 'me')
  await assert.rejects(service.mutate('send', 'other', { status: 'NONE' }), { code: 'RETRY_REQUIRED' }); assert.equal(writes, 1)
})

test('switching to an unloaded tab during a failed write still loads it after the job finishes', async () => {
  const gate = deferred(), loaded = []
  const { store, memory } = workspace({ mutate: async () => gate.promise, list: async tab => { loaded.push(tab); return page() } })
  const writing = store.act('send', person(), { status: 'NONE' }), rejected = assert.rejects(writing)
  await setImmediate(); await store.selectTab('received'); assert.deepEqual(loaded, [])
  gate.reject(new ApiError('server', { status: 500 })); await rejected; await setImmediate()
  assert.deepEqual(loaded, ['received']); assert.equal(store.getSnapshot().views.received.status, 'ready'); assert.ok(memory.getSnapshot().other)
})

test('successful explicit status GET clears only that unresolved target without replaying the invitation', async () => {
  const { store, memory, calls } = workspace({ status: async () => ({ status: 'REQUEST_SENT', request_id: 'persisted' }) })
  memory.mark(person(), 'send'); memory.mark(person('second'), 'send')
  assert.deepEqual(await store.check(person()), { status: 'REQUEST_SENT', request_id: 'persisted' })
  assert.equal(memory.getSnapshot().other, undefined); assert.ok(memory.getSnapshot().second); assert.equal(calls.length, 0)
})

test('blocked lists and own-block checks validate the owner record and work without reading an inactive profile', async () => {
  const calls = []
  const blocked = { block_id: 'block', blocked_user: person() }
  const service = createFriendsService({ request: async (path, options) => {
    calls.push({ path, options })
    return wire([blocked], 1, 1, options.query.limit)
  } }, 'me')
  assert.deepEqual((await service.list('blocked')).items[0], { user: person(), relationship: { status: 'BLOCKED', block_id: 'block' }, message: null })
  assert.deepEqual(await service.status('other', { action: 'unblock' }), { status: 'BLOCKED', block_id: 'block' })
  assert.equal(calls.length, 2)
  assert.ok(calls.every(call => call.path === '/v1/friends/blocked'))
  assert.equal(calls[1].options.query.user_id, 'other')
  const bad = createFriendsService({ request: async () => wire([{ ...blocked, blocked_user: person('wrong') }], 1, 1, 1) }, 'me')
  await assert.rejects(bad.status('other', { action: 'unblock' }), { code: 'INVALID_RESPONSE' })
})

test('block replies must identify both participants and unblock preserves an unavailable peer', async () => {
  const calls = []
  const service = createFriendsService({ request: async (path, options) => {
    calls.push({ path, options })
    if (options.method === 'POST') return { data: { block_id: 'block', blocker_id: 'me', blocked_id: 'other' } }
    if (options.method === 'DELETE') return { data: { blocked_id: 'other' } }
    throw new ApiError('Unavailable', { status: 404 })
  } }, 'me')
  for (const status of ['NONE', 'FRIENDS', 'REQUEST_SENT', 'REQUEST_RECEIVED']) {
    assert.deepEqual(await service.mutate('block', 'other', { status }), { status: 'BLOCKED', block_id: 'block' })
  }
  assert.deepEqual(await service.mutate('unblock', 'other', { status: 'BLOCKED', block_id: 'block' }), { status: 'UNAVAILABLE' })
  assert.deepEqual(calls[4].options.body, { block_id: 'block' })
  assert.equal(calls[4].path, '/v1/friends/block/other')
  const bad = createFriendsService({ request: async () => ({ data: { block_id: 'block', blocker_id: 'other', blocked_id: 'me' } }) }, 'me')
  await assert.rejects(bad.mutate('block', 'other', { status: 'NONE' }), { code: 'INVALID_RESPONSE' })
  await assert.rejects(service.mutate('constructor', 'other', { status: 'NONE' }), { status: 409 })
})

test('an uncertain block stays locked until an own-block check confirms it without sending another write', async () => {
  let wrote = 0
  const checks = []
  const { store, memory } = workspace({
    status: async (_, options) => {
      checks.push(options.action)
      return wrote ? { status: 'BLOCKED', block_id: 'saved' } : { status: 'NONE' }
    },
    mutate: async () => { wrote++; throw new ApiError('Network', { status: 0, code: 'NETWORK_ERROR' }) },
  })
  await assert.rejects(store.act('block', person(), { status: 'NONE' }))
  assert.equal(memory.getSnapshot().other.action, 'block')
  await assert.rejects(store.act('block', person(), { status: 'NONE' }), { code: 'BUSY' })
  assert.deepEqual(await store.check(person()), { status: 'BLOCKED', block_id: 'saved' })
  assert.deepEqual(checks, ['block', 'block'])
  assert.deepEqual(memory.getSnapshot(), {})
  assert.equal(wrote, 1)
  store.dispose()
})

test('an unblock whose follow-up read fails remains uncertain and reconciles using the own block list', async () => {
  let removed = false, readable = false, writes = 0
  const service = createFriendsService({ request: async (path, options) => {
    if (path === '/v1/friends/blocked') return wire(removed ? [] : [{ block_id: 'b', blocked_user: person() }], 1, removed ? 0 : 1, 1)
    if (options.method === 'DELETE') { removed = true; writes++; return { data: { blocked_id: 'other' } } }
    if (!readable) throw new ApiError('Network', { status: 0 })
    throw new ApiError('Peer still blocks viewer', { status: 404 })
  } }, 'me')
  const { store, memory } = workspace(service)
  await assert.rejects(store.act('unblock', person(), { status: 'BLOCKED', block_id: 'b' }))
  assert.equal(memory.getSnapshot().other.action, 'unblock')
  readable = true
  assert.deepEqual(await store.check(person()), { status: 'UNAVAILABLE' })
  assert.deepEqual(memory.getSnapshot(), {})
  assert.equal(writes, 1)
  store.dispose()
})

test('unblock refuses a replacement block and invalidates loaded lists after a confirmed removal', async () => {
  let writes = 0
  const { store } = workspace({
    status: async () => ({ status: 'BLOCKED', block_id: 'new' }),
    mutate: async () => { writes++; return { status: 'NONE' } },
  }, 'blocked')
  await store.start()
  await assert.rejects(store.act('unblock', person(), { status: 'BLOCKED', block_id: 'old' }), { code: 'STATUS_CHANGED' })
  assert.equal(writes, 0)
  await store.act('unblock', person(), { status: 'BLOCKED', block_id: 'new' })
  await setImmediate()
  assert.equal(writes, 1)
  assert.equal(store.getSnapshot().views.friends.status, 'idle')
  assert.equal(store.getSnapshot().views.blocked.status, 'ready')
  store.dispose()
})
