import test from 'node:test'
import assert from 'node:assert/strict'
import { createMatchingConsentService } from '../src/features/settings/matchingConsentService.js'

const scopes = {
  dating_personalization: { granted: false, epoch: 0 },
  social_personalization: { granted: false, epoch: 0 },
  evaluation_training: { granted: false, epoch: 0 },
}
const envelope = saved => ({ success: true, data: { version: 1, scopes: saved } })

test('matching consent reads independent scopes and writes one expected epoch', async () => {
  const calls = []
  const signal = new AbortController().signal
  const granted = { ...scopes, dating_personalization: { granted: true, epoch: 1 } }
  const service = createMatchingConsentService(async (path, options) => {
    calls.push({ path, options })
    return envelope(options.method === 'PUT' ? granted : scopes)
  })
  assert.deepEqual(await service.read(signal), scopes)
  assert.deepEqual(await service.update('dating_personalization', true, 0, signal), granted)
  assert.deepEqual(calls, [
    { path: '/v1/settings/ai-consent/scopes', options: { auth: true, signal } },
    { path: '/v1/settings/ai-consent/scopes', options: {
      auth: true, signal, method: 'PUT', body: { scope: 'dating_personalization', granted: true, expected_epoch: 0 },
    } },
  ])
})

test('matching consent never substitutes legacy, malformed or unconfirmed state for scoped settings', async () => {
  for (const response of [
    { success: true, data: { is_consented: true } },
    envelope({ dating_personalization: scopes.dating_personalization }),
    envelope({ ...scopes, social_personalization: { granted: 'false', epoch: 1 } }),
    envelope({ ...scopes, evaluation_training: { granted: false, epoch: -1 } }),
    { ...envelope(scopes), success: false },
  ]) {
    const service = createMatchingConsentService(async () => response)
    await assert.rejects(service.read(), { code: 'INVALID_RESPONSE' })
  }
  const failure = Object.assign(new Error('Conflict'), { status: 409 })
  let calls = 0
  const service = createMatchingConsentService(async () => { calls++; throw failure })
  await assert.rejects(service.update('social_personalization', false, 1), failure)
  assert.equal(calls, 1)
})
