import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { createFriendsService } from '../src/features/friends/friendsService.js'
import { createFriendsStore } from '../src/features/friends/friendsStore.js'
import { createFriendsMemory } from '../src/features/friends/friendsMemory.js'

const user = { user_id: 'person', full_name: 'Người bạn mới' }
const meta = { current_page: 1, per_page: 12, total_items: 1, total_pages: 1, has_next: false }
const response = row => ({ data: [row], meta })
const page = (items = []) => ({ items, meta: { ...meta, total_items: items.length, total_pages: items.length ? 1 : 0 } })
const item = { user, relationship: { status: 'NONE' }, mutualFriendCount: 3 }
function deferred() { let resolve; const promise = new Promise(yes => { resolve = yes }); return { promise, resolve } }
const storeFor = service => createFriendsStore(service, createFriendsMemory().forUser('me'), 'suggestions')

test('suggestions map a validated reason and use authenticated list/dismiss endpoints', async () => {
  const calls = [], service = createFriendsService({ request: async (path, options) => {
    calls.push({ path, options })
    return options.method === 'PUT' ? { data: { target_id: user.user_id } } : response({ user, mutual_friend_count: 3 })
  } }, 'me')
  assert.deepEqual((await service.list('suggestions')).items, [item])
  await service.dismissSuggestion(user.user_id)
  assert.equal(calls[0].path, '/v1/friends/suggestions')
  assert.equal(calls[1].path, '/v1/friends/suggestions/person/dismiss')
  assert.equal(calls[1].options.method, 'PUT')
  assert.ok(calls.every(call => call.options.auth))
})

test('invalid counts, self profiles and malformed dismiss confirmations fail closed', async () => {
  for (const row of [{ user, mutual_friend_count: -1 }, { user, mutual_friend_count: '3' }, { user },
    { user: { ...user, user_id: 'me' }, mutual_friend_count: 1 }]) {
    const service = createFriendsService({ request: async () => response(row) }, 'me')
    await assert.rejects(service.list('suggestions'), { code: 'INVALID_RESPONSE' })
  }
  const service = createFriendsService({ request: async () => ({ data: { target_id: 'someone-else' } }) }, 'me')
  await assert.rejects(service.dismissSuggestion('person'), { code: 'INVALID_RESPONSE' })
  await assert.rejects(service.dismissSuggestion('me'), { status: 400 })
})

test('dismissal serializes with relationship writes and reloads page one after confirmation', async () => {
  const wait = deferred(), reads = []; let hidden = false, writes = 0
  const store = storeFor({
    list: async (tab, options) => { reads.push(options.page); return page(hidden ? [] : [item]) },
    dismissSuggestion: async () => { writes++; await wait.promise; hidden = true },
    status: () => { throw new Error('relationship write must not start during dismissal') },
  })
  await store.start()
  const hiding = store.dismiss(user)
  await store.dismiss(user); await store.act('send', user, item.relationship)
  assert.equal(writes, 1)
  assert.equal(store.getSnapshot().views.suggestions.items.length, 1)
  wait.resolve(); await hiding
  assert.deepEqual(reads, [1, 1])
  assert.equal(store.getSnapshot().views.suggestions.items.length, 0)
  assert.match(store.getSnapshot().dismissNotice, /Đã ẩn/)
  store.dispose()
})

test('lost dismiss responses retain a retryable error and never lock future relationship actions', async () => {
  let attempts = 0
  const store = storeFor({ list: async () => page([item]), dismissSuggestion: async () => {
    if (++attempts === 1) throw new Error('Mất kết nối')
  } })
  await store.start(); await store.dismiss(user)
  assert.equal(store.getSnapshot().dismissBusy, null)
  assert.equal(store.getSnapshot().dismissError.user, user)
  assert.equal(store.getSnapshot().views.suggestions.items.length, 1)
  await store.dismiss(user)
  assert.equal(store.getSnapshot().dismissError, null)
  assert.equal(attempts, 2)
  store.dispose()
})

test('leaving during dismissal aborts and ignores a late completion after restart', async () => {
  const wait = deferred(); let signal
  const store = storeFor({ list: async () => page([item]), dismissSuggestion: async (id, options) => { signal = options.signal; await wait.promise } })
  await store.start(); const hiding = store.dismiss(user)
  store.dispose(); await store.start()
  assert.ok(signal.aborted)
  wait.resolve(); await hiding; await setImmediate()
  assert.equal(store.getSnapshot().dismissNotice, null)
  assert.equal(store.getSnapshot().views.suggestions.items.length, 1)
  store.dispose()
})

test('switching tabs during dismissal loads the newly selected tab when the operation ends', async () => {
  const wait = deferred(), tabs = []
  const store = storeFor({ list: async tab => { tabs.push(tab); return page() }, dismissSuggestion: () => wait.promise })
  await store.start(); const hiding = store.dismiss(user)
  await store.selectTab('received'); wait.resolve(); await hiding
  assert.deepEqual(tabs, ['suggestions', 'received'])
  assert.equal(store.getSnapshot().views.suggestions.status, 'idle')
  assert.equal(store.getSnapshot().views.received.status, 'ready')
  store.dispose()
})
