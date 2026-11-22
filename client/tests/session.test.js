import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { createAuthSession } from '../src/features/auth/session.js'
import { safeReturnTo } from '../src/features/auth/returnTo.js'
import { loginFieldErrors, validateLogin } from '../src/features/auth/loginValidation.js'

const identity = { account: { account_id: 'demo', username: 'demo', email: 'demo@example.test' }, user: { full_name: 'Bạn thử nghiệm' }, profile: {} }
const ok = data => Response.json({ success: true, data })
const unauthorized = () => Response.json({ success: false, message: 'Phiên không hợp lệ' }, { status: 401 })
function deferred() {
  let resolve
  const promise = new Promise(done => { resolve = done })
  return { promise, resolve }
}

function harness(handler = () => undefined, options = {}) {
  let marker = true
  const calls = []
  const signedOut = { get: () => marker, set: value => { marker = value } }
  const session = createAuthSession({
    signedOut, ...options,
    fetchImpl: async (url, init) => {
      const call = { path: url.replace('/api', ''), method: init.method, token: init.headers.get('Authorization'), init }
      calls.push(call)
      const response = await handler(call, calls)
      if (response !== undefined) return response
      if (call.path === '/v1/auth/login') return ok({ access_token: 'initial-token' })
      if (call.path === '/v1/account/me') return ok(identity)
      if (call.path === '/v1/auth/refresh-token') return ok({ access_token: 'rotated-token' })
      return ok({ done: true })
    },
  })
  return { session, calls, signedOut }
}

async function login(session) {
  await session.restore()
  await session.login({ email: 'demo@example.test', password: 'Test123!' })
}

test('StrictMode restores exactly once and only publishes identity after /me', async () => {
  const gate = deferred()
  const { session, calls } = harness(async call => {
    if (call.path === '/v1/account/me') return gate.promise
  }, { signedOut: { get: () => false, set() {} } })
  const first = session.restore()
  const second = session.restore()
  assert.equal(first, second)
  await setImmediate()
  assert.equal(session.getSnapshot().status, 'checking')
  assert.equal(session.getSnapshot().user, null)
  gate.resolve(ok(identity))
  await first
  assert.equal(session.getSnapshot().status, 'authenticated')
  assert.equal(calls.filter(call => call.path === '/v1/auth/refresh-token').length, 1)
  assert.equal(calls.find(call => call.path === '/v1/account/me').token, 'Bearer rotated-token')
  await session.restore()
  assert.equal(calls.length, 2)
  assert.equal(JSON.stringify(session.getSnapshot()).includes('rotated-token'), false)
})

test('missing/invalid refresh cookie produces a guest without retrying', async () => {
  const { session, calls } = harness(() => unauthorized(), { signedOut: { get: () => false, set() {} } })
  await session.restore()
  assert.equal(session.getSnapshot().status, 'guest')
  assert.equal(calls.length, 1)
})

test('offline restoration is an error, not a fake logout, and can recover', async () => {
  let offline = true
  const { session } = harness(() => { if (offline) throw new TypeError('offline') }, { signedOut: { get: () => false, set() {} } })
  await session.restore()
  assert.equal(session.getSnapshot().status, 'error')
  assert.equal(session.getSnapshot().error.code, 'NETWORK_ERROR')
  offline = false
  await session.restore({ retry: true })
  assert.equal(session.getSnapshot().status, 'authenticated')
})

test('login reads /me instead of trusting the login response user and deduplicates submit', async () => {
  const gate = deferred()
  const { session, calls, signedOut } = harness(call => call.path === '/v1/auth/login' ? gate.promise : undefined)
  await session.restore()
  const first = session.login({ email: 'demo@example.test', password: 'Test123!' })
  const second = session.login({ email: 'demo@example.test', password: 'Test123!' })
  assert.equal(first, second)
  gate.resolve(ok({ access_token: 'initial-token', user: { full_name: 'do not trust this' } }))
  await first
  assert.equal(session.getSnapshot().user.full_name, identity.user.full_name)
  assert.equal(signedOut.get(), false)
  assert.equal(calls.filter(call => call.path === '/v1/auth/login').length, 1)
})

test('wrong password and unverified/disabled account surface server errors without refresh', async () => {
  for (const status of [401, 403]) {
    const { session, calls } = harness(call => call.path === '/v1/auth/login'
      ? Response.json({ success: false, message: 'Thông báo từ backend' }, { status }) : undefined)
    await session.restore()
    await assert.rejects(session.login({ email: 'demo@example.test', password: 'wrong' }), { status, message: 'Thông báo từ backend' })
    assert.equal(session.getSnapshot().status, 'guest')
    assert.equal(calls.length, 1)
  }
})

test('failure to load /me never grants access or publishes a partial identity', async () => {
  const { session } = harness(call => call.path === '/v1/account/me' ? unauthorized() : undefined)
  await session.restore()
  await assert.rejects(session.login({ email: 'demo@example.test', password: 'Test123!' }), { status: 401 })
  assert.equal(session.getSnapshot().status, 'guest')
  assert.equal(session.getSnapshot().user, null)
})

test('simultaneous 401s share one refresh and each GET retries once', async () => {
  const gate = deferred()
  const { session, calls } = harness(call => {
    if (call.path === '/v1/auth/refresh-token') return gate.promise
    if (call.path === '/v1/posts/feed' && call.token === 'Bearer initial-token') return unauthorized()
  })
  await login(session)
  const requests = Array.from({ length: 3 }, () => session.request('/v1/posts/feed', { auth: true }))
  await setImmediate()
  assert.equal(calls.filter(call => call.path === '/v1/auth/refresh-token').length, 1)
  gate.resolve(ok({ access_token: 'rotated-token' }))
  await Promise.all(requests)
  assert.equal(calls.filter(call => call.path === '/v1/posts/feed').length, 6)
  assert.equal(session.getSnapshot().status, 'authenticated')
})

test('late 401 using old token reuses the already rotated token', async () => {
  const late = deferred()
  let initialCalls = 0
  const { session, calls } = harness(call => {
    if (call.path === '/feed' && call.token === 'Bearer initial-token') {
      initialCalls += 1
      return initialCalls === 1 ? late.promise : unauthorized()
    }
  })
  await login(session)
  const slow = session.request('/feed', { auth: true })
  await session.request('/feed', { auth: true })
  late.resolve(unauthorized())
  await slow
  assert.equal(calls.filter(call => call.path === '/v1/auth/refresh-token').length, 1)
})

test('no protected retry uses a rotated token before its identity check completes', async () => {
  const identityCheck = deferred()
  const { session, calls } = harness(call => {
    if (call.path === '/feed' && call.token === 'Bearer initial-token') return unauthorized()
    if (call.path === '/v1/account/me' && call.token === 'Bearer rotated-token') return identityCheck.promise
  })
  await login(session)
  const first = session.request('/feed', { auth: true })
  await setImmediate()
  const second = session.request('/feed', { auth: true })
  await setImmediate()
  assert.equal(calls.filter(call => call.path === '/feed').length, 2)
  identityCheck.resolve(ok(identity))
  await Promise.all([first, second])
  assert.equal(calls.filter(call => call.path === '/feed').length, 4)
  assert.equal(calls.filter(call => call.path === '/v1/auth/refresh-token').length, 1)
})

test('a repeated 401 ends the session instead of creating a retry loop', async () => {
  const { session, calls } = harness(call => call.path === '/feed' ? unauthorized() : undefined)
  await login(session)
  await assert.rejects(session.request('/feed', { auth: true }), { status: 401 })
  assert.equal(session.getSnapshot().status, 'guest')
  assert.equal(calls.filter(call => call.path === '/feed').length, 2)
  assert.equal(calls.filter(call => call.path === '/v1/auth/refresh-token').length, 1)
})

test('invalid refresh ends the session and does not retry the protected request', async () => {
  const { session, calls } = harness(call => ['/feed', '/v1/auth/refresh-token'].includes(call.path) ? unauthorized() : undefined)
  await login(session)
  await assert.rejects(session.request('/feed', { auth: true }), { status: 401 })
  assert.equal(session.getSnapshot().status, 'guest')
  assert.equal(calls.filter(call => call.path === '/feed').length, 1)
})

test('403 and network failures never replay writes or trigger refresh', async () => {
  for (const failure of ['forbidden', 'network']) {
    const { session, calls } = harness(call => {
      if (call.path !== '/write') return
      if (failure === 'network') throw new TypeError('offline')
      return Response.json({ message: 'Forbidden' }, { status: 403 })
    })
    await login(session)
    await assert.rejects(session.request('/write', { method: 'POST', auth: true, body: { example: true } }))
    assert.equal(session.getSnapshot().status, 'authenticated')
    assert.equal(calls.filter(call => call.path === '/write').length, 1)
    assert.equal(calls.filter(call => call.path === '/v1/auth/refresh-token').length, 0)
  }
})

test('a 401 on mutation refreshes credentials but requires an explicit user retry', async () => {
  const { session, calls } = harness(call => call.path === '/write' ? unauthorized() : undefined)
  await login(session)
  await assert.rejects(session.request('/write', { method: 'POST', auth: true }), { code: 'RETRY_REQUIRED' })
  assert.equal(session.getSnapshot().status, 'authenticated')
  assert.equal(calls.filter(call => call.path === '/write').length, 1)
})

test('one caller cancellation does not abort another callers shared refresh', async () => {
  const gate = deferred()
  const { session, calls } = harness(call => {
    if (call.path === '/v1/auth/refresh-token') return gate.promise
    if (call.path === '/feed' && call.token === 'Bearer initial-token') return unauthorized()
  })
  await login(session)
  const controller = new AbortController()
  const first = assert.rejects(session.request('/feed', { auth: true, signal: controller.signal }), { name: 'AbortError' })
  const second = session.request('/feed', { auth: true })
  await setImmediate()
  controller.abort()
  gate.resolve(ok({ access_token: 'rotated-token' }))
  await Promise.all([first, second])
  assert.equal(session.getSnapshot().status, 'authenticated')
  assert.equal(calls.filter(call => call.path === '/v1/auth/refresh-token').length, 1)
})

test('logout clears identity immediately and ignores late protected responses', async () => {
  const gate = deferred()
  const { session } = harness(call => call.path === '/slow' ? gate.promise : undefined)
  await login(session)
  const late = assert.rejects(session.request('/slow', { auth: true }), { name: 'AbortError' })
  const loggingOut = session.logout()
  assert.equal(session.getSnapshot().user, null)
  assert.equal(session.getSnapshot().status, 'signing-out')
  await loggingOut
  gate.resolve(ok({ private: 'stale' }))
  await late
  assert.equal(session.getSnapshot().status, 'guest')
})

test('logout waits for in-flight refresh and revokes its fresh token without restoring identity', async () => {
  const gate = deferred()
  const { session, calls } = harness(call => {
    if (call.path === '/feed') return unauthorized()
    if (call.path === '/v1/auth/refresh-token') return gate.promise
  })
  await login(session)
  const protectedRequest = assert.rejects(session.request('/feed', { auth: true }), { name: 'AbortError' })
  await setImmediate()
  const out = session.logout()
  assert.equal(out, session.logout())
  gate.resolve(ok({ access_token: 'late-rotation' }))
  await Promise.all([protectedRequest, out])
  assert.equal(calls.find(call => call.path === '/v1/auth/logout').token, 'Bearer late-rotation')
  assert.equal(session.getSnapshot().status, 'guest')
})

test('late login cannot sign back in after logout', async () => {
  const gate = deferred()
  const { session, calls } = harness(call => call.path === '/v1/auth/login' ? gate.promise : undefined)
  await session.restore()
  const signingIn = assert.rejects(session.login({ email: 'demo@example.test', password: 'Test123!' }), { name: 'AbortError' })
  await setImmediate()
  const out = session.logout()
  gate.resolve(ok({ access_token: 'late-login-token' }))
  await Promise.all([signingIn, out])
  assert.equal(session.getSnapshot().status, 'guest')
  assert.equal(calls.filter(call => call.path === '/v1/account/me').length, 0)
  assert.equal(calls.find(call => call.path === '/v1/auth/logout').token, 'Bearer late-login-token')
})

test('offline logout is explicit, blocks restore across reload, and login clears the marker', async () => {
  const { session, signedOut } = harness(call => { if (call.path === '/v1/auth/logout') throw new TypeError('offline') })
  await login(session)
  await session.logout()
  assert.equal(session.getSnapshot().status, 'guest')
  assert.match(session.getSnapshot().notice, /Máy chủ chưa xác nhận/)
  assert.equal(signedOut.get(), true)
  const reloaded = createAuthSession({ signedOut, fetchImpl: () => assert.fail('must not restore an explicitly signed-out tab') })
  await reloaded.restore()
  assert.equal(reloaded.getSnapshot().status, 'guest')
  await session.login({ email: 'demo@example.test', password: 'Test123!' })
  assert.equal(signedOut.get(), false)
})

test('logout with expired access token refreshes then revokes once', async () => {
  const { session, calls } = harness(call => call.path === '/v1/auth/logout' && call.token === 'Bearer initial-token' ? unauthorized() : undefined)
  await login(session)
  await session.logout()
  assert.equal(session.getSnapshot().notice, null)
  assert.equal(calls.filter(call => call.path === '/v1/auth/logout').length, 2)
  assert.equal(calls.filter(call => call.path === '/v1/auth/refresh-token').length, 1)
})

test('offline refresh hides private identity and offers restoration retry', async () => {
  let offline = true
  const { session } = harness(call => {
    if (call.path === '/feed') return unauthorized()
    if (call.path === '/v1/auth/refresh-token' && offline) throw new TypeError('offline')
  })
  await login(session)
  await assert.rejects(session.request('/feed', { auth: true }), { code: 'NETWORK_ERROR' })
  assert.equal(session.getSnapshot().status, 'error')
  assert.equal(session.getSnapshot().user, null)
  offline = false
  await session.restore({ retry: true })
  assert.equal(session.getSnapshot().status, 'authenticated')
})

test('a shared cookie changed to another account cannot retain the old identity', async () => {
  let switchedAccount = false
  const { session, calls } = harness(call => {
    if (call.path === '/feed') return unauthorized()
    if (call.path === '/v1/account/me' && switchedAccount) {
      return ok({ ...identity, account: { ...identity.account, account_id: 'someone-else' } })
    }
  })
  await login(session)
  switchedAccount = true
  await assert.rejects(session.request('/feed', { auth: true }), { code: 'ACCOUNT_CHANGED' })
  assert.equal(session.getSnapshot().status, 'guest')
  assert.equal(session.getSnapshot().user, null)
  assert.equal(calls.filter(call => call.path === '/feed').length, 1)
})

test('redirects only return to known local pages', () => {
  for (const value of ['https://evil.test', '//evil.test', '/\\evil.test', '/login', '/register', '/feed\n', null, {}, '/%2f%2fevil.test']) {
    assert.equal(safeReturnTo(value), '/feed')
  }
  assert.equal(safeReturnTo('/profile?tab=about#details'), '/profile?tab=about#details')
})

test('login validation matches login rules and maps actual backend field errors', () => {
  assert.deepEqual(validateLogin({ email: '', password: '' }), { email: 'Vui lòng nhập email.', password: 'Vui lòng nhập mật khẩu.' })
  assert.ok(validateLogin({ email: 'invalid', password: 'x' }).email)
  assert.deepEqual(validateLogin({ email: ' demo@example.test ', password: 'short' }), {})
  assert.deepEqual(loginFieldErrors({ errors: [{ field: 'email', message: 'Email không hợp lệ' }, { field: 'other', message: 'ignore' }] }), { email: 'Email không hợp lệ' })
})
