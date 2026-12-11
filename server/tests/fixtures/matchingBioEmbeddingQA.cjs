'use strict';

require('./matchingTestDatabase.cjs');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { sequelize, models } = require('../../utils/modelRegistry');
const MatchService = require('../../modules/dating/services/match.service');
const { groups } = require('../../../ml/matching_bio_eval/fixtures.json');

const order = result => result.items.map(item => item.user.user_id);

async function withBioFixtures(run, { group = groups[0], viewerIndex = 0 } = {}) {
  assert.equal(await models.Account.count(), 0, 'The dedicated QA database must be empty');
  process.env.MATCHING_DISCOVERY_POLICY = 'hybrid';
  assert.ok(process.env.MATCHING_BIO_QA_PORT);

  const prefix = 'bio-embedding-fixture-' + randomUUID().slice(0, 8);
  const viewer = prefix + '-viewer';
  const control = prefix + '-control';
  const ids = [viewer, ...group.candidates.map((_, index) => prefix + '-' + index), control];
  try {
    const profiles = [group.viewers[viewerIndex], ...group.candidates, group.viewers[1 - viewerIndex]];
    for (const [index, profile] of profiles.entries()) {
      const id = ids[index];
      await models.Account.create({ account_id: id, email: id + '@example.test',
        username: 'bio-demo-' + index, password_hash: 'qa-only-invalid', is_active: true, is_email_verified: true });
      await models.User.create({ user_id: id, account_id: id, full_name: 'Hồ sơ QA',
        date_of_birth: '1997-03-14', gender: 'OTHER' });
      await models.DatingProfile.create({ user_id: id, is_active: true, region_code: '01',
        bio: profile.bio || null, interest_tags: profile.interest_tags, dating_goal: profile.dating_goal });
    }
    return await run({ viewer, control, limit: ids.length });
  } finally {
    await models.SwipeInteraction.destroy({ where: { swiper_id: viewer } });
    await models.UserBlock.destroy({ where: { blocked_id: viewer } });
    await models.DatingProfile.destroy({ where: { user_id: ids } });
    await models.Account.destroy({ where: { account_id: ids } });
  }
}

async function main() {
  await withBioFixtures(async ({ viewer, control, limit }) => {
    const baseline = await MatchService.getSuggestionBatch(viewer, { limit });
    const controlBefore = await MatchService.getSuggestionBatch(control, { limit });
    process.env.MATCHING_BIO_QA_VIEWER = viewer;
    const options = { limit, batchToken: baseline.batch };
    const experimental = await MatchService.getSuggestionBatch(viewer, options);
    assert.equal(experimental.matchingAiStatus, 'applied');
    assert.equal(experimental.matchingAiMethod, 'embedding');
    assert.deepEqual(new Set(order(experimental)), new Set(order(baseline)));
    assert.notDeepEqual(order(experimental), order(baseline));
    assert.ok(experimental.items.every(card => card.presentation_id == null));
    const controlAfter = await MatchService.getSuggestionBatch(control, { limit, batchToken: controlBefore.batch });
    assert.deepEqual(order(controlAfter), order(controlBefore));
    assert.equal(controlAfter.matchingAiStatus, undefined);
    assert.equal(controlAfter.matchingAiMethod, undefined);

    if (process.env.MATCHING_BIO_LLM_QA_PORT) {
      const llmPort = process.env.MATCHING_BIO_LLM_QA_PORT;
      process.env.MATCHING_BIO_LLM_QA = '1';
      const combined = await MatchService.getSuggestionBatch(viewer, options);
      assert.equal(combined.matchingAiMethod, 'embedding-llm');
      assert.deepEqual(new Set(order(combined)), new Set(order(experimental)));
      assert.deepEqual(order(combined).slice(10), order(experimental).slice(10));
      process.env.MATCHING_BIO_LLM_QA_PORT = '0';
      const fallback = await MatchService.getSuggestionBatch(viewer, options);
      assert.equal(fallback.matchingAiMethod, 'embedding');
      assert.deepEqual(order(fallback), order(experimental));
      process.env.MATCHING_BIO_LLM_QA_PORT = process.env.MATCHING_BIO_QA_OFFLINE_PORT ?? '8766';
      const closed = await MatchService.getSuggestionBatch(viewer, options);
      assert.equal(closed.matchingAiMethod, 'embedding');
      assert.deepEqual(order(closed), order(experimental));
      process.env.MATCHING_BIO_LLM_QA_PORT = llmPort;
      delete process.env.MATCHING_BIO_LLM_QA;
      console.log('PASS local LLM, top-ten window and fallback to embedding.');
    }

    const port = process.env.MATCHING_BIO_QA_PORT;
    process.env.MATCHING_BIO_QA_PORT = '0';
    const misconfigured = await MatchService.getSuggestionBatch(viewer, options);
    assert.equal(misconfigured.matchingAiStatus, 'default');
    assert.deepEqual(order(misconfigured), order(baseline));
    process.env.MATCHING_BIO_QA_PORT = process.env.MATCHING_BIO_QA_OFFLINE_PORT ?? '8766';
    const unavailable = await MatchService.getSuggestionBatch(viewer, options);
    assert.equal(unavailable.matchingAiStatus, 'default');
    assert.deepEqual(order(unavailable), order(baseline));
    process.env.MATCHING_BIO_QA_PORT = port;

    const blocked = order(experimental)[0];
    await models.UserBlock.create({ blocker_id: blocked, blocked_id: viewer });
    const afterBlock = await MatchService.getSuggestionBatch(viewer, options);
    assert.equal(afterBlock.matchingAiStatus, 'applied');
    assert.ok(!order(afterBlock).includes(blocked));

    await models.DatingProfile.update({ bio: null }, { where: { user_id: viewer } });
    const emptyBio = await MatchService.getSuggestionBatch(viewer, options);
    assert.equal(emptyBio.matchingAiStatus, 'default');
    assert.ok(!order(emptyBio).includes(blocked));
    assert.ok(emptyBio.items.every(card => card.presentation_id));
    console.log('PASS bio embedding, distinct demo order, account isolation, block, empty bio and loopback fallback.');
  });
}

if (require.main === module) {
  main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => sequelize.close());
}

module.exports = { withBioFixtures };
