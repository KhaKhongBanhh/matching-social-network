import test from 'node:test'
import assert from 'node:assert/strict'
import { createSettingsService, passwordChangeErrors } from '../src/features/settings/settingsService.js'

const values = { current_password: 'OldPassword123!', new_password: 'NewPassword123!', confirm_password: 'NewPassword123!' }
const session = { token_id: 's1', is_current: true, device_info: { device: 'Desktop', browser: 'Chrome', os: 'Windows' }, created_at: '2026-11-07T00:00:00Z' }
test('settings refuses invalid passwords, malformed sessions and revoking the current session', async () => {
  assert.deepEqual(passwordChangeErrors(values), {})
  assert.ok(passwordChangeErrors({ ...values, current_password: '' }).current_password)
  assert.ok(passwordChangeErrors({ ...values, new_password: values.current_password }).new_password)
  for (const rows of [[{ ...session, is_current: 'yes' }], [session, session], [{ ...session, device_info: {} }]]) {
    await assert.rejects(createSettingsService({ request: async () => ({ data: rows }) }).sessions(), { code: 'INVALID_RESPONSE' })
  }
  let calls = 0
  const service = createSettingsService({ request: async () => { calls++; return { data: [session] } } })
  assert.deepEqual(await service.sessions(), [session])
  assert.throws(() => service.revoke(session), { status: 400 })
  assert.equal(calls, 1)
  await assert.rejects(createSettingsService({ request: async () => null }).changePassword(values), { code: 'INVALID_RESPONSE' })
})
test('settings uses authenticated endpoints, forwards cancellation and performs each write once', async () => {
  const calls = [], signal = new AbortController().signal
  const service = createSettingsService({ request: async (path, options) => { calls.push({ path, options }); throw new Error('Lost response') } })
  await assert.rejects(service.revoke({ ...session, is_current: false }, signal))
  await assert.rejects(service.revoke('others', signal))
  await assert.rejects(service.changePassword(values, signal))
  assert.deepEqual(calls.map(call => call.path), ['/v1/settings/sessions/s1', '/v1/settings/sessions', '/v1/auth/change-password'])
  assert.ok(calls.every(call => call.options.auth && call.options.signal === signal))
  assert.deepEqual(calls[2].options.body, values)
})
