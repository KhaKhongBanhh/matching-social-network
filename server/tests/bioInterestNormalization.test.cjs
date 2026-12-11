'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizeBioInterests, withNormalizedSharedInterests, bioHash } =
  require('../modules/dating/helpers/bioInterestNormalization');
const { createGeminiRequest } = require('../modules/dating/helpers/bioGeminiRequest');
const { rankCandidates } = require('../modules/dating/helpers/matchingRanker');
const { rankBySharedInterests } = require('../modules/dating/helpers/sharedInterestRanking');

const profiles = [{ id: 'viewer', bio: 'Tôi thích đạp xe và nấu ăn.' },
  { id: 'candidate', bio: 'Thích cycling và tự vào bếp.' }];
const extraction = { profiles: [
  { index: 1, interests: [{ tag: 'cycling', evidence: 'cycling' }, { tag: 'cooking', evidence: 'tự vào bếp' }] },
  { index: 0, interests: [{ tag: 'cycling', evidence: 'đạp xe' }, { tag: 'cooking', evidence: 'nấu ăn' }] },
] };
const reply = data => ({ ok: true, json: async () => ({ choices: [{ finish_reason: 'stop',
  message: { content: JSON.stringify(data) } }] }) });

test('Gemini structured extraction supports evidence schema and combines inferred tags once per interest', async () => {
  const gateway = createGeminiRequest({ key: 'test-only', maxOutputTokens: 1800, request: async (_, options) => {
    const input = JSON.parse(options.body);
    assert.ok(input.generationConfig.responseJsonSchema.properties.profiles);
    assert.ok(!/enum|minItems|maxItems|minimum|maximum/.test(JSON.stringify(input.generationConfig.responseJsonSchema)));
    assert.equal(input.generationConfig.maxOutputTokens, 1800);
    assert.ok(!options.body.includes('candidate'));
    assert.ok(!options.body.includes('viewer'));
    return { ok: true, status: 200, json: async () => ({
      candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(extraction) }] } }],
    }) };
  } });
  const normalized = await normalizeBioInterests(profiles, { request: gateway.send });
  assert.equal(normalized.size, 2);
  const viewer = { ...profiles[0], dating_goal: 'get_to_know', interest_tags: ['cycling'] };
  const candidates = [
    { ...profiles[1], dating_profile_id: 'candidate', reciprocal_fit: true, interest_tags: ['cycling'] },
    { id: 'one', dating_profile_id: 'one', reciprocal_fit: true, interest_tags: ['cycling'] },
  ];
  const ranked = rankCandidates(viewer, candidates, { limit: 2, seed: 'test' }).ranked;
  const output = rankBySharedInterests(withNormalizedSharedInterests(viewer, ranked, normalized));
  assert.equal(output[0].candidate.id, 'candidate');
  assert.deepEqual(output[0].features.normalizedSharedTags, ['cooking', 'cycling']);
  assert.deepEqual(output[0].features.sharedTags, ['cycling']);
  assert.ok(ranked.every(e => e.features.normalizedSharedTags === undefined));
  const updated = ranked.map(e => ({ ...e, candidate: { ...e.candidate, bio: 'Bio đã đổi' } }));
  const stale = withNormalizedSharedInterests(viewer, updated, normalized);
  assert.ok(stale.every(e => e.features.normalizedSharedTags.join() === 'cycling'));
  const changedViewer = withNormalizedSharedInterests({ ...viewer, bio: 'Chỉ thích đạp xe' }, ranked, normalized);
  assert.ok(changedViewer.every(e => e.features.normalizedSharedTags.join() === 'cycling'));
});

test('bad indices, tags, fabricated evidence, duplicates and API errors discard the extraction', async () => {
  const malformed = [
    { profiles: [extraction.profiles[0]] },
    { profiles: [extraction.profiles[0], extraction.profiles[0]] },
    { profiles: [{ index: 0, interests: [{ tag: 'unknown', evidence: 'đạp xe' }] }, extraction.profiles[0]] },
    { profiles: [{ index: 0, interests: [{ tag: 'cycling', evidence: 'made up' }] }, extraction.profiles[0]] },
    { profiles: [{ index: 0, interests: [{ tag: 'cycling', evidence: 'đạp xe' },
      { tag: 'cycling', evidence: 'đạp xe' }] }, extraction.profiles[0]] },
  ];
  for (const payload of malformed) {
    assert.equal(await normalizeBioInterests(profiles, { request: async () => reply(payload) }), null);
  }
  assert.equal(await normalizeBioInterests(profiles, { request: async () => ({ ok: false }) }), null);
  assert.equal(await normalizeBioInterests(profiles, { request: async () => { throw Error('network'); } }), null);
  const viewer = { id: 'v', bio: '', interest_tags: ['cycling'] };
  const ranked = [{ candidate: { dating_profile_id: 'c', bio: '', interest_tags: ['cycling'] },
    features: { sharedTags: ['cycling'], reversePreference: true } }];
  assert.deepEqual(withNormalizedSharedInterests(viewer, ranked, null)[0].features.normalizedSharedTags, ['cycling']);
});

test('evidence of eating baked goods alone cannot add baking to a profile', async () => {
  const profiles = [
    { id: 'my', bio: 'Mình thích ăn bánh ngọt và nghe nhạc. Việc làm bánh giao cho chị mình.' },
    { id: 'nam', bio: 'Cuối tuần mình tự nướng bánh mì.' },
    { id: 'sam', bio: 'I enjoy eating cookies.' },
    { id: 'kim', bio: 'I enjoy baking cookies.' },
  ];
  const extracted = await normalizeBioInterests(profiles, { request: async () => reply({ profiles: [
    { index: 0, interests: [{ tag: 'baking', evidence: 'thích ăn bánh ngọt' },
      { tag: 'music', evidence: 'nghe nhạc' }] },
    { index: 1, interests: [{ tag: 'baking', evidence: 'tự nướng bánh mì' }] },
    { index: 2, interests: [{ tag: 'baking', evidence: 'I enjoy eating cookies.' }] },
    { index: 3, interests: [{ tag: 'baking', evidence: 'I enjoy baking cookies.' }] },
  ] }) });
  assert.deepEqual([...extracted.values()].map(p => p.interests.map(i => i.tag)), [
    ['music'], ['baking'], [], ['baking'],
  ]);
});

test('preview keeps verified interests from a mixed response and rejects an entirely invalid extraction', async () => {
  const options = { discardInvalidInterests: true };
  const status = [];
  const mixed = {
    profiles: [
      { index: 0, interests: [
        { tag: 'unknown', evidence: 'đạp xe' },
        { tag: 'cooking', evidence: 'tự vào bếp' },
        { tag: 'cycling', evidence: ' đạp xe ' },
        { tag: 'cycling', evidence: 'đạp xe' },
      ] },
      extraction.profiles[0],
    ],
  };
  const normalized = await normalizeBioInterests(profiles, {
    ...options, request: async () => reply(mixed), onStatus: value => status.push(value),
  });
  assert.deepEqual(normalized.get('viewer').interests, [{ tag: 'cycling', evidence: 'đạp xe' }]);
  assert.deepEqual(normalized.get('candidate').interests, extraction.profiles[0].interests);
  assert.deepEqual(status, [{ discarded_interests: 3 }]);

  const allInvalid = { profiles: [
    { index: 0, interests: [{ tag: 'cooking', evidence: 'not in either bio' }] },
    { index: 1, interests: [{ tag: 'unknown', evidence: 'cycling' }] },
  ] };
  const fallback = await normalizeBioInterests(profiles, {
    ...options, request: async () => reply(allInvalid), onStatus: value => status.push(value),
  });
  assert.equal(fallback, null);
  assert.deepEqual(status.at(-1), { error: 'invalid_tag_or_evidence', discarded_interests: 2 });
  assert.equal(await normalizeBioInterests(profiles, {
    ...options, request: async () => reply({ profiles: [extraction.profiles[0], extraction.profiles[0]] }),
  }), null);
});

test('evaluation never sends expected labels and records failures in the full set', async () => {
  const { run } = require('../../ml/matching_bio_eval/normalization/run.cjs');
  const report = await run({ request: async (_, options) => {
    const content = JSON.parse(JSON.parse(options.body).messages[1].content);
    assert.equal(content.profiles.length, 6);
    assert.ok(content.profiles.every(p => Object.keys(p).sort().join() === 'bio,index'));
    return { ok: false };
  } });
  assert.equal(report.summary.profiles, 18);
  assert.equal(report.summary.valid_profiles, 0);
  assert.equal(report.summary.tag_recall, null);
  assert.equal(report.summary.exact_profiles, 0);
  assert.equal(report.ranking_example, null);
  assert.equal(report.calls.length, 3);
  assert.equal(bioHash('same'), bioHash('same'));
});

test('HTTP 400 preserves a redacted provider diagnostic and stops further batches', async () => {
  const { run } = require('../../ml/matching_bio_eval/normalization/run.cjs');
  const key = 'fixture-private-key';
  let count = 0;
  const gateway = createGeminiRequest({ key, request: async () => {
    count++;
    return { ok: false, status: 400, json: async () => ({
      error: { status: 'INVALID_ARGUMENT', message: 'Schema rejected ' + key },
    }) };
  } });
  const report = await run({ request: gateway.send, stats: gateway.stats });
  assert.equal(count, 1);
  assert.equal(report.calls[0].http_status, 400);
  assert.equal(report.calls[0].provider_error, 'INVALID_ARGUMENT');
  assert.equal(report.calls[0].provider_message, 'Schema rejected [REDACTED]');
  assert.equal(report.summary.valid_profiles, 0);
  assert.equal(report.summary.exact_profiles, 0);
  assert.ok(!JSON.stringify(report).includes(key));
});
