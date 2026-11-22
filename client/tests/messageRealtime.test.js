import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { createThreadReader } from '../src/features/messages/threadReader.js'
import { createMessageRealtime } from '../src/features/messages/messageRealtime.js'
import { createVisibleReads } from '../src/features/messages/visibleReads.js'
import { createInboxReader } from '../src/features/messages/inboxReader.js'
import { createThreadViewport } from '../src/features/messages/threadViewport.js'
import { createAuthSession } from '../src/features/auth/session.js'

const row = id => ({ message_id: id, sender_id: 'peer', created_at: '2026-11-04T00:00:00Z' })
const gate = () => { let resolve; const promise = new Promise(done => { resolve = done }); return { promise, resolve } }
function historyService(initial = ['a']) {
  const all = initial.map(row), cursors = []
  const service = { detail: async () => ({ conversation_id: 'c' }), history: async () => ({ items: all.slice(0, 1), next: 'older' }),
    newer: async (id, after) => {
      cursors.push(after); const index = all.findIndex(item => item.message_id === after)
      const items = all.slice(index + 1, index + 3)
      return { items, after: items.at(-1)?.message_id || after, more: index + 3 < all.length }
    } }
  return { service, all, cursors }
}
test('forward catch-up drains every page; confirmed POST never jumps the read cursor over missed messages', async () => {
  const { service, all, cursors } = historyService()
  const reader = createThreadReader(service, 'c'); await reader.start(); await reader.sync()
  all.push(...['b', 'c', 'd', 'e', 'f'].map(row)); reader.mergeConfirmed(row('f'))
  await reader.sync()
  assert.deepEqual(reader.getSnapshot().items.map(item => item.message_id), ['a', 'b', 'c', 'd', 'e', 'f'])
  assert.ok(cursors.includes('a')); assert.ok(cursors.includes('c')); assert.ok(cursors.includes('e'))
  assert.equal(reader.getSnapshot().next, 'older'); reader.dispose()
})
test('invalidation during a sync triggers another pass and never renders duplicate events', async () => {
  const { service, all } = historyService(), wait = gate()
  const reader = createThreadReader(service, 'c'); await reader.start(); await reader.sync()
  const read = service.newer; let held = true
  service.newer = async (...args) => { const page = await read(...args); if (held) { held = false; await wait.promise } return page }
  all.push(row('b')); const first = reader.sync(); await setImmediate()
  all.push(row('c')); const second = reader.sync(); wait.resolve(); await Promise.all([first, second])
  assert.deepEqual(reader.getSnapshot().items.map(item => item.message_id), ['a', 'b', 'c'])
  await reader.sync(); assert.equal(reader.getSnapshot().items.length, 3); reader.dispose()
})
test('cleared cursor rebases, lost membership clears private content, block only suspends live updates', async () => {
  const { service } = historyService(), reader = createThreadReader(service, 'c')
  await reader.start(); await reader.sync()
  service.newer = async () => { throw Object.assign(new Error('blocked'), { status: 403 }) }
  await reader.sync(); assert.equal(reader.getSnapshot().items.length, 1); assert.equal(reader.getSnapshot().syncError.status, 403)
  let calls = 0
  service.newer = async () => { if (!calls++) throw Object.assign(new Error('cleared'), { status: 400 }); return { items: [], after: 'z', more: false } }
  service.history = async () => ({ items: [row('z')], next: null })
  await reader.sync(); await reader.sync(); assert.deepEqual(reader.getSnapshot().items.map(item => item.message_id), ['z'])
  service.newer = async () => { throw Object.assign(new Error('removed'), { status: 404 }) }
  await reader.sync(); assert.deepEqual(reader.getSnapshot().items, []); assert.equal(reader.getSnapshot().detail, null); reader.dispose()
})
test('late sync after route disposal cannot publish or overwrite a new view', async () => {
  const { service } = historyService(), reader = createThreadReader(service, 'c'), wait = gate()
  await reader.start(); await reader.sync()
  let signal
  service.newer = async (id, after, s) => { signal = s; await wait.promise; return { items: [row('late')], after: 'late', more: false } }
  const old = reader.sync(); await setImmediate(); reader.dispose(); wait.resolve(); await old
  assert.equal(signal.aborted, true); assert.deepEqual(reader.getSnapshot().items.map(item => item.message_id), ['a'])
})
test('visible read receipts are batched, deduped and retry only after an explicit error recovery', async () => {
  const calls = [], wait = gate(); let fail = false
  const reads = createVisibleReads({ acknowledge: async (id, ids) => { calls.push(ids); await wait.promise; if (fail) throw new Error('offline') } }, 'c')
  const first = reads.visible(['a', 'b']); await reads.visible(['a']); wait.resolve(); await first; await setImmediate()
  assert.equal(calls.length, 1); await reads.visible(['a', 'b']); assert.equal(calls.length, 1)
  fail = true; await reads.visible(['c']); assert.ok(reads.getSnapshot().error)
  await reads.visible(['c']); assert.equal(calls.length, 2)
  fail = false; await reads.retry(); assert.equal(reads.getSnapshot().error, null); reads.dispose()
})
test('silent inbox sync refetches every loaded page and dedupes moving rows', async () => {
  let order = ['a', 'b', 'c', 'd']
  const reader = createInboxReader(async page => {
    const index = (page || 1) - 1
    return { items: order.slice(index * 2, index * 2 + 2), next: index === 0 ? 2 : null }
  }, id => id)
  await reader.start(); await reader.more(); order = ['d', 'a', 'b', 'c']; await reader.synchronize()
  assert.deepEqual(reader.getSnapshot().items, order); reader.dispose()
})
function fakeSocket() {
  const handlers = new Map(); let connects = 0, stops = 0
  return { on: (name, fn) => handlers.set(name, fn), fire: (name, data) => handlers.get(name)?.(data),
    connect: () => { connects++ }, disconnect: () => { stops++ }, removeAllListeners: () => handlers.clear(),
    get connects() { return connects }, get stops() { return stops } }
}
test('notification consumers reuse one socket, ignore alias and duplicate hints, and catch up on resume', async () => {
  const socket = fakeSocket(), messages = [], notifications = []
  let opens = 0
  const runtime = createMessageRealtime({ openRealtime: () => { opens++; return { socket, close: socket.disconnect } } }, () => socket)
  runtime.listen(event => messages.push(event))
  const stop = runtime.listenNotifications(event => notifications.push(event))
  runtime.start(); socket.fire('connect'); await setImmediate()
  notifications.length = 0; messages.length = 0
  socket.fire('notification:new', { notification_id: 'n' })
  socket.fire('notification:new', { notification_id: 'n' })
  socket.fire('new_notification', { notification_id: 'n' })
  socket.fire('notification:new', { notification_id: '../bad' })
  socket.fire('notification_changed', { kind: 'read', notification_id: 'n' })
  socket.fire('notification_changed', { kind: 'untrusted' })
  await setImmediate()
  assert.equal(opens, 1); assert.equal(messages.length, 0)
  assert.deepEqual(notifications.map(event => event.kind), ['new', 'read'])
  runtime.resume(); await setImmediate()
  assert.equal(notifications.at(-1).kind, 'resume')
  stop(); runtime.resume(); await setImmediate()
  assert.equal(notifications.length, 3)
  runtime.dispose()
})
test('one socket lifetime handles reconnect/expiry, validates events and ignores late events after logout', async () => {
  const socket = fakeSocket(), events = []; let refreshes = 0, opens = 0
  const session = { openRealtime: () => { opens++; return { socket, close: socket.disconnect, refreshAuth: async () => { refreshes++ } } } }
  const realtime = createMessageRealtime(session, () => socket)
  realtime.listen(event => events.push(event)); realtime.start(); realtime.start(); assert.equal(opens, 1)
  socket.fire('connect'); await setImmediate(); assert.equal(events.length, 1)
  socket.fire('conversation_changed', { conversation_id: '../bad', kind: 'messages' }); await setImmediate(); assert.equal(events.length, 1)
  socket.fire('conversation_changed', { conversation_id: 'c', kind: 'messages' }); await setImmediate(); assert.equal(events.length, 2)
  socket.fire('session_expired'); socket.fire('disconnect', 'io server disconnect'); await setImmediate(); assert.equal(refreshes, 1)
  assert.equal(socket.connects, 2)
  realtime.dispose(); socket.fire('conversation_changed', { conversation_id: 'c', kind: 'messages' }); await setImmediate(); assert.equal(events.length, 2)
})
test('StrictMode restart cannot dispatch an invalidation from a disposed connection generation', async () => {
  const sockets = [], events = []
  const realtime = createMessageRealtime({ openRealtime: () => { const socket = fakeSocket(); sockets.push(socket); return { socket, close: socket.disconnect } } }, () => {})
  realtime.listen(event => events.push(event)); realtime.start(); sockets[0].fire('connect'); realtime.dispose(); realtime.start(); await setImmediate()
  assert.equal(events.length, 0); assert.equal(realtime.getSnapshot().status, 'connecting'); realtime.dispose()
})
test('socket auth and expired HTTP GET share one refresh and tokens remain out of snapshots', async () => {
  let rotations = 0, socket, auth, signedOut = true
  const session = createAuthSession({ signedOut: { get: () => signedOut, set: value => { signedOut = value } }, fetchImpl: async (url, init) => {
    if (url.endsWith('/login')) return Response.json({ data: { access_token: 'initial' } })
    if (url.endsWith('/refresh-token')) { rotations++; await setImmediate(); return Response.json({ data: { access_token: 'rotated' } }) }
    if (url.endsWith('/me')) return Response.json({ data: { account: { account_id: 'a' }, user: { user_id: 'u' } } })
    if (init.headers.get('Authorization') === 'Bearer initial') return Response.json({}, { status: 401 })
    return Response.json({ ok: true })
  } })
  await session.restore(); await session.login({ email: 'fixture', password: 'test' })
  const connection = session.openRealtime(options => { auth = options.auth; socket = fakeSocket(); return socket })
  auth(value => assert.equal(value.token, 'initial'))
  await Promise.all([session.request('/secured', { auth: true }), connection.refreshAuth()])
  assert.equal(rotations, 1); auth(value => assert.equal(value.token, 'rotated'))
  assert.equal(JSON.stringify(session.getSnapshot()).includes('rotated'), false)
  await session.logout(); assert.equal(socket.stops, 1); await assert.rejects(connection.refreshAuth(), { name: 'AbortError' })
})
test('viewport preserves old-message anchor and shows a new-message action instead of jumping', () => {
  const scroll = createThreadViewport(); let top = 200
  const node = { dataset: { messageId: 'anchor' }, getBoundingClientRect: () => ({ top, bottom: top + 100 }) }
  const box = { scrollTop: 50, scrollHeight: 1500, clientHeight: 500, getBoundingClientRect: () => ({ top: 100 }), querySelectorAll: () => [node] }
  scroll.capture(box); top = 300; scroll.apply(box, { kind: 'older', incomingTotal: 0 }); assert.equal(box.scrollTop, 150)
  scroll.apply(box, { kind: 'incoming', incomingTotal: 2 }); assert.equal(scroll.getSnapshot().newCount, 2)
  scroll.latest(box); assert.equal(scroll.getSnapshot().newCount, 0)
})
