import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createPostReactionChannel } from '../src/features/reactions/postReactionChannel.js'
import { createReactionSync } from '../src/features/reactions/reactionSync.js'
import { createFeedStore } from '../src/features/feed/feedStore.js'
import { createReactionPeopleStore } from '../src/features/reactions/reactionPeopleStore.js'

const tick = () => new Promise(resolve => setImmediate(resolve))
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }
function timers() {
  const tasks = new Set()
  return { schedule: fn => { tasks.add(fn); return fn }, cancel: fn => tasks.delete(fn),
    run: () => { const pending = [...tasks]; tasks.clear(); pending.forEach(fn => fn()) }, size: () => tasks.size }
}
function connection() {
  const calls = []
  const socket = { timeout: () => socket, get volatile() { return socket }, emit: (...args) => calls.push(args) }
  return { socket, calls, ack(index, available = true) { const [, data, ack] = calls[index]; ack(null, { ...data, available }) } }
}
const count = (type = null) => ({ total: type ? 1 : 0, ...(type ? { [type]: 1 } : {}) })
const post = (type = null) => ({ post_id: 'p', my_reaction: type, reactions_count: count(type), content: 'Kept', comments_count: 3, is_saved: true })
const page = posts => ({ posts, cursor: null, hasNext: false })
const row = (id, type = 'LIKE') => ({ reaction_id: 'r-' + id, type, user: { user_id: id, full_name: id, avatar_url: null } })
const people = (rows, page = 1, hasNext = false) => ({ reactions: rows, page, hasNext, total: 3, counts: { total: 3, LIKE: 3 } })

test('card and dialog share one watch; only the last release unsubscribes with its nonce', async () => {
  let serial = 0
  const channel = createPostReactionChannel({ nonce: () => 'n' + ++serial }), live = connection(), first = [], second = []
  channel.connect(live.socket)
  const stop1 = channel.watch('p', e => first.push(e)), stop2 = channel.watch('p', e => second.push(e))
  assert.equal(live.calls.length, 1)
  live.ack(0); await tick()
  assert.equal(first[0].kind, 'resume'); assert.equal(second[0].kind, 'resume')
  stop1(); stop1(); assert.equal(live.calls.length, 1)
  channel.receive({ post_id: 'p', kind: 'reactions' }); await tick()
  assert.equal(first.length, 1); assert.equal(second.length, 2)
  stop2(); assert.deepEqual(live.calls[1], ['post_reactions_unwatch', { post_id: 'p', watch_id: 'n1' }])
  channel.dispose()
})

test('reconnect rebuilds active watches, drops old acknowledgements and never replays offline unwatch', async () => {
  let serial = 0
  const channel = createPostReactionChannel({ nonce: () => 'n' + ++serial }), a = connection(), b = connection(), events = []
  channel.connect(a.socket); const stop = channel.watch('p', e => events.push(e))
  channel.disconnect(); channel.receive({ post_id: 'p', kind: 'unavailable' }); a.ack(0); await tick(); assert.equal(events.length, 0)
  channel.connect(b.socket); assert.equal(b.calls[0][1].watch_id, 'n2')
  b.ack(0); await tick(); assert.equal(events.length, 1)
  channel.disconnect(); stop(); channel.connect(a.socket); assert.equal(a.calls.length, 1)
  channel.dispose()
})

test('watch timeout/busy retries are bounded and cancellation prevents late delivery', async () => {
  const clock = timers(), live = connection(), events = []
  const channel = createPostReactionChannel({ ...clock, nonce: () => 'n' })
  channel.connect(live.socket); const stop = channel.watch('p', e => events.push(e))
  live.calls[0][2](null, { error: 'BUSY' }); assert.equal(clock.size(), 1)
  clock.run(); assert.equal(live.calls.length, 2)
  live.ack(0); await tick(); assert.equal(events.length, 0)
  live.ack(1, false); await tick(); assert.equal(events[0].kind, 'unavailable')
  channel.resume(); live.calls[2][2](new Error('timeout')); assert.equal(clock.size(), 1)
  stop(); assert.equal(clock.size(), 0)
  live.ack(2); await tick(); assert.equal(events.length, 1)
  channel.dispose()
})

test('invalid or unwatched events and disposed pending microtasks cannot publish', async () => {
  const channel = createPostReactionChannel(), live = connection(), events = []
  channel.connect(live.socket); channel.watch('../x', e => events.push(e)); assert.equal(live.calls.length, 0)
  channel.watch('p', e => events.push(e))
  for (const event of [null, {}, { post_id: 'q', kind: 'reactions' }, { post_id: 'p', kind: 'unknown' }]) channel.receive(event)
  await tick(); assert.equal(events.length, 0)
  channel.receive({ post_id: 'p', kind: 'reactions' }); channel.dispose(); await tick(); assert.equal(events.length, 0)
})

function syncHarness(overrides = {}) {
  const clock = timers(), applied = [], removed = [], reads = []
  const sync = createReactionSync({ ...clock, read: async id => { reads.push(id); return post() }, apply: (id, value) => applied.push(value),
    unavailable: id => removed.push(id), paused: () => false, exists: () => true, ...overrides })
  return { clock, applied, removed, reads, sync }
}

test('bursts coalesce to a read; a newer hint rejects an old read and schedules one follow-up', async () => {
  const pending = deferred(); let reads = 0
  const h = syncHarness({ read: () => ++reads === 1 ? pending.promise : Promise.resolve(post('LOVE')) })
  h.sync.invalidate('p'); h.sync.invalidate('p'); h.clock.run(); assert.equal(reads, 1)
  h.sync.invalidate('p'); h.sync.invalidate('p'); pending.resolve(post('LIKE')); await tick()
  assert.equal(h.applied.length, 0); assert.equal(h.clock.size(), 1)
  h.clock.run(); await tick(); assert.equal(reads, 2); assert.equal(h.applied[0].my_reaction, 'LOVE'); h.sync.dispose()
})

test('a local mutation aborts stale reads; pending hints wait until the write is confirmed', async () => {
  const pending = deferred(); let busy = false, reads = 0
  const h = syncHarness({ paused: () => busy, read: () => ++reads === 1 ? pending.promise : Promise.resolve(post('HAHA')) })
  h.sync.invalidate('p'); h.clock.run(); busy = true; h.sync.pause('p')
  h.sync.invalidate('p'); pending.resolve(post('LIKE')); await tick()
  assert.equal(h.applied.length, 0); assert.equal(h.clock.size(), 0)
  await h.sync.flush('p'); assert.equal(reads, 1)
  busy = false; await h.sync.flush('p'); assert.equal(h.applied[0].my_reaction, 'HAHA'); h.sync.dispose()
})

test('revocation clears immediately during a write and an aborted response cannot restore the post', async () => {
  const pending = deferred(), h = syncHarness({ read: () => pending.promise })
  h.sync.invalidate('p'); h.clock.run(); h.sync.invalidate('p', { kind: 'unavailable' })
  assert.deepEqual(h.removed, ['p']); pending.resolve(post()); await tick(); assert.equal(h.applied.length, 0); h.sync.dispose()
})

test('read errors wait for another hint, forbidden clears, and dispose discards jobs/timers', async () => {
  let status = 500
  const h = syncHarness({ read: async () => { throw Object.assign(new Error('fail'), { status }) } })
  h.sync.invalidate('p'); h.clock.run(); await tick(); assert.equal(h.clock.size(), 0); assert.equal(h.removed.length, 0)
  status = 404; h.sync.invalidate('p'); h.clock.run(); await tick(); assert.deepEqual(h.removed, ['p'])
  h.sync.invalidate('p'); h.sync.dispose(); assert.equal(h.clock.size(), 0)
})

test('a stale denial cannot remove a post after a newer access hint', async () => {
  const pending = deferred(); let reads = 0
  const h = syncHarness({ read: () => ++reads === 1 ? pending.promise : Promise.resolve(post('LOVE')) })
  h.sync.invalidate('p'); h.clock.run(); h.sync.invalidate('p', { kind: 'access' })
  pending.reject(Object.assign(new Error('old permission'), { status: 404 })); await tick()
  assert.equal(h.removed.length, 0); h.clock.run(); await tick()
  assert.equal(h.applied[0].my_reaction, 'LOVE'); h.sync.dispose()
})

test('feed applies authorized own reaction only, preserving other fields and refresh results', async () => {
  let current = post()
  const store = createFeedStore({ getFeed: async () => page([post()]), getPost: async () => ({ ...current, content: 'Ignored', is_saved: false }) })
  await store.start(); current = post('WOW'); store.syncReactions('p')
  await new Promise(resolve => setTimeout(resolve, 80))
  assert.deepEqual(store.getSnapshot().posts[0], { ...post(), my_reaction: 'WOW', reactions_count: count('WOW') })
  store.syncReactions('p', { kind: 'unavailable' }); assert.equal(store.getSnapshot().posts.length, 0); store.dispose()
})

test('realtime cannot resolve an ambiguous local write; explicit reconciliation releases queued hints', async () => {
  let reads = 0
  const store = createFeedStore({ getFeed: async () => page([post()]), toggleReaction: async () => { throw Object.assign(new Error('Failed to fetch'), { code: 'NETWORK_ERROR', status: 0 }) },
    getPost: async () => { reads++; return post('SAD') } })
  await store.start(); await store.toggleReaction('p', 'SAD'); assert.equal(store.getSnapshot().uncertainPosts.p, true)
  store.syncReactions('p'); await new Promise(resolve => setTimeout(resolve, 80)); assert.equal(reads, 0)
  await store.reconcilePost('p'); await tick(); assert.equal(store.getSnapshot().uncertainPosts.p, false)
  assert.equal(store.getSnapshot().posts[0].my_reaction, 'SAD'); store.dispose()
})

test('open list refreshes all loaded pages atomically without resetting the chosen filter', async () => {
  let changed = false; const calls = [], secondPage = deferred()
  const store = createReactionPeopleStore({ getReactions: async (_id, options) => {
    calls.push([options.type, options.page])
    if (changed && options.page === 2) return secondPage.promise
    return people([row((changed ? 'new' : 'old') + options.page, 'LOVE')], options.page, options.page === 1)
  } }, 'p', 1)
  await store.start(); await store.selectType('LOVE'); await store.loadMore(); changed = true
  const update = store.synchronize({ post_id: 'p', kind: 'reactions' }); await tick()
  assert.equal(store.getSnapshot().synchronizing, true); assert.equal(store.getSnapshot().reactions[0].user.user_id, 'old1')
  secondPage.resolve(people([row('new2', 'LOVE')], 2)); await update
  assert.equal(store.getSnapshot().type, 'LOVE'); assert.equal(store.getSnapshot().page, 2)
  assert.deepEqual(store.getSnapshot().reactions.map(r => r.user.user_id), ['new1', 'new2'])
  assert.deepEqual(calls.slice(-2), [['LOVE', 1], ['LOVE', 2]]); store.dispose()
})

test('hints during a list read cause one catch-up pass; failure keeps rows and later hints recover', async () => {
  const pending = deferred(); let calls = 0
  const store = createReactionPeopleStore({ getReactions: async () => {
    calls++; if (calls === 2) return pending.promise
    if (calls === 3) throw new Error('Offline')
    return people([row('v' + calls)])
  } }, 'p')
  await store.start(); const update = store.synchronize()
  store.synchronize({ post_id: 'p', kind: 'reactions' }); store.synchronize({ post_id: 'p', kind: 'reactions' })
  pending.resolve(people([row('v2')])); await update; await tick()
  assert.equal(calls, 3); assert.equal(store.getSnapshot().reactions[0].user.user_id, 'v2'); assert.ok(store.getSnapshot().syncError)
  await store.synchronize(); assert.equal(store.getSnapshot().syncError, null); assert.equal(store.getSnapshot().reactions[0].user.user_id, 'v4'); store.dispose()
})

test('revocation clears an open list immediately; stale reads, wrong posts and disposed events are ignored', async () => {
  const pending = deferred(); let calls = 0
  const store = createReactionPeopleStore({ getReactions: async () => ++calls === 1 ? people([row('a')]) : pending.promise }, 'p')
  await store.start(); await store.synchronize({ post_id: 'other', kind: 'unavailable' }); assert.equal(calls, 1)
  const update = store.synchronize(); await store.synchronize({ post_id: 'p', kind: 'unavailable' })
  assert.equal(store.getSnapshot().status, 'unavailable'); assert.deepEqual(store.getSnapshot().reactions, [])
  pending.resolve(people([row('secret')])); await update; assert.deepEqual(store.getSnapshot().reactions, [])
  store.dispose(); await store.synchronize(); assert.equal(calls, 2)
})

test('filter switch during a realtime list reload aborts old pages and cannot restore the prior filter', async () => {
  const pending = deferred(); let calls = 0
  const store = createReactionPeopleStore({ getReactions: async (_id, o) => ++calls === 2 ? pending.promise : people([row(o.type || 'ALL')]) }, 'p')
  await store.start(); const update = store.synchronize(); await store.selectType('ANGRY')
  pending.resolve(people([row('stale')])); await update
  assert.equal(store.getSnapshot().type, 'ANGRY'); assert.equal(store.getSnapshot().reactions[0].user.user_id, 'ANGRY'); store.dispose()
})

test('an access hint arriving during a denied list read is reconciled once, with no stale names retained', async () => {
  const pending = deferred(); let calls = 0
  const store = createReactionPeopleStore({ getReactions: async () => ++calls === 2 ? pending.promise : people([row('allowed')]) }, 'p')
  await store.start(); const read = store.synchronize(); store.synchronize({ post_id: 'p', kind: 'access' })
  pending.reject(Object.assign(new Error('old denial'), { status: 404 })); await read; await tick()
  assert.equal(calls, 3); assert.equal(store.getSnapshot().status, 'ready')
  assert.equal(store.getSnapshot().reactions[0].user.user_id, 'allowed'); store.dispose()
})
