import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { ApiError } from '../src/services/apiClient.js'
import { createAuthSession } from '../src/features/auth/session.js'
import { createProfileStore } from '../src/features/profile/profileStore.js'
import { createProfileDetailsDrafts } from '../src/features/profile/profileDetailsDrafts.js'
import { createProfileDetailsService } from '../src/features/profile/profileDetailsService.js'
import { detailChanges, detailValues, detailFieldErrors, normalizeInterest, validateDetails } from '../src/features/profile/profileDetailsValidation.js'

const profile = changes => ({ phone_number: null, relationship_status: null, education: 'Old education', work: null, interests: ['Music'], privacy_level: 'PRIVATE', ...changes })
const user = changes => ({ user_id: 'u', full_name: 'Demo', date_of_birth: null, gender: null, bio: null, location: null, website: null, avatar_url: null, ...changes })
const identity = changes => ({ account: { account_id: 'a', username: 'demo' }, user: user(), profile: profile(), ...changes })
const ok = data => Response.json({ success: true, data })
function deferred() { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no }); return { promise, resolve, reject } }
async function loggedIn(handler = () => undefined) {
  let signedOut = true; const calls = []
  const session = createAuthSession({ signedOut: { get: () => signedOut, set: value => { signedOut = value } },
    fetchImpl: async (path, options) => {
      calls.push({ path, options }); const response = await handler(path, options)
      if (response !== undefined) return response
      if (path.endsWith('/auth/login') || path.endsWith('/auth/refresh-token')) return ok({ access_token: 'test-token' })
      if (path.endsWith('/account/me')) return ok(identity())
      return ok({})
    },
  })
  await session.restore(); await session.login({ email: 'test@example.test', password: 'test' })
  return { session, calls }
}
function workspace(overrides = {}) {
  const registry = createProfileDetailsDrafts(), draft = registry.forUser('u', profile())
  draft.begin(profile()); draft.edit('work', 'New work')
  const service = { save: async values => profile(values), reload: async () => profile(), ...overrides }
  const store = createProfileStore(service, draft, detailFieldErrors)
  return { registry, draft, store, service }
}

test('details diff sends only changed allowed fields and distinguishes omitted from explicit clear', () => {
  const baseline = detailValues(profile({ phone_number: '123', work: 'Old work' }))
  const values = { ...baseline, work: '  ', phone_number: '', interests: [], role: 'ADMIN', privacy_level: 'PUBLIC' }
  assert.deepEqual(detailChanges(values, baseline), { phone_number: null, work: null, interests: [] })
  assert.deepEqual(detailChanges({ ...baseline, education: ' Old education ' }, baseline), {})
  assert.equal(normalizeInterest('  Cà  phê\n sách  '), 'Cà phê sách')
})

test('details validation follows Unicode limits, phone syntax and nullable text', () => {
  assert.deepEqual(validateDetails({ phone_number: '+84 (90) 123-456', education: '🌿'.repeat(500), work: null, relationship_status: '🌿'.repeat(50) }), {})
  for (const phone_number of ['---', 'text', '1'.repeat(21), 42]) assert.ok(validateDetails({ phone_number }).phone_number)
  for (const field of ['education', 'work', 'relationship_status']) assert.ok(validateDetails({ [field]: {} })[field])
  assert.ok(validateDetails({ education: '🌿'.repeat(501) }).education)
  assert.ok(validateDetails({ relationship_status: '🌿'.repeat(51) }).relationship_status)
})

test('interests reject duplicate case/NFC, blanks, invalid types and count/length overflow', () => {
  assert.deepEqual(validateDetails({ interests: [] }), {})
  assert.deepEqual(validateDetails({ interests: Array.from({ length: 10 }, (_, i) => `${i}${'🌿'.repeat(39)}`) }), {})
  for (const interests of [null, {}, [''], [' '], [42], ['Music', ' music '], ['Cà phê', 'Cà phê'], ['🌿'.repeat(41)], Array.from({ length: 11 }, (_, i) => `${i}`)]) assert.ok(validateDetails({ interests }).interests)
})

test('service preserves unrelated legacy values and rejects changed invalid/no-op data before HTTP', async () => {
  const calls = [], baseline = detailValues(profile({ education: 'Legacy '.repeat(100), interests: ['Music', 'Music'] }))
  const service = createProfileDetailsService({ updateProfile: async (...args) => { calls.push(args); return profile() } })
  assert.throws(() => service.save(baseline, baseline), { code: 'NO_CHANGES' })
  assert.throws(() => service.save({ ...baseline, work: 'x'.repeat(501) }, baseline), { status: 400 })
  await service.save({ ...baseline, work: ' New work ' }, baseline, { signal: 'signal' })
  assert.deepEqual(calls, [[{ work: 'New work' }, { signal: 'signal' }]])
})

test('detail drafts isolate users, retain pending interest through navigation/error and clear on session end', () => {
  const { registry, draft } = workspace()
  draft.set({ interestInput: 'Pending', needsCheck: true })
  registry.observeSession({ status: 'error' }); draft.observeProfile(profile({ work: 'Old refresh' }))
  assert.equal(registry.forUser('u', profile()).getSnapshot().interestInput, 'Pending')
  assert.equal(registry.forUser('other', profile()).getSnapshot().values.work, '')
  draft.cancel(profile()); assert.equal(draft.getSnapshot().editing, false); assert.equal(draft.getSnapshot().needsCheck, true)
  for (const status of ['signing-out', 'guest', 'authenticating']) {
    const next = registry.forUser('u', profile()); next.edit('work', 'Private draft')
    registry.observeSession({ status }); assert.equal(next.getSnapshot().values.work, '')
  }
})

test('detail store deduplicates writes, rejects conflicting GET and accepts confirmed values only', async () => {
  const gate = deferred(); let writes = 0
  const { draft, store } = workspace({ save: async () => { writes++; return gate.promise } })
  const first = store.save(); assert.equal(first, store.save()); await assert.rejects(store.reload(), { code: 'BUSY' })
  assert.equal(draft.getSnapshot().baseline.work, '')
  gate.resolve(profile({ work: 'Confirmed' })); await first
  assert.equal(writes, 1); assert.equal(draft.getSnapshot().values.work, 'Confirmed'); assert.equal(draft.getSnapshot().editing, false)
})

test('server field errors stay mapped to details while known failures retain editable draft', async () => {
  const { store, draft } = workspace({ save: async () => { throw new ApiError('bad', { status: 400, errors: [{ field: 'interests[0]', message: 'Too long' }, { field: 'role', message: 'Ignore' }] }) } })
  await assert.rejects(store.save()); assert.deepEqual(store.getSnapshot().fieldErrors, { interests: 'Too long' })
  assert.equal(draft.getSnapshot().values.work, 'New work'); assert.equal(draft.getSnapshot().needsCheck, false)
})

test('uncertain details save survives remount/cancel and requires successful explicit GET before another write', async () => {
  const { draft, store } = workspace({ save: async () => { throw new ApiError('offline', { status: 0 }) } })
  await assert.rejects(store.save()); store.dispose(); draft.cancel(profile()); draft.begin(profile())
  let offline = true
  const reopened = createProfileStore({ reload: async () => { if (offline) throw new ApiError('offline'); return profile({ work: 'Persisted' }) } }, draft, detailFieldErrors)
  await assert.rejects(reopened.save()); await assert.rejects(reopened.reload()); assert.equal(draft.getSnapshot().needsCheck, true)
  offline = false; await reopened.reload(); assert.equal(draft.getSnapshot().values.work, 'Persisted'); assert.equal(draft.getSnapshot().needsCheck, false)
})

test('leaving details view aborts pending save and never consumes draft on late success', async () => {
  const gate = deferred(); let signal
  const { draft, store } = workspace({ save: async (_, __, options) => { signal = options.signal; return gate.promise } })
  const saving = store.save(), rejected = assert.rejects(saving, { name: 'AbortError' })
  store.dispose(); gate.resolve(profile({ work: 'Late' })); await rejected
  assert.equal(signal.aborted, true); assert.equal(draft.getSnapshot().values.work, 'New work'); assert.equal(draft.getSnapshot().needsCheck, true)
})

test('session validates own identity and patches submitted profile fields without overwriting privacy/user/media', async () => {
  const { session, calls } = await loggedIn(path => path.endsWith('/me/profile') ? ok({ user_id: 'u', ...profile({ work: 'Confirmed', privacy_level: 'PUBLIC', education: 'Stale education' }) }) : undefined)
  await session.updateProfile({ work: 'Confirmed' })
  assert.equal(session.getSnapshot().profile.work, 'Confirmed'); assert.equal(session.getSnapshot().profile.education, 'Old education')
  assert.equal(session.getSnapshot().profile.privacy_level, 'PRIVATE'); assert.equal(session.getSnapshot().user.full_name, 'Demo')
  const call = calls.find(item => item.path.endsWith('/me/profile')); assert.equal(call.options.method, 'PUT'); assert.deepEqual(JSON.parse(call.options.body), { work: 'Confirmed' })
  assert.equal(JSON.stringify(session.getSnapshot()).includes('test-token'), false)
})

test('malformed profile confirmations or different user/account cannot change current identity', async () => {
  for (const data of [{ ...profile(), user_id: 'other' }, { user_id: 'u' }, { ...profile({ interests: [42] }), user_id: 'u' }, { ...profile({ privacy_level: 'OTHER' }), user_id: 'u' }]) {
    const { session } = await loggedIn(path => path.endsWith('/me/profile') ? ok(data) : undefined)
    await assert.rejects(session.updateProfile({ work: 'x' }), { code: 'INVALID_RESPONSE' }); assert.equal(session.getSnapshot().profile.work, null)
  }
  let changed = false
  const { session } = await loggedIn(path => changed && path.endsWith('/account/me') ? ok(identity({ account: { account_id: 'other' } })) : undefined)
  changed = true; await assert.rejects(session.reloadProfile(), { code: 'INVALID_RESPONSE' })
})

test('slow profile GET and refresh reads cannot undo a later confirmed detail save', async () => {
  const gate = deferred(); let slow = false
  const first = await loggedIn((path, options) => path.endsWith('/me/profile') ? ok({ ...profile({ work: 'New' }), user_id: 'u' }) : slow && path.endsWith('/account/me') && options.method === 'GET' ? gate.promise : undefined)
  slow = true; const reading = first.session.reloadProfile(); await first.session.updateProfile({ work: 'New' })
  gate.resolve(ok(identity())); await reading; assert.equal(first.session.getSnapshot().profile.work, 'New')
  const refreshGate = deferred(); let refreshing = false, failOnce = true
  const second = await loggedIn(path => {
    if (path.endsWith('/trigger') && failOnce) { failOnce = false; return Response.json({}, { status: 401 }) }
    if (path.endsWith('/auth/refresh-token')) { refreshing = true; return ok({ access_token: 'new-token' }) }
    if (path.endsWith('/account/me') && refreshing) return refreshGate.promise
    if (path.endsWith('/me/profile')) return ok({ ...profile({ work: 'Newest' }), user_id: 'u' })
  })
  const triggering = second.session.request('/trigger', { auth: true }); await setImmediate()
  await second.session.updateProfile({ work: 'Newest' }); refreshGate.resolve(ok(identity())); await triggering
  assert.equal(second.session.getSnapshot().profile.work, 'Newest')
})

test('basic user GET/PUT preserve new details and details GET preserves a later basic edit', async () => {
  const gate = deferred(); let slow = false
  const { session } = await loggedIn((path, options) => {
    if (path.endsWith('/me/profile')) return ok({ ...profile({ work: 'New details' }), user_id: 'u' })
    if (path.endsWith('/account/me') && options.method === 'PUT') return ok(user({ full_name: 'New name' }))
    if (slow && path.endsWith('/account/me')) return gate.promise
  })
  await session.updateProfile({ work: 'New details' }); slow = true; const reading = session.reloadProfile()
  await session.updateUser({ full_name: 'New name' }); gate.resolve(ok(identity())); await reading
  assert.equal(session.getSnapshot().user.full_name, 'New name')
  // This later GET is authoritative for profile; a user-only reload never publishes profile.
  slow = false; await session.updateProfile({ work: 'New details' }); await session.reloadUser()
  assert.equal(session.getSnapshot().profile.work, 'New details')
})

test('late disjoint detail PUT cannot restore stale values for an omitted field', async () => {
  const gate = deferred()
  const { session } = await loggedIn((path, options) => path.endsWith('/me/profile')
    ? JSON.parse(options.body).education ? gate.promise : ok({ ...profile({ work: 'New work' }), user_id: 'u' }) : undefined)
  const old = session.updateProfile({ education: 'New education' }); await session.updateProfile({ work: 'New work' })
  gate.resolve(ok({ ...profile({ education: 'New education' }), user_id: 'u' })); await old
  assert.equal(session.getSnapshot().profile.work, 'New work'); assert.equal(session.getSnapshot().profile.education, 'New education')
})

test('detail session rejects late result after logout/abort; 401 refresh never replays PUT', async () => {
  for (const logout of [true, false]) {
    const gate = deferred(), { session } = await loggedIn(path => path.endsWith('/me/profile') ? gate.promise : undefined)
    const controller = new AbortController(), pending = session.updateProfile({ work: 'Late' }, { signal: controller.signal })
    const rejected = assert.rejects(pending, { name: 'AbortError' })
    if (logout) await session.logout(); else controller.abort()
    gate.resolve(ok({ ...profile({ work: 'Late' }), user_id: 'u' })); await rejected
    assert.equal(session.getSnapshot().profile?.work, logout ? undefined : null)
  }
  const { session, calls } = await loggedIn(path => path.endsWith('/me/profile') ? Response.json({}, { status: 401 }) : undefined)
  await assert.rejects(session.updateProfile({ work: 'New' }), { code: 'RETRY_REQUIRED' })
  assert.equal(calls.filter(item => item.path.endsWith('/me/profile')).length, 1)
})
