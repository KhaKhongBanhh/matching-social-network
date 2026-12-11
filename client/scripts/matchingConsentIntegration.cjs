const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { serverRequire } = require('./authDemo.cjs');

const base = 'settings/ai-consent';
const dating = 'dating_personalization';
const social = 'social_personalization';
const training = 'evaluation_training';
const independent = (granted = false, epoch = 0) => ({ granted, epoch });
const read = async actor => (await actor.request(base + '/scopes')).data;
const set = async (actor, scope, granted, epoch) => (await actor.request(base + '/scopes', {
  method: 'PUT', body: { scope, granted, expected_epoch: epoch },
})).data;
const legacy = (actor, granted) => actor.request(base, {
  method: 'PUT', body: { is_consented: granted },
});

async function runMatchingConsentIntegration({ register, putProfile, models }) {
  const service = serverRequire('./modules/ai_data/services/matchingConsent.service');
  const a = await register('QA consent actor');
  const b = await register('QA consent subject');
  const userIds = [a.userId, b.userId];
  const empty = { version: 1, scopes: { [dating]: independent(), [social]: independent(), [training]: independent() } };
  const log = (owner, peer, type = 'DATING', options) => models.RecommendationLog.create({
    user_id: owner.userId, recommended_id: peer.userId, type,
  }, options);
  const cache = (owner, peer) => models.RecommendationCache.create({
    user_id: owner.userId, type: 'DATING', recommendations: { users: [peer.userId], scores: [0.75] },
  });
  const behavior = (owner, peer, action) => models.UserBehaviorLog.create({
    user_id: owner.userId, action, entity_type: 'USER', entity_id: peer.userId,
  });
  const receipt = (scope, actorEpoch, subjectEpoch, occurredAt = new Date()) => ({
    scope, actor: { userId: a.userId, epoch: actorEpoch }, subject: { userId: b.userId, epoch: subjectEpoch }, occurredAt,
  });
  const verify = async (input, approved) => {
    let called = false;
    const authorization = service.withAuthorizedUse(input, async transaction => { called = Boolean(transaction); });
    if (approved) await authorization;
    else await assert.rejects(authorization, { statusCode: 403 });
    assert.equal(called, approved);
  };

  try {
    assert.deepEqual(await read(a), empty);
    assert.deepEqual(await read(b), empty);
    assert.equal((await legacy(a, true)).data.is_consented, true);
    assert.deepEqual(await read(a), empty);
    await putProfile(a);
    await putProfile(b);
    assert.ok((await a.request('dating/suggestions', { query: { limit: 30 } })).data.some(row => row.user.user_id === b.userId));
    assert.equal(await models.UserBehaviorLog.count({ where: { user_id: userIds, action: ['VIEW_DATING_PROF', 'SWIPE_RIGHT'] } }), 0);

    await assert.rejects(set(a, 'other', true, 0), { status: 400 });
    await assert.rejects(set(a, dating, 'true', 0), { status: 400 });
    await assert.rejects(set(a, dating, true, -1), { status: 400 });
    assert.deepEqual((await set(a, dating, true, 0)).scopes, { ...empty.scopes, [dating]: independent(true, 1) });
    assert.deepEqual((await set(a, dating, true, 1)).scopes[dating], independent(true, 1));
    assert.deepEqual((await set(a, social, true, 0)).scopes[social], independent(true, 1));
    assert.equal((await legacy(a, false)).data.is_consented, false);
    assert.deepEqual((await read(a)).scopes[dating], independent(true, 1));
    assert.deepEqual((await read(a)).scopes[social], independent(true, 1));

    await set(a, training, true, 0);
    await verify(receipt(training, 1, 0), false);
    await verify({ ...receipt(training, 1, 0), subject: undefined }, false);
    await set(b, training, true, 0);
    await verify(receipt(training, 1, 1), true);
    await set(b, training, false, 1);
    await verify(receipt(training, 1, 1), false);
    await assert.rejects(set(b, training, true, 1), { status: 409 });
    assert.deepEqual((await set(b, training, true, 2)).scopes[training], independent(true, 3));
    await verify(receipt(training, 1, 1), false);
    await verify(receipt(training, 1, 3, new Date('2024-01-01T00:00:00Z')), false);
    await verify(receipt(training, 1, 3), true);

    await set(b, dating, true, 0);
    const asActor = await log(b, a);
    const asSubject = await log(a, b);
    const outsider = { userId: randomUUID() };
    const separateScope = await log(a, b, 'POST');
    const unrelated = await log(a, outsider);
    const containingCandidate = await cache(a, b);
    const ownedCache = await cache(b, a);
    const asBehaviorSubject = await behavior(a, b, 'VIEW_DATING_PROF');
    const asBehaviorActor = await behavior(b, a, 'SWIPE_RIGHT');
    const separateBehavior = await behavior(a, b, 'PAGE_VIEW');

    let entered, release;
    const workerEntered = new Promise(resolve => { entered = resolve; });
    const holdWorker = new Promise(resolve => { release = resolve; });
    const work = service.withAuthorizedUse(receipt(dating, 1, 1), async transaction => {
      const written = await log(a, b, 'DATING', { transaction });
      entered();
      await holdWorker;
      return written.log_id;
    });
    try {
      await Promise.race([workerEntered, work.then(() => assert.fail('Worker should hold the transaction'))]);
      const revoke = set(b, dating, false, 1);
      release();
      const [workerLogId, consent] = await Promise.all([work, revoke]);
      assert.deepEqual(consent.scopes[dating], independent(false, 2));
      assert.equal(consent.scopes[training].granted, true);
      for (const id of [asActor.log_id, asSubject.log_id, workerLogId]) assert.equal(await models.RecommendationLog.findByPk(id), null);
      for (const id of [containingCandidate.cache_id, ownedCache.cache_id]) assert.equal(await models.RecommendationCache.findByPk(id), null);
      for (const id of [asBehaviorSubject.log_id, asBehaviorActor.log_id]) assert.equal(await models.UserBehaviorLog.findByPk(id), null);
      assert.ok(await models.RecommendationLog.findByPk(unrelated.log_id));
      assert.ok(await models.RecommendationLog.findByPk(separateScope.log_id));
      assert.ok(await models.UserBehaviorLog.findByPk(separateBehavior.log_id));
    } finally { release(); }
    await verify(receipt(dating, 1, 1), false);
    assert.ok((await a.request('dating/suggestions', { query: { limit: 30 } })).data.some(row => row.user.user_id === b.userId));
    console.log('PASS: scoped defaults, legacy API, grant/revoke/regrant, actor/subject epochs, stale worker, deletion and baseline Discover.');

    const { purgeExpiredMatchingData } = serverRequire('./modules/ai_data/services/matchingDeletion.service');
    const { readMatchingRetention } = serverRequire('./config/matchingRetention');
    const now = new Date();
    const expired = new Date(now.getTime() - readMatchingRetention().rawBehaviorMs - 1_000);
    const oldScopeData = { user_id: a.userId, recommended_id: b.userId, createdAt: expired };
    const oldDating = await models.RecommendationLog.create({ ...oldScopeData, type: 'DATING' });
    const oldPost = await models.RecommendationLog.create({ ...oldScopeData, type: 'POST' });
    const oldBehavior = await models.UserBehaviorLog.create({
      user_id: a.userId, action: 'SWIPE_RIGHT', entity_type: 'USER', entity_id: b.userId, createdAt: expired,
    });
    const expiredCache = await models.RecommendationCache.create({
      user_id: a.userId, type: 'DATING', expires_at: new Date(now.getTime() - 1000),
    });
    const removed = await purgeExpiredMatchingData(now);
    assert.ok(removed.recommendationLogs >= 1 && removed.recommendationCaches >= 1 && removed.behaviorLogs >= 1);
    assert.equal(await models.RecommendationLog.findByPk(oldDating.log_id), null);
    assert.equal(await models.UserBehaviorLog.findByPk(oldBehavior.log_id), null);
    assert.equal(await models.RecommendationCache.findByPk(expiredCache.cache_id), null);
    assert.ok(await models.RecommendationLog.findByPk(oldPost.log_id));
    assert.ok(await models.RecommendationLog.findByPk(unrelated.log_id));
    console.log('PASS: configurable retention clears only expired rows in the existing Dating stores.');
  } finally {
    await Promise.all([
      models.RecommendationLog.destroy({ where: { user_id: userIds } }),
      models.RecommendationCache.destroy({ where: { user_id: userIds } }),
      models.UserBehaviorLog.destroy({ where: { user_id: userIds } }),
    ]);
  }
}

module.exports = { runMatchingConsentIntegration };
