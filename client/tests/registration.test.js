import test from 'node:test'
import assert from 'node:assert/strict'
import { createRegistrationService, registrationFieldErrors, validateRegistration } from '../src/features/auth/registrationService.js'

const values = { full_name: ' Người thử ', username: ' new_user ', email: ' user@example.test ', password: 'Testing123!', confirm_password: 'Testing123!' }
test('registration validates the server contract and keeps password whitespace', async () => {
  assert.deepEqual(validateRegistration(values), {})
  assert.deepEqual(Object.keys(validateRegistration({ full_name: '', username: 'bad name', email: 'bad', password: 'short', confirm_password: '' })), ['full_name', 'username', 'email', 'password', 'confirm_password'])
  const calls = []
  const service = createRegistrationService({ request: async (path, options) => {
    calls.push({ path, options })
    return { data: { account_id: 'a', username: 'new_user', email: 'user@example.test', is_email_verified: false } }
  } })
  assert.deepEqual(await service.register(values), { email: 'user@example.test' })
  assert.equal(calls[0].path, '/v1/auth/register')
  assert.equal(calls[0].options.body.username, 'new_user')
  assert.equal(calls[0].options.body.password, values.password)
  assert.equal(calls[0].options.auth, undefined)
})
test('a lost registration response is propagated once, malformed success cannot claim an account', async () => {
  let calls = 0
  const error = new Error('Network')
  const service = createRegistrationService({ request: async () => { calls++; throw error } })
  await assert.rejects(service.register(values), error)
  assert.equal(calls, 1)
  await assert.rejects(createRegistrationService({ request: async () => ({ data: {} }) }).register(values), { code: 'INVALID_RESPONSE' })
  assert.deepEqual(registrationFieldErrors({ status: 409, message: 'Email đã được sử dụng' }), { email: 'Email đã được sử dụng.' })
})
