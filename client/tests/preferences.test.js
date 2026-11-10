import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { ApiError } from '../src/services/apiClient.js'
import { createPreferenceService, NOTIFICATION_OPTIONS } from '../src/features/settings/preferenceService.js'
import { createPreferenceStore } from '../src/features/settings/preferenceStore.js'
import { createAuthSession } from '../src/features/auth/session.js'

const defaults = Object.fromEntries(NOTIFICATION_OPTIONS.map(option => [option.value, true]))
function deferred() { let resolve; const promise = new Promise(done => { resolve = done }); return { promise, resolve } }

test('preferences send only exposed changes and reject malformed settings', async () => {
  const calls = []
  const service = createPreferenceService({ request: async (path, options) => {
    calls.push({ path, options }); return { data: { ...defaults, messages: false, push_enabled: true, email_enabled: true } }
  } }, 'notifications')
  assert.equal((await service.read()).messages, false)
  await service.save({ messages: false })
  assert.deepEqual(calls[1].options.body, { messages: false })
  await assert.rejects(service.save({ push_enabled: false }), { status: 400 })
  await assert.rejects(createPreferenceService({ request: async () => ({ data: {} }) }, 'notifications').read(), { code: 'INVALID_RESPONSE' })
})
test('preference store locks duplicate saves and reconciles a lost response without replaying writes', async () => {
  const gate = deferred(), seen = []
  let saved = false
  const store = createPreferenceStore({
    read: async () => ({ messages: !saved }),
    save: async changes => { seen.push(changes); await gate.promise; saved = true; throw new ApiError('Network', { status: 0 }) },
  })
  await store.start(); store.edit('messages', false)
  const first = store.save(), duplicate = store.save()
  assert.equal(first, duplicate); assert.equal(store.getSnapshot().busy, true)
  gate.resolve(); await first
  assert.deepEqual(seen, [{ messages: false }])
  assert.equal(store.getSnapshot().values.messages, false)
  assert.equal(store.getSnapshot().needsCheck, false)
  assert.match(store.getSnapshot().notice, /đọc lại/)
  store.dispose()
})
test('failed reconciliation requires an explicit reload before editing or saving again', async () => {
  let reads = 0, writes = 0, offline = true
  const store = createPreferenceStore({
    read: async () => { if (reads++ && offline) throw new ApiError('offline', { status: 0 }); return { messages: true } },
    save: async () => { writes++; throw new ApiError('Lost', { status: 0 }) },
  })
  await store.start(); store.edit('messages', false); await store.save()
  assert.equal(store.getSnapshot().needsCheck, true)
  store.edit('messages', true); await store.save()
  assert.equal(writes, 1)
  offline = false; await store.reload()
  assert.equal(store.getSnapshot().values.messages, true)
  assert.equal(store.getSnapshot().needsCheck, false)
  store.dispose()
})
test('late reads from a disposed preference view cannot overwrite the replacement read', async () => {
  const gate = deferred(); let calls = 0
  const store = createPreferenceStore({ read: async () => ++calls === 1 ? gate.promise : { messages: false } })
  const old = store.start(); store.dispose(); await store.start()
  gate.resolve({ messages: true }); await old
  assert.equal(store.getSnapshot().values.messages, false)
  store.dispose()
})
test('a known preference rejection retains draft and retries only explicit changes', async () => {
  let fail = true
  const store = createPreferenceStore({
    read: async () => ({ a: true, b: true }),
    save: async changes => { assert.deepEqual(changes, { a: false }); if (fail) throw new ApiError('Bad', { status: 400 }); return { a: false, b: true } },
  })
  await store.start(); store.edit('a', false); await store.save()
  assert.equal(store.getSnapshot().baseline.a, true)
  assert.equal(store.getSnapshot().values.a, false)
  fail = false; await store.save(); assert.equal(store.getSnapshot().baseline.a, false)
  store.dispose()
})
test('privacy writes update the authenticated profile and protect against a delayed earlier profile read', async () => {
  const gate = deferred(); let meCalls = 0
  const profile = { phone_number: null, relationship_status: null, education: null, work: null, interests: [], privacy_level: 'PUBLIC' }
  const identity = { account: { account_id: 'a' }, user: { user_id: 'u', full_name: 'Fixture' }, profile }
  const ok = data => Response.json({ success: true, data })
  const session = createAuthSession({ signedOut: { get: () => true, set: () => {} }, fetchImpl: async (url, options) => {
    if (url.endsWith('/auth/login')) return ok({ access_token: 't' })
    if (url.endsWith('/account/me')) return ++meCalls === 1 ? ok(identity) : gate.promise
    if (url.endsWith('/account/me/privacy')) return ok(JSON.parse(options.body))
    return ok({})
  } })
  await session.restore(); await session.login({})
  const read = session.reloadProfile()
  await session.updatePrivacy('PRIVATE')
  gate.resolve(ok(identity)); await read
  assert.equal(session.getSnapshot().profile.privacy_level, 'PRIVATE')
  assert.equal(session.getSnapshot().profile.work, null)
})
test('privacy service uses session methods and logout prevents late privacy publication', async () => {
  const gate = deferred()
  const ok = data => Response.json({ success: true, data })
  const session = createAuthSession({ signedOut: { get: () => true, set: () => {} }, fetchImpl: async url => {
    if (url.endsWith('/auth/login')) return ok({ access_token: 't' })
    if (url.endsWith('/account/me')) return ok({ account: { account_id: 'a' }, user: { user_id: 'u' }, profile: { privacy_level: 'PUBLIC' } })
    if (url.endsWith('/account/me/privacy')) return gate.promise
    return ok({})
  } })
  await session.restore(); await session.login({})
  const writing = createPreferenceService(session, 'privacy').save({ privacy_level: 'FRIENDS' })
  const rejected = assert.rejects(writing, { name: 'AbortError' })
  await session.logout(); gate.resolve(ok({ privacy_level: 'FRIENDS' })); await rejected
  assert.equal(session.getSnapshot().profile, null)
  await setImmediate()
})
