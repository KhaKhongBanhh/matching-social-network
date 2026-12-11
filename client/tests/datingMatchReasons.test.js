import test from 'node:test'
import assert from 'node:assert/strict'
import { parseSuggestionBatch, describeDatingMatchReasons } from '../src/features/dating/datingMatchReasons.js'

const goal = { schema_version: 2, surface: 'DISCOVER', code: 'COMPATIBLE_GOALS' }
const interest = { schema_version: 2, surface: 'DISCOVER', code: 'SHARED_INTERESTS', count: 1, interest_tag_id: 'photography' }
const catalog = {
  goalsById: new Map([['long_term', 'Mối quan hệ lâu dài']]),
  tagsById: new Map([['photography', 'Nhiếp ảnh']]),
}
const profile = { dating_goal: 'long_term', interest_tags: ['photography', 'art'], match_reasons: [goal, interest] }

test('Discovery accepts opaque cursor metadata and keeps the original response shape usable', () => {
  assert.deepEqual(parseSuggestionBatch({ batch: 'Ab_1.next-A', next_batch: 'C-2.signature' }),
    { batch: 'Ab_1.next-A', nextBatch: 'C-2.signature' })
  assert.deepEqual(parseSuggestionBatch({ super_like_quota: { remaining: 1 } }), { batch: null, nextBatch: null })
  assert.deepEqual(parseSuggestionBatch({ batch: ['x'], next_batch: ' spaces ' }), { batch: null, nextBatch: null })
})

test('Discovery localizes the two public reasons from their structured evidence and de-duplicates a reason code', () => {
  assert.deepEqual(describeDatingMatchReasons({ ...profile, match_reasons: [goal, goal, interest] }, catalog), [
    { code: 'COMPATIBLE_GOALS', text: 'Hai bạn có mục tiêu hẹn hò tương thích.' },
    { code: 'SHARED_INTERESTS', text: 'Hai bạn đều thích nhiếp ảnh.' },
  ])
  assert.deepEqual(describeDatingMatchReasons({ ...profile, match_reasons: [{ ...interest, count: 2 }] }, catalog), [])
  assert.deepEqual(describeDatingMatchReasons({ ...profile, match_reasons: [{ ...goal, code: 'SHARED_INTERESTS', count: 2 }] }, catalog),
    [{ code: 'SHARED_INTERESTS', text: 'Hai bạn có 2 sở thích chung.' }])
})

test('Discovery ignores absent reasons, unsupported surfaces and private or inconsistent evidence', () => {
  for (const match_reasons of [undefined, null, 'raw text', [
    { ...goal, schema_version: 1 },
    { ...goal, surface: 'INCOMING_LIKES' },
    { ...goal, text: 'Injected explanation' },
    { ...goal, code: 'PEER_REJECTED' },
    { ...interest, interest_tag_id: 'secret' },
    { ...interest, consent: true },
    { ...interest, count: 3 },
  ]]) assert.deepEqual(describeDatingMatchReasons({ ...profile, match_reasons }, catalog), [])
  assert.deepEqual(describeDatingMatchReasons({ ...profile, dating_goal: null, interest_tags: [] }, catalog), [])
  assert.deepEqual(describeDatingMatchReasons(profile, undefined), [])
})

test('A learned reason shows only a catalog label the candidate declares and discards private fields', () => {
  const learned = { schema_version: 3, surface: 'DISCOVER', code: 'LEARNED_INTEREST_MATCH', interest_tag_id: 'photography' }
  assert.deepEqual(describeDatingMatchReasons({ ...profile, match_reasons: [learned, learned] }, catalog), [{
    code: 'LEARNED_INTEREST_MATCH',
    text: 'Bạn đang quan tâm đến nhiếp ảnh. Người này cũng chọn nhiếp ảnh trong hồ sơ Hẹn hò.',
  }])
  for (const reason of [
    { ...learned, schema_version: 2 }, { ...learned, interest_tag_id: 'camping' }, { ...learned, surface: 'INCOMING_LIKES' },
    { ...learned, source: 'social' }, { ...learned, consent_epoch: 2 }, { ...learned, interest_score: 0.82 },
  ]) assert.deepEqual(describeDatingMatchReasons({ ...profile, match_reasons: [reason] }, catalog), [])
})
