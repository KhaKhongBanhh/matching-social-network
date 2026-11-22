import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { ApiError } from '../src/services/apiClient.js'
import { createAuthSession } from '../src/features/auth/session.js'
import { createProfileDrafts } from '../src/features/profile/profileDrafts.js'
import { createProfileStore } from '../src/features/profile/profileStore.js'
import { createProfileService } from '../src/features/profile/profileService.js'
import { profileChanges, profileValues, validateProfile, websiteUrl } from '../src/features/profile/profileValidation.js'

const user = (changes = {}) => ({ user_id: 'u', full_name: 'Bạn thử nghiệm', bio: null, location: null,
  date_of_birth: null, gender: null, website: null, avatar_url: '/uploads/a.png', ...changes })
const identity = (changes = {}) => ({ account: { account_id: 'a', email: 'a@example.test', username: 'a' }, user: user(), profile: { education: 'Preserve' }, ...changes })
const ok = data => Response.json({ success: true, data })
function deferred() { let resolve; let reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
async function sessionHarness(handler = () => undefined) {
  const calls = []; let signedOut = true
  const session = createAuthSession({ signedOut: { get: () => signedOut, set: value => { signedOut = value } },
    fetchImpl: async (path, options) => {
      const call = { path, options }; calls.push(call)
      const response = await handler(call, calls)
      if (response !== undefined) return response
      if (path.endsWith('/auth/login') || path.endsWith('/auth/refresh-token')) return ok({ access_token: 'test-token' })
      if (path.endsWith('/account/me')) return ok(identity())
      return ok({})
    },
  })
  await session.restore(); await session.login({ email: 'a@example.test', password: 'test' })
  return { session, calls }
}
function workspace(service = {}) {
  const registry = createProfileDrafts(); const draft = registry.forUser(user())
  draft.begin(user()); draft.edit('full_name', 'Tên mới')
  const store = createProfileStore({ save: async values => user({ full_name: values.full_name }), reload: async () => user(), ...service }, draft)
  return { registry, draft, store }
}

test('profile diff whitelists six fields, trims values and clears only changed optional fields', () => {
  const baseline = profileValues(user({ bio: 'old', website: 'https://example.test' }))
  const values = { ...baseline, full_name: ' Bạn thử nghiệm ', bio: '  ', website: '', role: 'ADMIN', email: 'ignored' }
  assert.deepEqual(profileChanges(values, baseline), { bio: null, website: null })
  assert.deepEqual(profileChanges(profileValues(user()), profileValues(user())), {})
})
test('Unicode limits and empty optional fields follow the profile contract', () => {
  const values = profileValues(user({ full_name: '🌿'.repeat(100), bio: '🌿'.repeat(500), location: '🌿'.repeat(255) }))
  assert.deepEqual(validateProfile(values), {})
  const errors = validateProfile({ ...values, full_name: '🌿'.repeat(101), bio: 'x'.repeat(501), location: 'x'.repeat(256), gender: 'bad' })
  assert.deepEqual(Object.keys(errors).sort(), ['bio', 'full_name', 'gender', 'location'])
  assert.ok(validateProfile({ ...values, full_name: ' ' }).full_name)
})
test('calendar date checks reject impossible, future, timestamp and year-zero values', () => {
  for (const date_of_birth of ['2023-02-29', '2000-13-01', '2999-01-01', '0000-01-01', '2000-01-01T00:00:00Z']) {
    assert.ok(validateProfile(profileValues(user({ date_of_birth }))).date_of_birth, date_of_birth)
  }
  assert.deepEqual(validateProfile(profileValues(user({ date_of_birth: '2000-02-29' }))), {})
})
test('website links accept HTTP(S) and reject credentials, script/data/FTP or malformed input', () => {
  for (const value of ['javascript:alert(1)', 'data:text/html,x', 'ftp://example.test', 'example.test', 'https://user:pass@example.test', 'https://a b.test', 'https:\\example.test']) {
    assert.equal(websiteUrl(value), null, value)
    assert.ok(validateProfile(profileValues(user({ website: value }))).website)
  }
  assert.equal(websiteUrl('https://example.test/about'), 'https://example.test/about')
  assert.ok(validateProfile(profileValues(user({ website: `https://example.test/${'x'.repeat(250)}` }))).website)
})
test('drafts survive navigation/temporary auth errors, isolate users and clear at logout', () => {
  const registry = createProfileDrafts(); const draft = registry.forUser(user())
  draft.begin(user()); draft.edit('bio', 'pending')
  registry.observeSession({ status: 'error' }); draft.observeUser(user({ bio: 'server refresh' }))
  assert.equal(registry.forUser(user()).getSnapshot().values.bio, 'pending')
  assert.equal(registry.forUser(user({ user_id: 'other' })).getSnapshot().values.bio, '')
  draft.cancel(user()); assert.equal(draft.getSnapshot().values.bio, '')
  registry.observeSession({ status: 'signing-out' }); assert.equal(draft.getSnapshot().values.full_name, '')
})
test('save deduplicates, rejects conflicting reload and accepts only the confirmed server user', async () => {
  const gate = deferred(); let writes = 0
  const { store, draft } = workspace({ save: async () => { writes++; return gate.promise } })
  const first = store.save(); assert.equal(first, store.save())
  await assert.rejects(store.reload(), { code: 'BUSY' })
  assert.equal(draft.getSnapshot().needsCheck, true)
  gate.resolve(user({ full_name: 'Server trimmed name' })); await first
  assert.equal(writes, 1); assert.equal(draft.getSnapshot().editing, false)
  assert.equal(draft.getSnapshot().baseline.full_name, 'Server trimmed name')
  assert.equal(draft.getSnapshot().needsCheck, false)
})
test('validation errors retain draft and field mapping, with no false ambiguous-write lock', async () => {
  const { store, draft } = workspace({ save: async () => { throw new ApiError('validation', { status: 400,
    errors: [{ field: 'full_name', message: 'Tên quá dài' }, { field: 'role', message: 'ignored' }] }) } })
  await assert.rejects(store.save()); assert.equal(draft.getSnapshot().values.full_name, 'Tên mới')
  assert.equal(draft.getSnapshot().needsCheck, false)
  assert.deepEqual(store.getSnapshot().fieldErrors, { full_name: 'Tên quá dài' })
})
test('ambiguous save blocks retry and remains locked after failed GET; explicit reload rebases draft', async () => {
  let offline = true; let writes = 0
  const { store, draft } = workspace({ save: async () => { writes++; throw new ApiError('offline', { status: 0 }) },
    reload: async () => { if (offline) throw new ApiError('offline', { status: 0 }); return user({ full_name: 'Saved on server' }) } })
  await assert.rejects(store.save()); await assert.rejects(store.save(), /tải bản/)
  await assert.rejects(store.reload()); assert.equal(draft.getSnapshot().needsCheck, true)
  assert.equal(draft.getSnapshot().values.full_name, 'Tên mới'); assert.equal(writes, 1)
  offline = false; await store.reload()
  assert.equal(draft.getSnapshot().values.full_name, 'Saved on server')
  assert.equal(draft.getSnapshot().editing, true); assert.equal(draft.getSnapshot().needsCheck, false)
})
test('navigation aborts pending save without clearing draft; cancel cannot bypass required reconciliation', async () => {
  const gate = deferred(); let signal
  const { store, draft } = workspace({ save: async (_, __, options) => { signal = options.signal; return gate.promise } })
  const pending = store.save(); const rejected = assert.rejects(pending, { name: 'AbortError' })
  store.dispose(); gate.resolve(user({ full_name: 'late' })); await rejected
  assert.equal(signal.aborted, true); assert.equal(draft.getSnapshot().values.full_name, 'Tên mới')
  draft.cancel(user()); assert.equal(draft.getSnapshot().needsCheck, true)
  assert.equal(draft.getSnapshot().editing, false)
})
test('service refuses invalid/no-op saves and sends a changed-field payload only', async () => {
  const calls = []
  const service = createProfileService({ updateUser: async (...args) => { calls.push(args); return user() } })
  const baseline = profileValues(user())
  assert.throws(() => service.save(baseline, baseline), { code: 'NO_CHANGES' })
  assert.throws(() => service.save({ ...baseline, full_name: '' }, baseline), { status: 400 })
  await service.save({ ...baseline, bio: ' Chào 🌿 ' }, baseline, { signal: 'signal-placeholder' })
  assert.deepEqual(calls, [[{ bio: 'Chào 🌿' }, { signal: 'signal-placeholder' }]])
})
test('session publishes server-confirmed user, preserving account/profile and token secrecy', async () => {
  const changed = user({ full_name: 'Tên mới', bio: 'Hello' })
  const { session, calls } = await sessionHarness(call => call.options.method === 'PUT' ? ok(changed) : undefined)
  await session.updateUser({ full_name: 'Tên mới', bio: 'Hello' })
  assert.equal(session.getSnapshot().user.full_name, 'Tên mới')
  assert.deepEqual(session.getSnapshot().profile, { education: 'Preserve' })
  assert.equal(session.getSnapshot().account.account_id, 'a')
  assert.equal(JSON.stringify(session.getSnapshot()).includes('test-token'), false)
  assert.equal(calls.filter(call => call.options.method === 'PUT').length, 1)
})
test('session rejects wrong user/account or malformed confirmations without replacing current identity', async () => {
  for (const result of [user({ user_id: 'other' }), { user_id: 'u' }, user({ bio: {} })]) {
    const { session } = await sessionHarness(call => call.options.method === 'PUT' ? ok(result) : undefined)
    await assert.rejects(session.updateUser({ bio: 'x' }), { code: 'INVALID_RESPONSE' })
    assert.equal(session.getSnapshot().user.full_name, 'Bạn thử nghiệm')
  }
  let reload = false
  const { session } = await sessionHarness(call => reload && call.path.endsWith('/account/me') ? ok(identity({ account: { account_id: 'other' } })) : undefined)
  reload = true; await assert.rejects(session.reloadUser(), { code: 'INVALID_RESPONSE' })
  assert.equal(session.getSnapshot().account.account_id, 'a')
})
test('logout or caller abort prevents a late profile response from restoring/overwriting a user', async () => {
  for (const logout of [true, false]) {
    const gate = deferred(); const { session } = await sessionHarness(call => call.options.method === 'PUT' ? gate.promise : undefined)
    const controller = new AbortController()
    const writing = session.updateUser({ full_name: 'late' }, { signal: controller.signal })
    const rejected = assert.rejects(writing, { name: 'AbortError' })
    if (logout) await session.logout(); else controller.abort()
    gate.resolve(ok(user({ full_name: 'late' }))); await rejected
    assert.equal(session.getSnapshot().user?.full_name, logout ? undefined : 'Bạn thử nghiệm')
  }
})
test('slow reload and refresh identity reads cannot undo a later confirmed profile write', async () => {
  const gate = deferred(); let delayed = false
  const { session } = await sessionHarness(call => {
    if (call.options.method === 'PUT') return ok(user({ full_name: 'New name' }))
    if (delayed && call.path.endsWith('/account/me')) return gate.promise
  })
  delayed = true; const reading = session.reloadUser()
  await session.updateUser({ full_name: 'New name' }); gate.resolve(ok(identity())); await reading
  assert.equal(session.getSnapshot().user.full_name, 'New name')

  const refreshGate = deferred(); let refreshRead = false; let failOnce = true
  const second = await sessionHarness(call => {
    if (call.path.endsWith('/trigger') && failOnce) { failOnce = false; return Response.json({}, { status: 401 }) }
    if (call.path.endsWith('/auth/refresh-token')) { refreshRead = true; return ok({ access_token: 'rotated' }) }
    if (refreshRead && call.path.endsWith('/account/me') && call.options.method === 'GET') return refreshGate.promise
    if (call.options.method === 'PUT') return ok(user({ full_name: 'Newest' }))
  })
  const triggering = second.session.request('/trigger', { auth: true }); await setImmediate()
  await second.session.updateUser({ full_name: 'Newest' }); refreshGate.resolve(ok(identity())); await triggering
  assert.equal(second.session.getSnapshot().user.full_name, 'Newest')
})
test('401 on profile write rotates credentials once and requires a manual retry without replaying PUT', async () => {
  const { session, calls } = await sessionHarness(call => call.options.method === 'PUT' ? Response.json({}, { status: 401 }) : undefined)
  await assert.rejects(session.updateUser({ bio: 'pending' }), { code: 'RETRY_REQUIRED' })
  assert.equal(calls.filter(call => call.options.method === 'PUT').length, 1)
  assert.equal(session.getSnapshot().user.bio, null)
})
