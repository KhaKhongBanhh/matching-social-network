import test from 'node:test'
import assert from 'node:assert/strict'
import { createNotificationService, notificationDestination } from '../src/features/notifications/notificationService.js'
import { createNotificationStore } from '../src/features/notifications/notificationStore.js'
import { setImmediate } from 'node:timers/promises'

const row = (id = 'n') => ({ notification_id: id, recipient_id: 'u', sender_id: 's', type: 'POST_COMMENT', title: 'Hello', body: null, is_read: false, created_at: '2026-11-04T00:00:00Z', data: { post_id: 'p' } })
const page = (items = [row()], unreadCount = 1, hasNext = false) => ({ items, unreadCount, hasNext })
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }

test('notification destinations whitelist local routes and ignore supplied URLs', () => {
  assert.equal(notificationDestination(row(), 'u'), '/posts/p')
  assert.equal(notificationDestination({ type: 'FRIEND_REQUEST' }), '/friends?tab=received')
  assert.equal(notificationDestination({ type: 'FRIEND_ACCEPT', sender_id: 's' }, 'u'), '/users/s')
  assert.equal(notificationDestination({ ...row(), data: { post_id: '../../x', url: 'https://evil.test' } }), null)
  assert.equal(notificationDestination({ type: 'SYSTEM', data: { url: 'https://evil.test' } }), null)
  assert.equal(notificationDestination({ type: 'MESSAGE', data: { conversation_id: 'chat-1', url: 'https://evil.test' } }), '/messages/chat-1')
  for (const conversation_id of [null, '../other', 'https://evil.test', 'bad/id', 'x'.repeat(51)]) {
    assert.equal(notificationDestination({ type: 'MESSAGE', data: { conversation_id } }), null)
  }
})

test('MESSAGE parser preserves only a validated chat target and never trusts supplied URLs', async () => {
  const notice = { ...row(), type: 'MESSAGE', data: { conversation_id: 'chat-1', url: 'https://evil.test', secret: 'discard' } }
  const service = createNotificationService({ request: async () => ({ data: [notice], meta: { current_page: 1, has_next: false, unread_count: 1 } }) }, 'u')
  const parsed = (await service.list()).items[0]
  assert.deepEqual(parsed.data, { post_id: null, conversation_id: 'chat-1' })
  assert.equal(notificationDestination(parsed, 'u'), '/messages/chat-1')
  notice.data.conversation_id = '../private'
  const invalid = (await service.list()).items[0]
  assert.equal(invalid.data.conversation_id, null); assert.equal(notificationDestination(invalid, 'u'), null)
})

test('service validates recipient, count, read confirmation and forwards pagination/auth/abort', async () => {
  const signal = new AbortController().signal, calls = []
  const service = createNotificationService({ request: async (path, options) => {
    calls.push({ path, options })
    return { data: [row()], meta: { current_page: 2, has_next: false, unread_count: 1 } }
  } }, 'u')
  assert.equal((await service.list({ tab: 'unread', page: 2, signal })).items.length, 1)
  assert.deepEqual(calls[0].options.query, { page: 2, limit: 12, unread_only: true })
  assert.equal(calls[0].options.signal, signal); assert.equal(calls[0].options.auth, true)
  const bad = createNotificationService({ request: async () => ({ data: [{ ...row(), recipient_id: 'other' }], meta: { current_page: 1, has_next: false, unread_count: 1 } }) }, 'u')
  await assert.rejects(bad.list(), { code: 'INVALID_RESPONSE' })
  await assert.rejects(createNotificationService({ request: async () => ({ data: row() }) }, 'u').mark('n'), { code: 'INVALID_RESPONSE' })
  await assert.rejects(createNotificationService({ request: async () => ({ data: { unread_count: -1 } }) }, 'u').count(), { code: 'INVALID_RESPONSE' })
})

test('late count and old tab results cannot replace current list/count', async () => {
  const count = deferred(), old = deferred()
  const store = createNotificationStore({ count: () => count.promise, list: ({ tab }) => tab === 'all' ? old.promise : Promise.resolve(page([], 0)) })
  const starting = store.start(), loading = store.load('all')
  await store.load('unread'); old.resolve(page([row()], 99)); count.resolve(100)
  await Promise.all([starting, loading])
  assert.equal(store.getSnapshot().tab, 'unread'); assert.equal(store.getSnapshot().unreadCount, 0)
  assert.deepEqual(store.getSnapshot().items, []); store.dispose()
})

test('pagination retries same page and deduplicates IDs', async () => {
  let failed = false; const pages = []
  const store = createNotificationStore({ list: async ({ page: number }) => {
    pages.push(number)
    if (number === 2 && !failed) { failed = true; throw new Error('offline') }
    return page(number === 1 ? [row()] : [row(), row('second')], 2, number === 1)
  } })
  await store.load(); await store.more(); await store.more()
  assert.deepEqual(pages, [1, 2, 2]); assert.equal(store.getSnapshot().items.length, 2)
  store.dispose()
})

test('mark serializes writes and reloads desired tab after switching during mutation', async () => {
  const write = deferred(); let marks = 0, marked = false
  const store = createNotificationStore({ list: async ({ tab }) => page(tab === 'unread' && marked ? [] : [{ ...row(), is_read: marked }], marked ? 0 : 1), mark: async () => { marks++; await write.promise; marked = true } })
  await store.load('all'); const marking = store.mark('n')
  assert.equal(store.mark('n'), marking); await store.load('unread')
  write.resolve(); await marking
  assert.equal(marks, 1); assert.equal(store.getSnapshot().tab, 'unread')
  assert.equal(store.getSnapshot().unreadCount, 0); assert.deepEqual(store.getSnapshot().items, [])
  store.dispose()
})

test('ambiguous write blocks further writes until successful read, with no replay', async () => {
  let marks = 0, failRead = false
  const store = createNotificationStore({ list: async () => { if (failRead) throw new Error('offline'); return page() }, mark: async () => { marks++; throw Object.assign(new Error('timeout'), { code: 'TIMEOUT' }) } })
  await store.load(); await store.mark(); await store.mark()
  assert.equal(marks, 1); assert.equal(store.getSnapshot().uncertain, true)
  failRead = true; await store.load(); assert.equal(store.getSnapshot().uncertain, true)
  failRead = false; await store.load(); assert.equal(store.getSnapshot().uncertain, false)
  assert.equal(marks, 1); store.dispose()
})

test('confirmed write followed by failed read never replays mutation', async () => {
  let reads = 0, marks = 0
  const store = createNotificationStore({ list: async () => { if (++reads === 2) throw new Error('offline'); return page([], 0) }, mark: async () => { marks++ } })
  await store.load(); await store.mark(); assert.equal(store.getSnapshot().status, 'error')
  await store.load(); assert.equal(marks, 1); assert.equal(store.getSnapshot().unreadCount, 0)
  store.dispose()
})

test('dispose aborts reads and writes and late results cannot publish into restarted store', async () => {
  const first = deferred(), write = deferred(); let reads = 0, signals = []
  const store = createNotificationStore({ count: async () => 0, list: ({ signal }) => { signals.push(signal); return ++reads === 1 ? first.promise : Promise.resolve(page([], 0)) }, mark: (id, { signal }) => { signals.push(signal); return write.promise } })
  const reading = store.load(); store.dispose(); await store.start(); await store.load()
  first.resolve(page()); await reading; assert.equal(signals[0].aborted, true); assert.deepEqual(store.getSnapshot().items, [])
  const marking = store.mark(); store.dispose(); write.resolve(); await marking
  assert.equal(signals.at(-1).aborted, true)
  assert.deepEqual(store.getSnapshot().items, [])
})

test('live notifications refresh the badge without moving the loaded list or offset pages', async () => {
  let count = 1, lists = 0
  const store = createNotificationStore({ count: async () => count, list: async () => { lists++; return page([row()], 1, true) } })
  await store.load(); count = 2
  store.receive({ kind: 'new', notification_id: 'second' }); await setImmediate()
  assert.equal(store.getSnapshot().unreadCount, 2)
  assert.equal(store.getSnapshot().updatesAvailable, true)
  assert.equal(store.getSnapshot().newAvailable, true)
  assert.deepEqual(store.getSnapshot().items.map(item => item.notification_id), ['n'])
  await store.more(); assert.equal(lists, 1)
  await store.load(); assert.equal(store.getSnapshot().updatesAvailable, false)
  store.dispose()
})

test('an invalidation during a badge read schedules another pass and discards the stale count', async () => {
  const old = deferred(); let counts = 0
  const store = createNotificationStore({ count: async () => ++counts === 1 ? old.promise : 7 })
  const starting = store.start()
  store.receive({ kind: 'resume' }); store.receive({ kind: 'new', notification_id: 'new' })
  old.resolve(1); await starting; await setImmediate()
  assert.equal(counts, 2); assert.equal(store.getSnapshot().unreadCount, 7)
  store.dispose()
})

test('a resume hint during the first list read automatically fills the page instead of leaving an empty update prompt', async () => {
  const gate = deferred(); let reads = 0
  const store = createNotificationStore({ list: async () => ++reads === 1 ? gate.promise : page([row('fresh')], 1), count: async () => 1 })
  const opening = store.load(); store.receive({ kind: 'resume' }); gate.resolve(page([row('stale')], 0))
  await opening; await setImmediate()
  assert.equal(reads, 2); assert.equal(store.getSnapshot().status, 'ready')
  assert.deepEqual(store.getSnapshot().items.map(item => item.notification_id), ['fresh'])
  assert.equal(store.getSnapshot().updatesAvailable, false); store.dispose()
})

test('provider restart recovers a child list read cancelled by StrictMode cleanup', async () => {
  const gate = deferred(); let reads = 0
  const store = createNotificationStore({ list: async () => ++reads === 1 ? gate.promise : page([row('restarted')], 1), count: async () => 1 })
  const old = store.load('unread'); store.dispose()
  await store.load('unread') // Child effect runs before the provider start.
  await store.start(); gate.resolve(page([row('old')], 99)); await old
  assert.equal(reads, 2); assert.equal(store.getSnapshot().tab, 'unread')
  assert.equal(store.getSnapshot().status, 'ready'); assert.equal(store.getSnapshot().unreadCount, 1)
  assert.deepEqual(store.getSnapshot().items.map(item => item.notification_id), ['restarted']); store.dispose()
})

test('read changes arriving during list loading remain read and queue a fresh badge count', async () => {
  const gate = deferred(); let reads = 0
  const store = createNotificationStore({ list: async () => ++reads === 1 ? page([row()], 1, true) : gate.promise, count: async () => 0 })
  await store.load()
  const loading = store.more()
  store.receive({ kind: 'read', notification_id: 'n' })
  gate.resolve(page([row()], 1)); await loading; await setImmediate()
  assert.equal(store.getSnapshot().items[0].is_read, true)
  assert.equal(store.getSnapshot().unreadCount, 0)
  assert.equal(store.getSnapshot().updatesAvailable, true)
  store.dispose()
})

test('remote mark-all updates every loaded row immediately; a stale page cannot restore unread buttons', async () => {
  const gate = deferred(); let lists = 0, count = 2
  const store = createNotificationStore({ list: async () => ++lists === 1 ? page([row('a'), row('b')], 2, true) : gate.promise, count: async () => count })
  await store.load(); const more = store.more(); count = 0
  store.receive({ kind: 'read_all' })
  assert.ok(store.getSnapshot().items.every(item => item.is_read))
  assert.equal(store.getSnapshot().updatesAvailable, true)
  gate.resolve(page([row('c')], 3)); await more; await setImmediate()
  assert.deepEqual(store.getSnapshot().items.map(item => item.notification_id), ['a', 'b'])
  assert.ok(store.getSnapshot().items.every(item => item.is_read)); assert.equal(store.getSnapshot().unreadCount, 0)
  store.dispose()
})

test('events during a mutation reconcile after its list read and never replay a write', async () => {
  const gate = deferred(); let marks = 0, counts = 0
  const store = createNotificationStore({ list: async () => page([row()], 0), count: async () => { counts++; return 1 }, mark: async () => { marks++; await gate.promise } })
  await store.load(); const marking = store.mark('n')
  store.receive({ kind: 'new', notification_id: 'new' })
  gate.resolve(); await marking; await setImmediate()
  assert.equal(marks, 1); assert.equal(counts, 1)
  store.dispose()
})

test('disposal cancels queued live updates and a resumed count failure can be retried later', async () => {
  const gate = deferred(); let counts = 0
  const store = createNotificationStore({ count: async () => { counts++; if (counts === 1) return gate.promise; return 3 } })
  const starting = store.start(); store.receive({ kind: 'resume' }); store.dispose()
  gate.resolve(99); await starting; await setImmediate()
  assert.equal(counts, 1)
  await store.start(); assert.equal(store.getSnapshot().unreadCount, 3)
  store.dispose()
})
