import test from 'node:test'
import assert from 'node:assert/strict'
import { canStartDirectMessage, createDirectConversationService } from '../src/features/messages/directConversationService.js'
import { createDirectConversationOpener } from '../src/features/messages/directConversationOpener.js'

const dto = { conversation_id: 'thread-1', type: 'DIRECT', members: [{ user_id: 'viewer' }, { user_id: 'target' }] }
function deferred() { let resolve, reject; const promise = new Promise((done, fail) => { resolve = done; reject = fail }); return { promise, resolve, reject } }

test('message action permits friends and non-friend requests, suppresses self/blocked/unknown targets', () => {
  for (const relation of ['FRIENDS', 'NONE', 'REQUEST_SENT', 'REQUEST_RECEIVED']) assert.equal(canStartDirectMessage('viewer', 'target', relation), true)
  for (const relation of ['SELF', 'BLOCKED', 'UNAVAILABLE', undefined]) assert.equal(canStartDirectMessage('viewer', 'target', relation), false)
  for (const target of ['viewer', '../bad', '', undefined]) assert.equal(canStartDirectMessage('viewer', target, 'FRIENDS'), false)
})
test('service posts only the intended participant and binds destination to an exact DIRECT pair', async () => {
  const calls = [], controller = new AbortController()
  const service = createDirectConversationService({ request: async (...args) => { calls.push(args); return { data: dto } } })
  assert.equal(await service.open('viewer', 'target', controller.signal), '/messages/thread-1')
  assert.deepEqual(calls, [['/v1/conversations', { auth: true, method: 'POST', body: { type: 'DIRECT', participant_id: 'target' }, signal: controller.signal }]])
})
test('invalid targets never write; malformed responses never become navigation paths', async () => {
  let calls = 0
  const service = createDirectConversationService({ request: async () => { calls++; return { data: dto } } })
  for (const target of ['viewer', '../bad', undefined]) await assert.rejects(service.open('viewer', target), { code: 'INVALID_TARGET' })
  assert.equal(calls, 0)
  for (const data of [null, {}, { ...dto, conversation_id: '../bad' }, { ...dto, type: 'GROUP' },
    { ...dto, members: [{ user_id: 'viewer' }, { user_id: 'other' }] },
    { ...dto, members: [{ user_id: 'target' }, { user_id: 'target' }] },
    { ...dto, members: [...dto.members, { user_id: 'other' }] }]) {
    const invalid = createDirectConversationService({ request: async () => ({ data }) })
    await assert.rejects(invalid.open('viewer', 'target'), { code: 'INVALID_RESPONSE' })
  }
})
test('double click produces one request and exactly one navigation result', async () => {
  const wait = deferred(); let count = 0
  const opener = createDirectConversationOpener({ open: () => { count++; return wait.promise } }, 'viewer', 'target')
  const first = opener.open(); assert.equal(opener.getSnapshot().opening, true)
  assert.equal(await opener.open(), null); assert.equal(count, 1)
  wait.resolve('/messages/thread-1'); assert.equal(await first, '/messages/thread-1')
  assert.deepEqual(opener.getSnapshot(), { opening: false, error: null })
})
test('known access rejection remains on the source page and can be retried explicitly', async () => {
  let count = 0
  const opener = createDirectConversationOpener({ open: async () => {
    if (!count++) throw Object.assign(new Error('Không thể mở hội thoại'), { status: 403 })
    return '/messages/thread-1'
  } }, 'viewer', 'target')
  assert.equal(await opener.open(), null); assert.equal(count, 1)
  assert.equal(opener.getSnapshot().error, 'Không thể mở hội thoại')
  assert.equal(await opener.open(), '/messages/thread-1'); assert.equal(opener.getSnapshot().error, null)
})
test('ambiguous response does not auto-replay; manual retry keeps the same actor and target', async () => {
  const calls = []
  const opener = createDirectConversationOpener({ open: async (viewer, target) => {
    calls.push([viewer, target]); if (calls.length === 1) throw new Error('response lost')
    return '/messages/thread-1'
  } }, 'viewer', 'target')
  assert.equal(await opener.open(), null); assert.equal(calls.length, 1)
  assert.match(opener.getSnapshot().error, /thử lại/)
  assert.equal(await opener.open(), '/messages/thread-1'); assert.deepEqual(calls, [['viewer', 'target'], ['viewer', 'target']])
})
test('navigation/logout aborts an old open and a late success cannot navigate into another view', async () => {
  const wait = deferred(); let signal
  const old = createDirectConversationOpener({ open: (viewer, target, s) => { signal = s; return wait.promise } }, 'viewer', 'target')
  const pending = old.open(); old.dispose()
  assert.equal(signal.aborted, true)
  const next = createDirectConversationOpener({ open: async () => '/messages/other-thread' }, 'other-user', 'target')
  assert.equal(await next.open(), '/messages/other-thread')
  wait.resolve('/messages/thread-1'); assert.equal(await pending, null)
  assert.deepEqual(old.getSnapshot(), { opening: false, error: null })
})
test('a stale rejected request cannot replace the state of a StrictMode restart', async () => {
  const first = deferred(), second = deferred(); let count = 0
  const opener = createDirectConversationOpener({ open: () => count++ ? second.promise : first.promise }, 'viewer', 'target')
  const old = opener.open(); opener.dispose(); opener.activate(); const latest = opener.open()
  first.reject(Object.assign(new Error('stale rejection'), { status: 404 })); assert.equal(await old, null)
  assert.deepEqual(opener.getSnapshot(), { opening: true, error: null })
  second.resolve('/messages/thread-1'); assert.equal(await latest, '/messages/thread-1')
})
