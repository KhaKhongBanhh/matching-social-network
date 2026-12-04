const assert = require('node:assert/strict');
const { mock } = require('node:test');
const { serverRequire } = require('./authDemo.cjs');
const fixtures = require('../../fixtures/matching/golden/ranking-v2.json');
const { discoverForbiddenKeys } = require('../../fixtures/matching/golden/cases.json');

const privacyFields = new Set([
  ...discoverForbiddenKeys,
  'aToB', 'bToA', 'conditionalProbability',
  'actor_consent_epoch', 'batch_seed', 'candidate_pool_size', 'consent', 'consent_epoch',
  'eligible_count', 'exploration', 'features', 'forward_score', 'pair_score',
  'policy_version', 'query_count', 'rank_score', 'reverse_rejected', 'reverse_score',
  'score', 'scores', 'selection_probability', 'subject_consent_epoch',
]);

function assertPrivacy(value, context) {
  if (!value || typeof value !== 'object') return;
  for (const [key, entry] of Object.entries(value)) {
    assert.ok(!privacyFields.has(key), context + ' exposed private field ' + key);
    assertPrivacy(entry, context);
  }
}

function assertReasons(card, expected, context) {
  const actual = card.match_reasons ?? [];
  assert.ok(Array.isArray(actual) && actual.length <= 2, context + ' permits only two reasons');
  assert.deepEqual(actual.map(({ schema_version, surface, ...reason }) => {
    assert.equal(schema_version, 2, context);
    assert.equal(surface, 'DISCOVER', context);
    return reason;
  }).sort(byCode), [...expected].sort(byCode), context + ' explanations');
}

const byCode = (a, b) => a.code.localeCompare(b.code);
const fullName = card => card.user.full_name;
const userIds = response => response.data.map(card => card.user.user_id);
const findCard = (response, actor) => response.data.find(card => card.user.user_id === actor.userId);
const discover = (actor, limit, batch) => actor.request('dating/suggestions', {
  query: { limit, ...(batch !== undefined && { batch }) },
});
const filters = (actor, body) => actor.request('dating/preferences', { method: 'PUT', body });

function assertBatch(response, limit, context) {
  assert.equal(response.success, true, context);
  assert.match(response.meta.batch, /\S{12,}/, context + ' is on the hybrid policy');
  assert.match(response.meta.next_batch, /\S{12,}/, context + ' has a next batch');
  assert.ok(response.data.length <= limit, context);
  assert.equal(new Set(userIds(response)).size, response.data.length, context + ' unique candidates');
  assertPrivacy(response, context);
}

function birthDate(age) {
  return (new Date().getFullYear() - age) + '-01-01';
}

async function runMatchingRankingGolden({ register, putProfile, swipe, models }) {
  const matching = serverRequire('./modules/dating/services/match.service');
  async function create(id, region, age, gender, declaration = {}) {
    const actor = await register(id, { birthDate: birthDate(age), gender });
    const profile = (await putProfile(actor, {
      is_active: true,
      region_code: region,
      ...(declaration.goal !== undefined && { dating_goal: declaration.goal }),
      ...(declaration.tags !== undefined && { interest_tags: JSON.stringify(declaration.tags) }),
    })).data;
    return { ...actor, profileId: profile.dating_profile_id };
  }

  async function viewer(fixture, id, declaration) {
    const actor = await create(id, fixture.region, fixture.viewerAge, 'MALE', declaration);
    await filters(actor, {
      min_age: fixture.candidateAge, max_age: fixture.candidateAge,
      preferred_gender: 'FEMALE', distance_filter_enabled: true, max_distance_km: 1,
    });
    return actor;
  }

  async function candidate(fixture, id, declaration) {
    const age = declaration.useAlternateAge ? fixture.alternateAge : fixture.candidateAge;
    const actor = await create(id, fixture.region, age, declaration.gender ?? 'FEMALE', declaration);
    if (declaration.omitPreference) {
      await models.DatingPreference.destroy({ where: { dating_profile_id: actor.profileId } });
    } else {
      await filters(actor, { max_age: 100, ...declaration.preferences });
    }
    return actor;
  }

  const ranking = fixtures.ranking;
  const me = await viewer(ranking, 'ranking-viewer', ranking.viewer);
  const empty = await discover(me, 1);
  assertBatch(empty, 1, 'empty pool');
  assert.deepEqual(empty.data.map(fullName), ranking.beforeCandidates.expected);

  const alone = ranking.candidates[0];
  const only = await candidate(ranking, alone.id, alone);
  const one = await discover(me, 1);
  assertBatch(one, 1, 'one candidate');
  assert.deepEqual(one.data.map(fullName), ranking.oneCandidate.expected);

  const peers = new Map([[alone.id, only]]);
  for (const item of ranking.candidates.slice(1)) {
    const peer = await candidate(ranking, item.id, item);
    peers.set(item.id, peer);
    if (item.reverseLeft) await swipe(peer, me, 'LEFT');
    if (item.sharedFriend) {
      const friend = await register('ranking-common-friend');
      for (const actor of [me, peer]) {
        const [user_id_1, user_id_2] = [actor.userId, friend.userId].sort();
        await models.Friendship.create({ user_id_1, user_id_2 });
      }
    }
  }

  const first = await discover(me, 30);
  assertBatch(first, 30, 'full scoring pool');
  for (const item of ranking.candidates) {
    const card = findCard(first, peers.get(item.id));
    assert.equal(Boolean(card), item.expected.eligible, item.id + ' eligibility');
    if (card) assertReasons(card, item.expected.reasons, item.id);
  }
  const fixtureOrder = first.data.map(fullName);
  for (const [a, b] of ranking.orderedPairs) {
    assert.ok(fixtureOrder.includes(a) && fixtureOrder.indexOf(a) < fixtureOrder.indexOf(b), a + ' before ' + b);
  }
  const replay = await discover(me, 30, first.meta.batch);
  assert.equal(replay.meta.batch, first.meta.batch, 'same viewer and batch token');
  assert.deepEqual(userIds(replay), userIds(first), 'same batch retains order');

  const crossAccount = await discover(only, 30, first.meta.batch);
  assertBatch(crossAccount, 30, 'other viewer creates a different batch');
  assert.notEqual(crossAccount.meta.batch, first.meta.batch);
  const changedCharacter = first.meta.batch.endsWith('A') ? 'B' : 'A';
  const tampered = first.meta.batch.slice(0, -1) + changedCharacter;
  const replaced = await discover(me, 30, tampered);
  assertBatch(replaced, 30, 'untrusted signature creates a fresh batch');
  assert.notEqual(replaced.meta.batch, tampered);
  await assert.rejects(discover(me, 30, 'bad-token'), { status: fixtures.batchOwnership.malformedStatus });

  const failingRanker = mock.method(matching, 'hybridSuggestions', async () => {
    throw new Error('Golden ranking failure');
  });
  try {
    const fallback = await matching.getSuggestionBatch(me.userId, { limit: 30 });
    assert.equal(failingRanker.mock.callCount(), 1);
    assert.equal(fallback.batch, undefined);
    assert.ok(fallback.items.every(card => card.match_reasons === undefined));
    assert.deepEqual(new Set(fallback.items.map(fullName)), new Set(
      ranking.candidates.filter(item => item.expected.eligible).map(item => item.id),
    ), 'fallback must preserve the eligibility gate');
  } finally {
    failingRanker.mock.restore();
  }

  for (const change of fixtures.freshness) {
    await putProfile(change.actor === 'viewer' ? me : only, change.fields);
    const refreshed = await discover(me, 30, first.meta.batch);
    const card = findCard(refreshed, only);
    if (change.expected === null) assert.equal(card, undefined, change.id);
    else {
      assert.ok(card, change.id + ' retains the active card');
      assertReasons(card, change.expected, change.id);
    }
  }

  const alreadyPassed = peers.get('prior-reverse-rejection');
  const available = peers.get('aligned-only');
  await assert.rejects(swipe(me, alreadyPassed, 'SUPER'), { status: 404 });
  await assert.rejects(swipe(me, only, 'SUPER'), { status: 404 });
  assert.equal((await discover(me, 30)).meta.super_like_quota.remaining, fixtures.quota.afterStale);
  const sent = await swipe(me, available, 'SUPER');
  assert.deepEqual((await swipe(me, available, 'SUPER')).data, sent.data, 'retry keeps original outcome');
  assert.equal((await discover(me, 30)).meta.super_like_quota.remaining, fixtures.quota.afterSuper);
  await assert.rejects(swipe(me, peers.get('one-shared'), 'SUPER'), { status: 429 });
  assert.equal(await models.SwipeInteraction.count({
    where: { swiper_id: me.userId, direction: 'SUPER' },
  }), fixtures.quota.outgoingSuperRows);

  const rotation = fixtures.rotation;
  const rotating = await viewer(rotation, 'rotation-viewer', ranking.viewer);
  const warm = [], cold = [];
  for (let i = 0; i < rotation.warm; i++) {
    warm.push(await candidate(rotation, 'rotation-warm-' + i, { goal: ranking.viewer.goal, tags: ranking.viewer.tags }));
  }
  for (let i = 0; i < rotation.cold; i++) cold.push(await candidate(rotation, 'rotation-cold-' + i, {}));
  const warmSet = new Set(warm.map(actor => actor.userId));
  const coldSet = new Set(cold.map(actor => actor.userId));
  const visited = new Set();
  let batch;
  for (let draw = 0; draw < rotation.draws; draw++) {
    const result = await discover(rotating, rotation.limit, batch);
    assertBatch(result, rotation.limit, 'rotation draw ' + draw);
    assert.equal(result.data.length, rotation.limit);
    assert.deepEqual(new Set(userIds(result).slice(0, -1)), warmSet, 'reserved exploration slot leaves ranked prefix');
    assert.ok(coldSet.has(result.data.at(-1).user.user_id), 'exploration reaches eligible cold profiles');
    assertReasons(result.data.at(-1), [], 'exploration card');
    assert.deepEqual(userIds(await discover(rotating, rotation.limit, result.meta.batch)), userIds(result));
    visited.add(userIds(result).join(','));
    assert.notEqual(result.meta.next_batch, result.meta.batch);
    batch = result.meta.next_batch;
  }
  assert.ok(visited.size > 1, 'new batches rotate when there are eligible alternatives');
  const inspection = { limit: rotation.limit, policy: 'hybrid', seed: rotation.testSeed };
  const { diagnostics: debug } = await matching.inspectSuggestions(rotating.userId, inspection);
  assert.deepEqual((await matching.inspectSuggestions(rotating.userId, inspection)).diagnostics.selected, debug.selected,
    'a fixed test seed reproduces selection and probability');
  const explore = debug.selected.at(-1);
  assert.equal(explore.kind, 'exploration');
  assert.equal(explore.poolSize, rotation.expectedTailSize);
  assert.equal(explore.conditionalProbability, rotation.expectedConditionalProbability);

  const sampling = fixtures.sampling;
  const sampleViewer = await viewer(sampling, 'sampling-viewer', ranking.viewer);
  for (let i = 0; i < sampling.weakerPeers; i++) await candidate(sampling, 'sampling-weaker-' + i, {});
  await candidate(sampling, sampling.expectedTop, { goal: ranking.viewer.goal, tags: ranking.viewer.tags });
  const complete = await discover(sampleViewer, 30);
  assert.equal(complete.data.length, sampling.weakerPeers + 1);
  const narrow = await discover(sampleViewer, 1);
  assertBatch(narrow, 1, 'top-one without pre-scoring truncation');
  assert.deepEqual(narrow.data.map(fullName), [sampling.expectedTop]);
  const next = await discover(sampleViewer, 1, narrow.meta.next_batch);
  assert.deepEqual(next.data.map(fullName), [sampling.expectedTop], 'top-one remains best after rotation');
  assert.equal(narrow.meta.super_like_quota.remaining, fixtures.quota.afterStale, 'legacy quota metadata');
  assert.equal(narrow.data[0].user.gender, 'FEMALE', 'legacy card shape');
  assert.ok(Array.isArray(narrow.data[0].media), 'legacy media shape');
  const { diagnostics: legacySample } = await matching.inspectSuggestions(sampleViewer.userId, { limit: 1, policy: 'legacy' });
  assert.equal(legacySample.eligibleCount, sampling.weakerPeers + 1);
  assert.equal(legacySample.candidatePoolSize, sampling.legacyPoolLimitAtOne);
  const { diagnostics: hybridSample } = await matching.inspectSuggestions(sampleViewer.userId, { limit: 1, policy: 'hybrid' });
  assert.equal(hybridSample.eligibleCount, sampling.weakerPeers + 1);
  assert.equal(hybridSample.candidatePoolSize, hybridSample.eligibleCount);
  console.log('PASS: Golden ranking v2 — eligibility, preferences, declarations, cold start, reasons, freshness, quota, batch signing, exploration, rotation, sampling and fallback.');
}

module.exports = { runMatchingRankingGolden };
