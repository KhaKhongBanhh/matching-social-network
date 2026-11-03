import test from 'node:test'
import assert from 'node:assert/strict'
import { createNotificationService, notificationDestination } from '../src/features/notifications/notificationService.js'
import { createNotificationStore } from '../src/features/notifications/notificationStore.js'

const row = (id = 'n') => ({ notification_id: id, recipient_id: 'u', sender_id: 's', type: 'POST_COMMENT', title: 'Hello', body: null, is_read: false, created_at: '2026-11-04T00:00:00Z', data: { post_id: 'p' } })
const page = (items = [row()], unreadCount = 1, hasNext = false) => ({ items, unreadCount, hasNext })
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }

test('notification destinations whitelist local routes and ignore supplied URLs', () => {
  assert.equal(notificationDestination(row(), 'u'), '/posts/p')
  assert.equal(notificationDestination({ type: 'FRIEND_REQUEST' }), '/friends?tab=received')
  assert.equal(notificationDestination({ type: 'FRIEND_ACCEPT', sender_id: 's' }, 'u'), '/users/s')
  assert.equal(notificationDestination({ ...row(), data: { post_id: '../../x', url: 'https://evil.test' } }), null)
  assert.equal(notificationDestination({ type: 'SYSTEM', data: { url: 'https://evil.test' } }), null)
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
