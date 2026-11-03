import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { ApiError } from '../src/services/apiClient.js'
import { safeReturnTo } from '../src/features/auth/returnTo.js'
import { isUserProfilePath, userProfilePath } from '../src/services/userProfilePath.js'
import { createUserProfileService, parseUserProfile } from '../src/features/profile/userProfileService.js'
import { createUserProfileStore, visibleMember } from '../src/features/profile/userProfileStore.js'
import { createFriendsStore } from '../src/features/friends/friendsStore.js'
import { createFriendsMemory } from '../src/features/friends/friendsMemory.js'

const relation = (status = 'FRIENDS', id = 'f') => ({ status, ...(status === 'FRIENDS' ? { friendship_id: id } : status.startsWith('REQUEST_') ? { request_id: id } : {}) })
const full = (user_id = 'target', relationship = relation()) => ({ user_id, full_name: 'Hồ sơ thử', username: 'fixture', avatar_url: null,
  visibility: { can_view_details: true, can_view_bio: true }, relationship, bio: 'Bio', date_of_birth: '2000-02-29', gender: null,
  cover_url: '/uploads/cover.webp', location: 'Đà Nẵng', website: null,
  profile: { education: 'Đại học', work: null, relationship_status: null, interests: ['Đọc sách'], privacy_level: 'FRIENDS' } })
const limited = (relationship = relation('NONE'), bio = true) => ({ user_id: 'target', full_name: 'Hồ sơ thử', username: 'fixture', avatar_url: null,
  visibility: { can_view_details: false, can_view_bio: bio }, relationship, ...(bio ? { bio: null } : {}) })
function deferred() { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
const error = (message, status) => new ApiError(message, { status })
function workspace({ read = async () => full(), status = async () => relation(), mutate = async () => relation('NONE'), targetId = 'target', memory = createFriendsMemory().forUser('me') } = {}) {
  const store = createUserProfileStore({ get: read }, { status, mutate }, memory, targetId)
  const visible = () => {
    const state = store.getSnapshot()
    return visibleMember(state.profile, state.relations[targetId], Boolean(state.busy) || Object.hasOwn(memory.getSnapshot(), targetId))
  }
  return { store, memory, visible }
}

test('profile links route self to own profile and encode supported UUID/legacy IDs safely', () => {
  assert.equal(userProfilePath('usr-001', 'usr-001'), '/profile')
  assert.equal(userProfilePath('usr-001', 'me'), '/users/usr-001')
  assert.equal(userProfilePath('Người-dùng'), `/users/${encodeURIComponent('Người-dùng')}`)
  for (const id of [undefined, '', 'a/b', '\\bad', '%2f', '..', '.', 'a?b', 'x'.repeat(51)]) assert.equal(userProfilePath(id), null)
})

test('login returns to valid member paths while rejecting encoded traversal and off-site targets', () => {
  for (const path of ['/users/usr-001', `/users/${encodeURIComponent('Người-dùng')}`]) {
    assert.equal(isUserProfilePath(path), true); assert.equal(safeReturnTo(`${path}?from=feed#about`), `${path}?from=feed#about`)
  }
  for (const path of ['/users/', '/users/..', '/users/%2e%2e', '/users/%252f', '/users/%2f%2fevil.test', '/users/%5cfoo', '/users/%0a', '/users/%zz', '/users/u/extra', '//evil.test/users/u', 'https://evil.test/users/u', '/users/a\\b']) {
    assert.equal(safeReturnTo(path), '/feed', path)
  }
})

test('profile DTO strips hidden and unexpected fields, while preserving authorized nulls', () => {
  const wire = { ...full(), email: 'private@example.test', phone_number: '123', profile: { ...full().profile, phone_number: '123' } }
  const visible = parseUserProfile(wire, 'target')
  assert.equal(visible.profile.work, null); assert.equal(visible.cover_url, '/uploads/cover.webp')
  assert.equal(Object.hasOwn(visible, 'email'), false); assert.equal(Object.hasOwn(visible.profile, 'phone_number'), false)
  const noAccess = parseUserProfile({ ...wire, visibility: { can_view_details: false, can_view_bio: false } }, 'target')
  for (const field of ['bio', 'profile', 'cover_url', 'location', 'email', 'phone_number']) assert.equal(Object.hasOwn(noAccess, field), false)
  const bioOnly = parseUserProfile({ ...wire, ...limited() }, 'target')
  assert.equal(bioOnly.bio, null); assert.equal(Object.hasOwn(bioOnly, 'profile'), false)
})

test('invalid profile identity, flags, relationship IDs or field types cannot produce a visible profile', () => {
  const data = full()
  for (const payload of [null, {}, { ...data, user_id: 'wrong' }, { ...data, visibility: { can_view_details: true, can_view_bio: false } },
    { ...data, visibility: { can_view_details: 1, can_view_bio: true } }, { ...data, relationship: { status: 'FRIENDS' } },
    { ...data, relationship: { status: 'BLOCKED', block_id: 'block' } }, { ...data, bio: {} }, { ...data, profile: { ...data.profile, interests: [42] } },
    { ...data, cover_url: [] }, { ...data, profile: undefined }]) assert.throws(() => parseUserProfile(payload, 'target'), { code: 'INVALID_RESPONSE' })
  assert.equal(parseUserProfile({ ...data, profile: null }, 'target').profile, null)
})

test('service requests exact authenticated member route and does not send unsafe IDs', async () => {
  const id = 'Người-dùng', calls = [], controller = new AbortController()
  const service = createUserProfileService({ request: async (...args) => { calls.push(args); return { data: full(id) } } })
  await assert.rejects(service.get('../x'), { status: 404 }); assert.equal(calls.length, 0)
  await service.get(id, { signal: controller.signal })
  assert.deepEqual(calls, [[`/v1/account/users/${encodeURIComponent(id)}`, { auth: true, signal: controller.signal }]])
})

test('presentation suppresses bio/cover/details during reconciliation or on stale relation, hides unavailable identity', () => {
  const data = full()
  assert.equal(visibleMember(data, relation(), false), data)
  for (const [rel, pending] of [[relation(), true], [relation('NONE'), false], [relation('FRIENDS', 'new-f'), false]]) {
    const view = visibleMember(data, rel, pending)
    assert.equal(view.checkingAccess, true)
    assert.deepEqual(view.visibility, { can_view_details: false, can_view_bio: false })
    assert.equal(Object.hasOwn(view, 'cover_url'), false); assert.equal(Object.hasOwn(view, 'bio'), false)
  }
  assert.equal(visibleMember(data, { status: 'UNAVAILABLE' }, false), null)
  assert.equal(visibleMember(data, { status: 'BLOCKED' }, false), null)
})

test('reload deduplicates, immediately discards old details, and retries from server after read failure', async () => {
  let readCount = 0; const gate = deferred()
  const { store } = workspace({ read: async () => ++readCount === 1 ? full() : readCount === 2 ? gate.promise : limited() })
  await store.start(); assert.ok(store.getSnapshot().profile.cover_url)
  const reading = store.reload(); assert.equal(reading, store.reload())
  assert.equal(store.getSnapshot().profile, null); assert.equal(store.getSnapshot().status, 'loading')
  gate.reject(error('offline', 0)); await reading
  assert.equal(store.getSnapshot().status, 'error'); assert.equal(store.getSnapshot().profile, null)
  await store.reload(); assert.equal(store.getSnapshot().profile.visibility.can_view_details, false); assert.equal(readCount, 3)
})

test('switching profile aborts old read and never publishes the old target, even when transport ignores abort', async () => {
  const gate = deferred(); let signal
  const first = workspace({ read: async (_, options) => { signal = options.signal; return gate.promise } })
  const old = first.store.start(); first.store.dispose()
  const next = workspace({ targetId: 'other', read: async id => full(id) }); await next.store.start()
  gate.resolve(full()); await old
  assert.equal(signal.aborted, true); assert.equal(first.store.getSnapshot().profile, null)
  assert.equal(next.store.getSnapshot().profile.user_id, 'other')
})

test('same workspace restart cannot apply aborted StrictMode read after newer response', async () => {
  const gate = deferred(); let count = 0
  const { store } = workspace({ read: async () => ++count === 1 ? gate.promise : limited() })
  const old = store.start(); store.dispose(); await store.start()
  gate.resolve(full()); await old
  assert.equal(store.getSnapshot().profile.visibility.can_view_details, false)
})

test('accept deduplicates and waits for an authorized new profile before revealing FRIENDS details', async () => {
  const pending = relation('REQUEST_RECEIVED', 'r'), accepted = relation(), gate = deferred(); let reads = 0, writes = 0
  const { store, visible } = workspace({ read: async () => ++reads === 1 ? limited(pending) : gate.promise,
    status: async () => pending, mutate: async () => { writes++; return accepted } })
  await store.start(); assert.equal(visible().visibility.can_view_details, false)
  const accept = store.act('accept', pending); assert.equal(accept, store.act('accept', pending)); await accept
  assert.equal(writes, 1); assert.equal(store.getSnapshot().profile, null); assert.equal(store.getSnapshot().status, 'loading')
  gate.resolve(full()); await store.reload()
  assert.equal(visible().relationship.status, 'FRIENDS'); assert.equal(visible().profile.education, 'Đại học')
})

test('unfriend hides old private details before write settles and cannot restore them after failed reload', async () => {
  const gate = deferred(); let reads = 0
  const { store, visible, memory } = workspace({ read: async () => { if (++reads > 1) throw error('offline', 0); return full() }, mutate: async () => gate.promise })
  await store.start(); const write = store.act('unfriend', relation())
  assert.equal(visible().visibility.can_view_details, false)
  gate.resolve(relation('NONE')); await write; await setImmediate()
  assert.equal(visible(), null); assert.equal(store.getSnapshot().status, 'error'); assert.deepEqual(memory.getSnapshot(), {})
})

test('unknown profile write retains only target identity in shared memory and explicit check reloads authorized fields', async () => {
  let changed = false, writes = 0
  const { store, memory, visible } = workspace({ read: async () => changed ? limited() : full(), status: async () => changed ? relation('NONE') : relation(),
    mutate: async () => { writes++; changed = true; throw error('lost response', 0) } })
  await store.start(); await assert.rejects(store.act('unfriend', relation()))
  assert.deepEqual(memory.getSnapshot().target.user, { user_id: 'target', full_name: 'Hồ sơ thử' })
  assert.equal(visible().checkingAccess, true)
  const list = createFriendsStore({ status: async () => relation('NONE') }, memory)
  await assert.rejects(list.act('send', { user_id: 'target', full_name: 'Hồ sơ thử' }, relation('NONE')), { code: 'BUSY' })
  await store.act('check'); await store.reload()
  assert.equal(writes, 1); assert.deepEqual(memory.getSnapshot(), {}); assert.equal(visible().visibility.can_view_details, false)
  assert.equal(Object.hasOwn(visible(), 'cover_url'), false)
})

test('external block/inactive detected at preflight removes the loaded profile and forbids write', async () => {
  let reads = 0, writes = 0
  const { store, visible } = workspace({ read: async () => { if (++reads > 1) throw error('not found', 404); return full() },
    status: async () => { throw error('not found', 404) }, mutate: async () => { writes++ } })
  await store.start(); await assert.rejects(store.act('unfriend', relation()), { code: 'STATUS_CHANGED' }); await setImmediate()
  assert.equal(writes, 0); assert.equal(visible(), null); assert.equal(store.getSnapshot().status, 'unavailable')
})

test('replaced pending ID requires a new confirmed profile and never accepts the old invitation', async () => {
  const old = relation('REQUEST_RECEIVED', 'old'), next = relation('REQUEST_RECEIVED', 'new'); let reads = 0, writes = 0
  const { store } = workspace({ read: async () => limited(++reads === 1 ? old : next), status: async () => next, mutate: async () => { writes++ } })
  await store.start(); await assert.rejects(store.act('accept', old), { code: 'STATUS_CHANGED' }); await setImmediate()
  assert.equal(writes, 0); assert.equal(store.getSnapshot().profile.relationship.request_id, 'new')
})

test('disposed late mutation cannot reload another view or clear unresolved write', async () => {
  const gate = deferred(); let reads = 0, signal
  const { store, memory } = workspace({ read: async () => { reads++; return full() }, mutate: async (_, __, ___, options) => { signal = options.signal; return gate.promise } })
  await store.start(); const writing = store.act('unfriend', relation()), rejected = assert.rejects(writing, { name: 'AbortError' })
  await setImmediate(); store.dispose(); gate.resolve(relation('NONE')); await rejected
  assert.equal(signal.aborted, true); assert.equal(reads, 1); assert.ok(memory.getSnapshot().target)
})

test('late known error from disposed profile write cannot clear a newer shared write flag', async () => {
  const gate = deferred(), { store, memory } = workspace({ mutate: async () => gate.promise })
  await store.start(); const writing = store.act('unfriend', relation()), rejected = assert.rejects(writing)
  await setImmediate(); store.dispose()
  memory.resolve('target'); memory.mark({ user_id: 'target', full_name: 'newer' }, 'send')
  gate.reject(error('old failure', 400)); await rejected
  assert.equal(memory.getSnapshot().target.action, 'send')
})

test('failed manual status check leaves the unresolved flag and keeps details concealed', async () => {
  const { store, memory, visible } = workspace({ status: async () => { throw error('offline', 0) } })
  memory.mark({ user_id: 'target', full_name: 'Hồ sơ thử' }, 'unfriend')
  await store.start(); await assert.rejects(store.act('check')); assert.ok(memory.getSnapshot().target)
  assert.equal(visible().checkingAccess, true); assert.equal(Object.hasOwn(visible(), 'profile'), false)
})
