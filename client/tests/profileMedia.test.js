import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ApiError } from '../src/services/apiClient.js'
import { createAuthSession } from '../src/features/auth/session.js'
import { createProfileMediaDrafts } from '../src/features/profile/profileMediaDrafts.js'
import { createProfileMediaStore } from '../src/features/profile/profileMediaStore.js'
import { validateProfileImage } from '../src/features/profile/profileMediaValidation.js'
import { currentAuthor } from '../src/services/currentAuthor.js'

const photo = () => new File(['bytes'], 'photo.png', { type: 'image/png' })
const url = (kind = 'avatar', n = '1') => `/uploads/profiles/${'a'.repeat(64)}/${kind}/${n}-0123456789abcdef.webp`
const user = changes => ({ user_id: 'u', full_name: 'Demo', avatar_url: '/uploads/old.png', cover_url: null,
  bio: null, location: null, website: null, date_of_birth: null, gender: null, ...changes })
const identity = changes => ({ account: { account_id: 'a' }, user: user(changes), profile: { education: 'Keep' } })
const ok = data => Response.json({ data })
function deferred() { let resolve; let reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
async function loggedIn(handler = () => undefined) {
  let signedOut = true; const calls = []
  const session = createAuthSession({ signedOut: { get: () => signedOut, set: value => { signedOut = value } },
    fetchImpl: async (path, options) => {
      calls.push({ path, options }); const response = await handler(path, options)
      if (response !== undefined) return response
      if (path.endsWith('/login') || path.endsWith('/refresh-token')) return ok({ access_token: 'fixture-token' })
      if (path.endsWith('/account/me')) return ok(identity())
      return ok({})
    } })
  await session.restore(); await session.login({ email: 'test@example.test', password: 'fixture' })
  return { session, calls }
}
function workspace(overrides = {}) {
  const registry = createProfileMediaDrafts(), draft = registry.forUser('u')
  draft.select('avatar', photo())
  const store = createProfileMediaStore({ updateUserMedia: async (kind, file) => user({ [`${kind}_url`]: file ? url(kind) : null }),
    reloadUser: async () => user({ avatar_url: url() }), ...overrides }, draft)
  return { registry, draft, store }
}

test('client rejects empty/oversize/unsupported files and accepts JPEG/PNG/WebP up to 5 MiB', () => {
  for (const file of [null, new File([], 'empty.png', { type: 'image/png' }), new File(['x'], 'x.svg', { type: 'image/svg+xml' }),
    new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'big.png', { type: 'image/png' })]) assert.ok(validateProfileImage(file))
  for (const type of ['image/jpeg', 'image/png', 'image/webp']) assert.equal(validateProfileImage(new File(['x'], 'p', { type })), null)
  assert.equal(validateProfileImage(new File([new Uint8Array(5 * 1024 * 1024)], 'p.png', { type: 'image/png' })), null)
})
test('media drafts isolate users and slots, retain files on temporary session errors and clear at logout', () => {
  const { registry, draft } = workspace(); const selected = draft.getSnapshot().avatar.file
  draft.select('cover', photo()); draft.patch('avatar', { needsCheck: true })
  registry.observeSession({ status: 'error' }); assert.equal(registry.forUser('u').getSnapshot().avatar.file, selected)
  assert.equal(registry.forUser('other').getSnapshot().avatar.file, null)
  draft.cancel('avatar'); assert.equal(draft.getSnapshot().avatar.needsCheck, true)
  assert.ok(draft.getSnapshot().cover.file)
  registry.observeSession({ status: 'signing-out' }); assert.equal(draft.getSnapshot().cover.file, null)
  assert.equal(draft.getSnapshot().avatar.needsCheck, false)
})
test('duplicate uploads share one promise, conflicting slot/removal/check is blocked', async () => {
  const gate = deferred(); let writes = 0
  const { store, draft } = workspace({ updateUserMedia: async () => { writes++; return gate.promise } })
  const first = store.upload('avatar'); assert.equal(first, store.upload('avatar'))
  await assert.rejects(store.remove('avatar'), { code: 'BUSY' }); await assert.rejects(store.upload('cover'), { code: 'BUSY' })
  await assert.rejects(store.check('avatar'), { code: 'BUSY' })
  gate.resolve(user({ avatar_url: url() })); await first
  assert.equal(writes, 1); assert.equal(draft.getSnapshot().avatar.file, null); assert.equal(draft.getSnapshot().avatar.needsCheck, false)
})
test('known validation failure retains selected file without forcing reconciliation', async () => {
  const { store, draft } = workspace({ updateUserMedia: async () => { throw new ApiError('Bad image', { status: 400 }) } })
  const selected = draft.getSnapshot().avatar.file
  await assert.rejects(store.upload('avatar'), /Bad image/)
  assert.equal(draft.getSnapshot().avatar.file, selected); assert.equal(draft.getSnapshot().avatar.needsCheck, false)
})
test('ambiguous write remains locked across navigation/cancel until an explicit successful GET', async () => {
  let readFails = true
  const { store, draft } = workspace({ updateUserMedia: async () => { throw new ApiError('offline', { code: 'NETWORK_ERROR' }) },
    reloadUser: async () => { if (readFails) throw new ApiError('offline'); return user({ avatar_url: url() }) } })
  await assert.rejects(store.upload('avatar')); draft.cancel('avatar')
  await assert.rejects(store.remove('avatar'), { code: 'BUSY' })
  const reopened = createProfileMediaStore({ reloadUser: async () => user({ avatar_url: url() }) }, draft)
  await assert.rejects(reopened.upload('avatar'), { code: 'BUSY' })
  await assert.rejects(store.check('avatar')); assert.equal(draft.getSnapshot().avatar.needsCheck, true)
  readFails = false; await store.check('avatar'); assert.equal(draft.getSnapshot().avatar.needsCheck, false)
})
test('disposed upload aborts and cannot clear a retained draft after a late transport result', async () => {
  const gate = deferred(); let signal
  const { store, draft } = workspace({ updateUserMedia: async (_, __, options) => { signal = options.signal; return gate.promise } })
  const write = store.upload('avatar'); const rejected = assert.rejects(write, { name: 'AbortError' })
  store.dispose(); gate.resolve(user({ avatar_url: url() })); await rejected
  assert.equal(signal.aborted, true); assert.ok(draft.getSnapshot().avatar.file); assert.equal(draft.getSnapshot().avatar.needsCheck, true)
})
test('remove only accepts the confirmed result; retry-required errors are safe manual retries', async () => {
  const gate = deferred(); const { store, draft } = workspace({ updateUserMedia: async (_, file) => { assert.equal(file, null); return gate.promise } })
  const removing = store.remove('avatar'); assert.ok(draft.getSnapshot().avatar.file)
  gate.resolve(user({ avatar_url: null })); await removing; assert.equal(draft.getSnapshot().avatar.file, null)
  const retry = workspace({ updateUserMedia: async () => { throw new ApiError('retry', { code: 'RETRY_REQUIRED' }) } })
  await assert.rejects(retry.store.upload('avatar')); assert.equal(retry.draft.getSnapshot().avatar.needsCheck, false)
})
test('session sends exact authenticated multipart field, patches only returned slot and handles DELETE null', async () => {
  const { session, calls } = await loggedIn((path, options) => path.endsWith('/avatar')
    ? ok({ user_id: 'u', avatar_url: options.method === 'DELETE' ? null : url(), full_name: 'Must not apply' }) : undefined)
  await session.updateUserMedia('avatar', photo())
  const call = calls.find(item => item.path.endsWith('/avatar'))
  assert.equal(call.options.method, 'PUT'); assert.ok(call.options.body instanceof FormData)
  assert.deepEqual([...call.options.body.keys()], ['avatar'])
  assert.equal(session.getSnapshot().user.avatar_url, url()); assert.equal(session.getSnapshot().user.full_name, 'Demo')
  assert.deepEqual(session.getSnapshot().profile, { education: 'Keep' })
  await session.updateUserMedia('avatar', null); assert.equal(session.getSnapshot().user.avatar_url, null)
})
test('wrong user, wrong slot, unsafe URL or malformed media responses cannot change identity', async () => {
  for (const response of [{ user_id: 'other', avatar_url: url() }, { user_id: 'u', avatar_url: url('cover') },
    { user_id: 'u', avatar_url: 'javascript:alert(1)' }, { user_id: 'u', avatar_url: null }, {}]) {
    const { session } = await loggedIn(path => path.endsWith('/avatar') ? ok(response) : undefined)
    await assert.rejects(session.updateUserMedia('avatar', photo()), { code: 'INVALID_RESPONSE' })
    assert.equal(session.getSnapshot().user.avatar_url, '/uploads/old.png')
  }
})
test('old GET and basic profile PUT responses cannot overwrite a newly confirmed avatar', async () => {
  const oldGet = deferred(), oldPut = deferred(); let delay = false
  const { session } = await loggedIn((path, options) => {
    if (path.endsWith('/avatar')) return ok({ user_id: 'u', avatar_url: url() })
    if (delay && path.endsWith('/account/me')) return options.method === 'PUT' ? oldPut.promise : oldGet.promise
  })
  delay = true; const reading = session.reloadUser(); const basic = session.updateUser({ bio: 'New bio' })
  await session.updateUserMedia('avatar', photo()); oldPut.resolve(ok(user({ bio: 'New bio' }))); await basic
  oldGet.resolve(ok(identity())); await reading
  assert.equal(session.getSnapshot().user.avatar_url, url()); assert.equal(session.getSnapshot().user.bio, 'New bio')
})
test('logout/caller abort rejects late media response; 401 refresh never replays multipart PUT', async () => {
  for (const logout of [true, false]) {
    const gate = deferred(); const { session } = await loggedIn(path => path.endsWith('/avatar') ? gate.promise : undefined)
    const controller = new AbortController(); const pending = session.updateUserMedia('avatar', photo(), { signal: controller.signal })
    const rejected = assert.rejects(pending, { name: 'AbortError' })
    if (logout) await session.logout(); else controller.abort()
    gate.resolve(ok({ user_id: 'u', avatar_url: url() })); await rejected
    assert.equal(session.getSnapshot().user?.avatar_url, logout ? undefined : '/uploads/old.png')
  }
  const { session, calls } = await loggedIn(path => path.endsWith('/avatar') ? Response.json({}, { status: 401 }) : undefined)
  await assert.rejects(session.updateUserMedia('avatar', photo()), { code: 'RETRY_REQUIRED' })
  assert.equal(calls.filter(item => item.path.endsWith('/avatar')).length, 1)
})
test('own author views override cached avatar/name, including clearing; other authors remain untouched', () => {
  const cached = { full_name: 'Old', avatar_url: '/uploads/removed.png' }
  assert.equal(currentAuthor(cached, 'u', user({ avatar_url: url() })).avatar_url, url())
  assert.equal(currentAuthor(cached, 'u', user({ avatar_url: null })).avatar_url, null)
  assert.equal(currentAuthor(cached, 'other', user()), cached)
  assert.equal(currentAuthor(cached, 'u', user()).full_name, 'Demo')
  assert.equal(currentAuthor(cached, undefined, null), cached)
})
