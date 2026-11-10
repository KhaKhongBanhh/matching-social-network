import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { createRecoveryService, recoveryErrors } from '../src/features/auth/recoveryService.js'

test('recovery validates OTP and passwords without trimming password content', () => {
  const values = { email: ' a@example.test ', otp: ' 012345 ', new_password: 'Password123! ', confirm_password: 'Password123! ' }
  assert.deepEqual(recoveryErrors('reset', values), {})
  assert.deepEqual(recoveryErrors('otp', values), {})
  assert.ok(recoveryErrors('otp', { ...values, otp: '12345' }).otp)
  assert.ok(recoveryErrors('reset', { ...values, confirm_password: '' }).confirm_password)
})
test('recovery forwards signals, keeps tokens out of URLs, rejects malformed results and never replays failures', async () => {
  const calls = [], signal = new AbortController().signal, token = 'a'.repeat(64)
  const service = createRecoveryService({ request: async (path, options) => { calls.push({ path, options }); return { data: { reset_token: token } } } })
  await service.send(' a@example.test ', signal)
  assert.equal(await service.verify(' a@example.test ', ' 123456 ', signal), token)
  await service.reset(token, { new_password: 'Password123!', confirm_password: 'Password123!' }, signal)
  assert.ok(calls.every(({ options }) => options.method === 'POST' && options.signal === signal))
  assert.equal(calls[2].options.body.reset_token, token)
  assert.ok(!calls[2].path.includes(token))
  let count = 0
  const failed = createRecoveryService({ request: async () => { count++; throw new Error('Lost response') } })
  await assert.rejects(failed.reset(token, {}, signal))
  assert.equal(count, 1)
  await assert.rejects(createRecoveryService({ request: async () => ({ data: {} }) }).verify('a@example.test', '123456'), { code: 'INVALID_RESPONSE' })
})
test('recovery IP limits enforce a fixed window and isolate callers', () => {
  const require = createRequire(import.meta.url)
  const { createRecoveryLimiter } = require('../../server/middlewares/recoveryLimiter.js')
  let time = 0, passed = 0, status = null
  const headers = {}
  const res = { set: (key, value) => { headers[key] = value }, status: code => { status = code; return res }, json: () => {} }
  const limit = createRecoveryLimiter(2, { now: () => time })
  limit({ ip: 'first' }, res, () => passed++)
  limit({ ip: 'first' }, res, () => passed++)
  limit({ ip: 'first' }, res, () => passed++)
  assert.equal(passed, 2); assert.equal(status, 429); assert.equal(headers['Retry-After'], '900')
  limit({ ip: 'other' }, res, () => passed++)
  time = 900000
  limit({ ip: 'first' }, res, () => passed++)
  assert.equal(passed, 4)
})
