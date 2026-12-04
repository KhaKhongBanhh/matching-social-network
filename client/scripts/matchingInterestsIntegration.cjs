const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { serverRequire } = require('./authDemo.cjs');
const { scenarios: [affinities, dating] } = require('../../fixtures/matching/golden/personalization-v3.json');
const socialScope = 'social_personalization';
const datingScope = 'dating_personalization';
const root = 'settings/ai-consent';
const consent = (actor, scope, granted = true, epoch = 0) => actor.request(root + '/scopes', {
  method: 'PUT', body: { scope, granted, expected_epoch: epoch },
});
const Ajv = createRequire(require.resolve('eslint/package.json'))('ajv');
const validateProfile = new Ajv({ format: 'full' }).compile(require('../../contracts/matching/v3/interest-profile.json'));
const interests = async actor => {
  const { data } = await actor.request(root + '/interests');
  assert.ok(validateProfile(data), JSON.stringify(validateProfile.errors));
  return data;
};
const control = (actor, source, topic_id, state) => actor.request(root + '/interests', {
  method: 'PUT', body: { source, topic_id, state },
});

async function runMatchingInterestsIntegration({ register, putProfile, sequelize, models }) {
  const { runSocialWorkerOnce, claimSocialSources, processSocialClaim } = serverRequire('./modules/ai_data/services/matchingSocialEvidence.service');
  const { withMatchingInterests } = serverRequire('./modules/ai_data/services/matchingInterestProfile.service');
  const Match = serverRequire('./modules/dating/services/match.service');
  const { readMatchingRetention } = serverRequire('./config/matchingRetention');
  const { purgeExpiredMatchingData } = serverRequire('./modules/ai_data/services/matchingDeletion.service');
  const users = {};
  const posts = [];
  const profile = (actor, tags) => putProfile(actor, { is_active: true, region_code: '01', dating_goal: 'long_term',
    interest_tags: JSON.stringify(tags) });
  const create = async (actor, hashtag) => {
    const { data } = await actor.request('posts', { method: 'POST', body: { visibility: 'PUBLIC', content: 'QA #' + hashtag } });
    posts.push([actor, data.post_id]);
    return data.post_id;
  };
  const bookmark = (actor, post, saved = true) => actor.request('posts/' + post + '/save', { method: saved ? 'PUT' : 'DELETE' });
  const drain = async () => {
    for (let i = 0; i < 20; i++) {
      const result = await runSocialWorkerOnce({ limit: 100 });
      assert.equal(result.errors, 0);
      if (!result.claimed) return;
    }
    assert.fail('Social worker did not drain');
  };
  const sex = { gender: 'MALE' };
  const viewer = await register('M7 viewer', sex);
  const music = await register('M7 music viewer', sex);
  const author = await register('M7 public author');
  const lesson = await register('M7 Dating learner', sex);
  const baselineViewer = await register('M7 no consent', sex);
  const learners = [viewer, music, lesson, baselineViewer];
  for (const actor of learners) {
    await profile(actor, [affinities.shared_declaration]);
    await actor.request('dating/preferences', { method: 'PUT', body: { preferred_gender: 'FEMALE' } });
  }
  for (const [index, tag] of [...affinities.candidates, ...dating.positive_candidate_topics, dating.left_candidate_topic].entries()) {
    const actor = await register('M7 candidate ' + index, { gender: 'FEMALE' });
    users[affinities.candidates[index] ?? ('lesson' + index)] = actor;
    await profile(actor, [tag]);
  }
  const inspect = (actor, policy = 'behavioral', limit = 30) => Match.inspectSuggestions(actor.userId, { policy, limit, seed: 'm7-golden' });
  const rankingId = key => users[key].profileId;
  for (const actor of Object.values(users)) actor.profileId = (await actor.request('dating/profile')).data.dating_profile_id;
  function compareOrder(report, earlier, later) {
    const ids = report.diagnostics.ranked;
    assert.ok(ids.indexOf(rankingId(earlier)) >= 0 && ids.indexOf(rankingId(earlier)) < ids.indexOf(rankingId(later)));
  }
  try {
    assert.deepEqual((await interests(viewer)).declared_interests, [affinities.shared_declaration]);
    assert.equal((await inspect(viewer)).diagnostics.policyVersion, 'matching-v2');
    const start = await interests(viewer);
    assert.deepEqual(start.learned_social_interests, []);
    assert.deepEqual(start.learned_dating_preferences, []);
    await consent(viewer, socialScope);
    await consent(music, socialScope);
    // The author has not granted social consent. The saver may still use their own public action.
    const first = await create(author, 'photography');
    await Promise.all([bookmark(viewer, first), bookmark(viewer, first)]);
    await drain();
    const one = (await interests(viewer)).learned_social_interests.find(row => row.topic_id === 'photography');
    assert.equal(one.evidence_count, 1);
    assert.equal(one.affinity_ready, false);
    const extra = [];
    for (let i = 0; i < affinities.minimum_independent_posts - 1; i++) {
      const photo = await create(author, 'photography');
      extra.push(photo);
      await bookmark(viewer, photo);
    }
    for (let i = 0; i < affinities.minimum_independent_posts; i++) await bookmark(music, await create(author, 'music'));
    await drain();
    const learned = (await interests(viewer)).learned_social_interests.find(row => row.topic_id === 'photography');
    assert.equal(learned.affinity_ready, true);
    assert.ok(learned.interest_score > one.interest_score);
    assert.equal(learned.independent_source_count, affinities.minimum_independent_posts);
    assert.deepEqual((await interests(viewer)).learned_dating_preferences, []);
    const afterPhoto = await inspect(viewer);
    const afterMusic = await inspect(music);
    assert.equal(afterPhoto.diagnostics.policyVersion, 'matching-v3');
    compareOrder(afterPhoto, 'photography', 'music');
    compareOrder(afterMusic, 'music', 'photography');
    assert.equal((await inspect(baselineViewer)).diagnostics.policyVersion, 'matching-v2');
    const explored = await inspect(viewer, 'behavioral', 3);
    assert.equal(explored.diagnostics.selected.at(-1).kind, 'exploration');
    assert.deepEqual(explored.items.at(-1).match_reasons ?? [], []);
    const baseline = await inspect(viewer, 'hybrid');
    const originalSmoothing = process.env.MATCHING_INTEREST_SMOOTHING;
    try {
      // Force failure in the behavioral reader, outside the shared ranking queries.
      process.env.MATCHING_INTEREST_SMOOTHING = 'qa-invalid';
      const fallback = await inspect(viewer);
      assert.equal(fallback.diagnostics.policyVersion, 'matching-v2');
      assert.deepEqual(fallback.diagnostics.ranked, baseline.diagnostics.ranked);
    } finally {
      if (originalSmoothing === undefined) delete process.env.MATCHING_INTEREST_SMOOTHING;
      else process.env.MATCHING_INTEREST_SMOOTHING = originalSmoothing;
    }

    // Find a deterministic tie seed under which one behavioral reason is observable.
    let explanation, explainedBatch;
    for (let i = 0; i < 20 && !explanation; i++) {
      const { items, batch } = await Match.inspectSuggestions(viewer.userId, { policy: 'behavioral', limit: 30, seed: 'explain-' + i });
      explanation = items.flatMap(card => card.match_reasons ?? []).find(reason => reason.code === 'LEARNED_INTEREST_MATCH');
      if (explanation) explainedBatch = batch;
    }
    assert.deepEqual(explanation, {
      schema_version: 3, surface: 'DISCOVER', code: 'LEARNED_INTEREST_MATCH', interest_tag_id: 'photography',
    });
    const publicReasons = async () => (await viewer.request('dating/suggestions', {
      query: { limit: 30, batch: explainedBatch },
    })).data.flatMap(card => card.match_reasons ?? []).filter(reason => reason.code === 'LEARNED_INTEREST_MATCH');
    assert.deepEqual(await publicReasons(), [explanation]);

    await control(viewer, 'social', 'photography', 'reduced');
    const reduced = (await interests(viewer)).learned_social_interests.find(row => row.topic_id === 'photography');
    assert.ok(reduced.effective_score < reduced.interest_score);
    await control(viewer, 'social', 'photography', 'suppressed');
    await bookmark(viewer, await create(author, 'photography'));
    await drain();
    assert.deepEqual((await interests(viewer)).learned_social_interests, []);
    assert.equal((await inspect(viewer)).diagnostics.policyVersion, 'matching-v2');
    assert.deepEqual(await publicReasons(), []);
    await control(viewer, 'social', 'photography', 'normal');
    assert.deepEqual((await interests(viewer)).learned_social_interests, []);
    await bookmark(music, extra[0]);
    await drain();
    assert.ok((await interests(music)).learned_social_interests.some(row => row.topic_id === 'photography'));
    await bookmark(music, extra[0], false);
    assert.ok(!(await interests(music)).learned_social_interests.some(row => row.topic_id === 'photography'));

    // Claims survive until processing, but the original scope epoch must not survive revoke/regrant.
    await bookmark(viewer, await create(author, 'photography'));
    const [claim] = await claimSocialSources({ limit: 1 });
    assert.ok(claim);
    // Hold the same per-user read lock used by ranking, and prove revoke
    // cannot complete while the profile projection is being used.
    let entered, release;
    const reading = new Promise(resolve => { entered = resolve; });
    const held = new Promise(resolve => { release = resolve; });
    const projection = withMatchingInterests(viewer.userId, async snapshot => {
      entered();
      await held;
      return snapshot;
    });
    await Promise.race([reading, projection.then(() => assert.fail('Profile did not enter callback'))]);
    let revoked;
    try {
      revoked = consent(viewer, socialScope, false, 1);
      const deadline = Date.now() + 6000;
      let waiting = false;
      while (!waiting && Date.now() < deadline) {
        const [[result]] = await sequelize.query(`SELECT EXISTS(
          SELECT 1 FROM pg_stat_activity WHERE datname = current_database()
            AND wait_event_type='Lock' AND cardinality(pg_blocking_pids(pid)) > 0
          ) AS waiting`);
        waiting = result.waiting;
        if (!waiting) await new Promise(resolve => setTimeout(resolve, 20));
      }
      assert.ok(waiting, 'Revoke should serialize with the reader');
    } finally {
      release();
      await Promise.all([projection, revoked]);
    }
    await consent(viewer, socialScope, true, 2);
    assert.equal(await processSocialClaim(claim), false);
    assert.deepEqual((await interests(viewer)).learned_social_interests, []);

    await consent(lesson, datingScope);
    const candidates = [users.lesson4, users.lesson5, users.lesson6];
    for (const candidate of candidates) await consent(candidate, datingScope);
    const slate = (await lesson.request('dating/suggestions', { query: { limit: 30 } })).data;
    const decide = (card, direction) => lesson.request('dating/swipe', { method: 'POST', body: {
      swiped_id: card.user.user_id, direction, presentation_id: card.presentation_id, surface: 'DISCOVER',
    } });
    for (const [index, candidate] of candidates.entries()) {
      const card = slate.find(item => item.user.user_id === candidate.userId);
      assert.ok(card?.presentation_id);
      if (index < dating.edits_after_serve.length) await profile(candidate, [dating.edits_after_serve[index]]);
      const direction = index < dating.positive_candidate_topics.length ? 'RIGHT' : 'LEFT';
      await decide(card, direction);
      await decide(card, direction);
    }
    const actual = await interests(lesson);
    assert.deepEqual(actual.learned_dating_preferences.map(row => row.topic_id), dating.expected_learned_topics);
    assert.equal(actual.learned_dating_preferences[0].evidence_count, 2);
    assert.deepEqual(actual.learned_social_interests, []);
    assert.deepEqual(actual.declared_interests, [affinities.shared_declaration]);
    await consent(candidates[0], datingScope, false, 1);
    assert.equal((await interests(lesson)).learned_dating_preferences[0].evidence_count, 1);
    await consent(candidates[0], datingScope, true, 2);
    assert.equal((await interests(lesson)).learned_dating_preferences[0].evidence_count, 1);

    const ttl = readMatchingRetention().behavioralEvidenceMaxMs;
    const cleaned = await purgeExpiredMatchingData(new Date(Date.now() + ttl + 60_000));
    assert.equal(cleaned.datingInterestEvidence, 1);
    assert.ok(cleaned.social.socialSourceRevisions > 0);
    assert.deepEqual((await interests(lesson)).learned_dating_preferences, []);
    assert.deepEqual((await interests(music)).learned_social_interests, []);
    assert.deepEqual((await interests(lesson)).declared_interests, [affinities.shared_declaration]);
    const locked = await withMatchingInterests(baselineViewer.userId, value => value);
    assert.deepEqual(locked.learned_social_interests, []);
    console.log('PASS M7: Golden different affinities, no-consent baseline, duplicate and independent evidence, exploration, promoted reason, controls, social reversal and stale worker, point-in-time swipe tags, LEFT exclusion and expiry.');
  } finally {
    for (const [actor, id] of posts) {
      await actor.request('posts/' + id, { method: 'DELETE' }).catch(error => { if (error.status !== 404) throw error; });
      await models.Post.destroy({ where: { post_id: id, is_deleted: true } });
    }
  }
}

module.exports = { runMatchingInterestsIntegration };
