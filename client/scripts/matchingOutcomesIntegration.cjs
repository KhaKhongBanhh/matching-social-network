const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { createRequire } = require('node:module');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const { serverRequire } = require('./authDemo.cjs');

const Ajv = createRequire(require.resolve('eslint/package.json'))('ajv');
const validOutcome = new Ajv({ format: 'full' }).compile(require('../../contracts/matching/v3/outcomes.json'));
const evaluation = 'evaluation_training';
const social = 'social_personalization';
const grant = (actor, scope, granted = true, epoch = 0) => actor.request('settings/ai-consent/scopes', {
  method: 'PUT', body: { scope, granted, expected_epoch: epoch },
});
const chat = (actor, route, options) => actor.request('conversations/' + route, options);
const send = (actor, id, key = randomUUID()) => chat(actor, id + '/messages', {
  method: 'POST', body: { content: 'Synthetic QA text', client_message_id: key },
});
const recall = (actor, id, message) => chat(actor, id + '/messages/' + message + '/recall', { method: 'POST' });
const open = (actor, peer) => actor.request('conversations', { method: 'POST', body: { type: 'DIRECT', participant_id: peer.userId } });
const block = (actor, peer) => actor.request('friends/block', { method: 'POST', body: { blocked_id: peer.userId } });
const makePost = (actor, body) => actor.request('posts', { method: 'POST', body });
const updatePost = (actor, id, body) => actor.request('posts/' + id, { method: 'PUT', body });
const save = (actor, id, flag = true) => actor.request('posts/' + id + '/save', { method: flag ? 'PUT' : 'DELETE' });
const remove = (actor, id) => actor.request('posts/' + id, { method: 'DELETE' });

async function runMatchingOutcomesIntegration({ register, putProfile, swipe, sequelize, models }) {
  const { runWorkerOnce, claimEvents, processClaim } = serverRequire('./modules/ai_data/services/matchingEventWorker.service');
  const { getOutcomeStats, withMatchOutcome } = serverRequire('./modules/ai_data/services/matchingOutcome.service');
  const { QueryTypes } = serverRequire('sequelize');
  const query = (sql, bind) => sequelize.query(sql, { bind, type: QueryTypes.SELECT });
  const rows = type => query('SELECT * FROM ai_data.matching_event_ledger WHERE schema_version=3 AND event_type=$type', { type });
  const pending = type => query("SELECT * FROM ai_data.matching_event_outbox WHERE event_type=$type AND processed_at IS NULL", { type });
  const report = (match, asOf) => withMatchOutcome(match, row => row, asOf);
  const lead = await register('M6 QA lead');
  const peer = await register('M6 QA peer');
  const extra = await register('M6 QA new direct');
  const noConsent = await register('M6 QA basic');
  const consented = [lead, peer, extra];
  for (const actor of [...consented, noConsent]) await putProfile(actor, { is_active: true, region_code: '01' });
  for (const actor of consented) await grant(actor, evaluation);

  async function drain() {
    for (let i = 0; i < 30; i++) {
      const result = await runWorkerOnce({ limit: 100 });
      assert.equal(result.errors, 0);
      if (!result.claimed) return;
    }
    assert.fail('Outcome worker did not drain');
  }

  const reused = (await open(lead, peer)).data.conversation_id;
  const earlier = (await send(lead, reused)).data.message_id;
  const slate = await lead.request('dating/suggestions');
  const card = slate.data.find(entry => entry.user.user_id === peer.userId);
  await lead.request('dating/events', { method: 'POST', body: {
    event_type: 'card_impression', subject_id: peer.userId, surface: 'DISCOVER',
    presentation_id: card.presentation_id, occurred_at: new Date().toISOString(),
  } });
  await swipe(lead, peer, 'RIGHT');
  const [matchResult, retry] = await Promise.all([swipe(peer, lead, 'RIGHT'), swipe(peer, lead, 'RIGHT')]);
  const match = matchResult.data.match.match_id;
  assert.equal(retry.data.match.match_id, match);
  assert.equal(matchResult.data.match.conversation_id, reused);
  assert.equal((await pending('match_created')).length, 1, 'One durable record while worker is unavailable');
  assert.equal((await rows('match_created')).length, 0);

  // Claim a batch from two workers and deliberately process it in reverse order.
  const batches = await Promise.all([claimEvents({ limit: 3 }), claimEvents({ limit: 100 })]);
  const claims = batches.flat();
  assert.equal(new Set(claims.map(entry => entry.event_id + '/' + entry.consent_scope)).size, claims.length);
  for (const claim of claims.toReversed()) assert.equal(await processClaim(claim), 'processed');
  await drain();
  let outcome = await report(match);
  assert.equal(outcome.conversation_origin, 'reused');
  assert.equal(outcome.attributed_match_status, 'positive');
  assert.equal(outcome.matching_source, 'DISCOVER');
  assert.equal(outcome.conversation_status, 'immature');
  assert.equal(outcome.two_way_at, null);
  assert.equal((await rows('human_message_sent')).length, 0, 'Pre-match and SYSTEM messages excluded');

  const idempotencyKey = randomUUID();
  const text = (await send(peer, reused, idempotencyKey)).data.message_id;
  assert.equal((await send(peer, reused, idempotencyKey)).data.message_id, text);
  await chat(peer, reused + '/messages/' + text, {
    method: 'PATCH', body: { content: 'Edited synthetic QA text', expected_version: 0 },
  });
  await drain();
  assert.equal((await rows('human_message_sent')).length, 1);
  assert.equal((await report(match)).conversation_status, 'immature');

  const png = await readFile(path.join(__dirname, '../tests/fixtures/feed-sample.png'));
  const media = new FormData();
  media.set('client_message_id', randomUUID());
  media.set('files', new Blob([png], { type: 'image/png' }), 'm6.png');
  const mediaId = (await chat(lead, reused + '/messages/media', { method: 'POST', body: media })).data.message_id;
  await drain();
  outcome = await report(match);
  assert.equal(outcome.conversation_status, 'positive');
  assert.ok(outcome.two_way_at instanceof Date);
  const positiveCounts = await getOutcomeStats();
  assert.equal(positiveCounts.conversations.reused_conversations, 1);
  assert.equal(positiveCounts.conversations.two_way, 1);
  assert.equal(positiveCounts.introduction_outcomes.positive, 1);
  const sent = await rows('human_message_sent');
  assert.deepEqual(sent.map(row => row.event_data.payload.message_id).sort(), [text, mediaId].sort());
  assert.deepEqual(sent.map(row => row.event_data.payload.message_type).sort(), ['IMAGE', 'TEXT']);
  assert.ok(sent.every(row => row.event_data.payload.message_id !== earlier));

  await Promise.all([recall(peer, reused, text), recall(peer, reused, text)]);
  await recall(lead, reused, earlier);
  const pendingRecall = await report(match);
  assert.equal(pendingRecall.two_way_at, null);
  assert.equal(pendingRecall.observation_pending, true);
  await drain();
  assert.equal((await rows('human_message_recalled')).length, 1);
  assert.equal((await report(match)).conversation_status, 'immature');
  const pastWindow = new Date(new Date(outcome.observation_ends_at).getTime() + 1000);
  assert.equal((await report(match, pastWindow)).conversation_status, 'negative');
  const mature = await getOutcomeStats(pastWindow);
  assert.equal(mature.conversations.mature, 1);
  assert.equal(mature.conversations.negative, 1);

  await swipe(extra, lead, 'RIGHT');
  const newMatch = (await swipe(lead, extra, 'RIGHT')).data.match;
  await drain();
  assert.equal((await report(newMatch.match_id)).conversation_origin, 'new');
  await lead.request('dating/matches/' + newMatch.match_id, { method: 'DELETE' });
  await block(extra, lead);
  await drain();
  assert.equal((await rows('unmatched')).length, 1);
  assert.equal((await rows('blocked')).length, 1);
  for (const type of ['match_created', 'human_message_sent', 'human_message_recalled', 'unmatched', 'blocked']) {
    for (const row of await rows(type)) assert.ok(validOutcome(JSON.parse(JSON.stringify(row))), JSON.stringify(validOutcome.errors));
  }
  assert.equal(await models.Message.count({ where: { conversation_id: newMatch.conversation_id, type: 'SYSTEM' } }), 1);

  // Revocation removes rows in either participant role and prevents subsequent use.
  await grant(lead, evaluation, false, 1);
  assert.equal(await report(match), null);
  assert.equal(await report(newMatch.match_id), null);
  assert.equal((await rows('match_created')).length, 0);
  await grant(lead, evaluation, true, 2);
  await drain();
  assert.equal(await report(match), null);
  await swipe(noConsent, peer, 'RIGHT');
  assert.ok((await swipe(peer, noConsent, 'RIGHT')).data.is_match);
  await drain();
  assert.equal((await rows('match_created')).length, 0);
  await swipe(extra, peer, 'RIGHT');
  const expiring = (await swipe(peer, extra, 'RIGHT')).data.match;
  await drain();
  const { purgeExpiredMatchingData } = serverRequire('./modules/ai_data/services/matchingDeletion.service');
  const { readMatchingRetention } = serverRequire('./config/matchingRetention');
  const expired = await purgeExpiredMatchingData(new Date(Date.now() + readMatchingRetention().rawBehaviorMs + 60_000));
  assert.equal(expired.conversationAttributions, 1);
  assert.ok(expired.eventLedger > 0);
  assert.equal(await report(expiring.match_id), null);
  console.log('PASS M6: one atomic match, retry, attributed exposure, new/reused DIRECT, text/media/edit/recall, SYSTEM/pre-match exclusion, maturity, unmatch/block, consent and worker recovery.');

  await verifySocial({ lead, peer, noConsent, query, models });
  const { runOutboxFaults } = serverRequire('./tests/fixtures/matchingQAOutboxFaults.cjs');
  await runOutboxFaults({ register, putProfile, swipe, sequelize, models });
}

async function verifySocial({ lead, peer, noConsent, query, models }) {
  const service = serverRequire('./modules/ai_data/services/matchingSocialEvidence.service');
  const evidence = async (actor, post, type) => query(`SELECT * FROM ai_data.matching_social_evidence_records
    WHERE user_id=$user AND source_key=$post AND source_type=$type`, { user: actor.userId, post, type });
  async function drain() {
    for (let i = 0; i < 25; i++) {
      const result = await service.runSocialWorkerOnce({ limit: 100 });
      if (!result.claimed) return;
    }
    assert.fail('Social worker did not drain');
  }
  const create = async (actor, content, visibility = 'PUBLIC') =>
    (await makePost(actor, { content, visibility })).data.post_id;
  const official = 'public_hashtag';
  const bookmarked = 'saved_public_post';
  const ids = [];
  const add = async (actor, content, visibility) => {
    const id = await create(actor, content, visibility);
    ids.push([actor, id]);
    return id;
  };
  try {
    const historical = await add(lead, 'QA #photography');
    const noSignal = await add(noConsent, 'QA #photography');
    await save(noConsent, historical);
    await grant(lead, social);
    await grant(peer, social);
    await drain();
    assert.deepEqual(await evidence(lead, historical, official), []);
    assert.deepEqual(await evidence(noConsent, noSignal, official), []);
    assert.deepEqual(await evidence(noConsent, historical, bookmarked), []);
    const privatePost = await add(lead, 'QA #photography', 'PRIVATE');
    const friends = await add(lead, 'QA #photography', 'FRIENDS');
    const publicPost = await add(lead, 'QA #photography #music');
    await Promise.all([save(peer, publicPost), save(peer, publicPost)]);
    await drain();
    const [own, saved] = await Promise.all([evidence(lead, publicPost, official), evidence(peer, publicPost, bookmarked)]);
    assert.equal(own.length, 1);
    assert.equal(saved.length, 1);
    assert.ok(['photography', 'music'].includes(own[0].topic_id));
    assert.deepEqual(await evidence(lead, privatePost, official), []);
    assert.deepEqual(await evidence(lead, friends, official), []);
    await save(peer, publicPost, false);
    await drain();
    assert.deepEqual(await evidence(peer, publicPost, bookmarked), []);
    await save(peer, publicPost);
    await updatePost(lead, publicPost, { content: 'QA #cooking' });
    await drain();
    assert.equal((await evidence(lead, publicPost, official))[0].topic_id, 'cooking');
    assert.deepEqual(await evidence(peer, publicPost, bookmarked), []);
    await save(peer, publicPost, false);
    await save(peer, publicPost);
    await updatePost(lead, publicPost, { visibility: 'FRIENDS' });
    await drain();
    assert.deepEqual(await evidence(lead, publicPost, official), []);
    assert.deepEqual(await evidence(peer, publicPost, bookmarked), []);
    await updatePost(lead, publicPost, { visibility: 'PUBLIC' });
    await drain();
    assert.deepEqual(await evidence(peer, publicPost, bookmarked), []);
    await remove(lead, publicPost);
    await drain();
    assert.deepEqual(await evidence(lead, publicPost, official), []);
    const stale = await add(peer, 'QA #photography');
    await grant(peer, social, false, 1);
    await grant(peer, social, true, 2);
    await drain();
    assert.deepEqual(await evidence(peer, stale, official), []);
    console.log('PASS M6: allowlisted single-topic public posts and saves, private/friends exclusion, no backfill, duplicate save, unsave, revision, privacy, delete and revoke/regrant.');
  } finally {
    for (const [actor, id] of ids) {
      await remove(actor, id).catch(error => { if (error.status !== 404) throw error; });
      await models.Post.destroy({ where: { post_id: id, is_deleted: true } });
    }
  }
}

module.exports = { runMatchingOutcomesIntegration };
