import test from 'node:test'
import assert from 'node:assert/strict'
import { createMatchingInterestsService } from '../src/features/settings/matchingInterestsService.js'

const profile = {
  version: 1,
  declared_interests: ['photography'],
  learned_social_interests: [{ topic_id: 'reading', state: 'normal', affinity_ready: false }],
  learned_dating_preferences: [],
  controls: [{ source: 'dating', topic_id: 'music', state: 'suppressed' }],
}

test('Interest profile endpoint is private and mutations use one explicit source and topic', async () => {
  const calls = []
  const service = createMatchingInterestsService(async (...args) => {
    calls.push(args)
    return { success: true, data: profile }
  })
  const signal = new AbortController().signal
  assert.deepEqual(await service.read(signal), {
    declared: profile.declared_interests,
    learned: { social: profile.learned_social_interests, dating: [] },
    controls: profile.controls,
  })
  await service.update('dating', 'music', 'normal', signal)
  assert.deepEqual(calls, [
    ['/v1/settings/ai-consent/interests', { auth: true, signal }],
    ['/v1/settings/ai-consent/interests', { auth: true, signal, method: 'PUT',
      body: { source: 'dating', topic_id: 'music', state: 'normal' } }],
  ])
})

test('Interest profile response rejects incompatible structures and unknown control sources', async () => {
  for (const change of [
    { version: 2 }, { declared_interests: [42] },
    { learned_social_interests: [{ topic_id: 'reading', state: 'suppressed', affinity_ready: false }] },
    { controls: [{ source: 'evaluation_training', topic_id: 'music', state: 'reduced' }] },
  ]) {
    const service = createMatchingInterestsService(async () => ({ success: true, data: { ...profile, ...change } }))
    await assert.rejects(service.read(), { code: 'INVALID_RESPONSE' })
  }
})
