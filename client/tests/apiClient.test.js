import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createApiClient } from '../src/services/apiClient.js'

test('preserves envelope/meta, encodes query and includes refresh cookie', async () => {
  const payload = { success: true, data: [], meta: { page: 1 } }
  const client = createApiClient({ fetchImpl: async (url, options) => {
    assert.equal(url, '/api/v1/posts/feed?q=c%C3%A0+ph%C3%AA&page=1')
    assert.equal(options.credentials, 'include')
    assert.equal(options.headers.get('Authorization'), null)
    return Response.json(payload)
  } })
  assert.deepEqual(await client.request('/v1/posts/feed', { query: { q: 'cà phê', page: 1, ignored: null } }), payload)
})

test('protected requests require token and use current token getter', async () => {
  let token = null
  const client = createApiClient({ getAccessToken: () => token, fetchImpl: async (_, options) => {
    assert.equal(options.headers.get('Authorization'), 'Bearer new-token')
    return Response.json({ success: true })
  } })
  await assert.rejects(client.request('/v1/account/me', { auth: true }), { status: 401, code: 'AUTH_REQUIRED' })
  token = 'new-token'
  await client.request('/v1/account/me', { auth: true })
})

test('JSON bodies serialize once; backend validation errors stay available', async () => {
  const errors = [{ path: 'email', msg: 'Email không hợp lệ' }]
  const client = createApiClient({ fetchImpl: async (_, options) => {
    assert.equal(options.method, 'POST')
    assert.equal(options.headers.get('Content-Type'), 'application/json')
    assert.equal(options.body, '{"email":"invalid"}')
    return Response.json({ success: false, message: 'Dữ liệu không hợp lệ', errors }, { status: 422 })
  } })
  await assert.rejects(client.request('/v1/auth/login', { method: 'POST', body: { email: 'invalid' } }), error => {
    assert.equal(error.status, 422)
    assert.deepEqual(error.errors, errors)
    assert.equal(error.message, 'Dữ liệu không hợp lệ')
    return true
  })
})

test('multipart uploads let the browser generate the boundary', async () => {
  const form = new FormData()
  form.append('content', 'hello')
  const client = createApiClient({ fetchImpl: async (_, options) => {
    assert.equal(options.body, form)
    assert.equal(options.headers.has('Content-Type'), false)
    return new Response(null, { status: 204 })
  } })
  assert.equal(await client.request('/v1/posts', { method: 'POST', body: form, headers: { 'Content-Type': 'bad' } }), null)
})

test('network failures and HTML proxy errors are actionable, not raw HTML', async () => {
  const offline = createApiClient({ fetchImpl: async () => { throw new TypeError('Failed to fetch') } })
  await assert.rejects(offline.request('/health'), { code: 'NETWORK_ERROR', status: 0 })
  const html = createApiClient({ fetchImpl: async () => new Response('<html>Vite fallback</html>') })
  await assert.rejects(html.request('/health'), { code: 'INVALID_RESPONSE' })
})

test('timeouts abort the transport; caller cancellation stays cancellation', async () => {
  const waitForAbort = async (_, options) => new Promise((_, reject) => {
    if (options.signal.aborted) reject(options.signal.reason)
    else options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true })
  })
  const client = createApiClient({ fetchImpl: waitForAbort, timeoutMs: 10 })
  await assert.rejects(client.request('/health'), { code: 'TIMEOUT' })
  const caller = new AbortController()
  caller.abort()
  await assert.rejects(client.request('/health', { signal: caller.signal }), { name: 'AbortError' })
})

test('requests cannot escape configured backend via endpoint', async () => {
  const client = createApiClient({ fetchImpl: () => assert.fail('must not send request') })
  for (const path of ['https://example.com', '//example.com', '/../../elsewhere', '/\\example.com', '/health#fragment', '/%2e%2e/elsewhere', '/%2fexample.com']) {
    await assert.rejects(client.request(path), TypeError)
  }
})
