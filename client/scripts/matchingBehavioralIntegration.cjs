const assert = require('node:assert/strict');
const { createRequire } = require('node:module');
const { serverRequire } = require('./authDemo.cjs');

const Ajv = createRequire(require.resolve('eslint/package.json'))('ajv');
const checkLedger = new Ajv({ format: 'full' }).compile(require('../../contracts/matching/v2/events.json'));
const scope = 'evaluation_training';
const grant = (actor, granted = true, epoch = 0, purpose = scope) =>
  actor.request('settings/ai-consent/scopes', { method: 'PUT', body: { scope: purpose, granted, expected_epoch: epoch } });
const readBatch = (viewer, batch) => viewer.request('dating/suggestions', { query: { limit: 10, ...(batch && { batch }) } });

async function runBehavioralIntegration({ register, putProfile, swipe, sequelize }) {
  const { runWorkerOnce } = serverRequire('./modules/ai_data/services/matchingEventWorker.service');
  const query = (sql, bind) => sequelize.query(sql, { bind, type: serverRequire('sequelize').QueryTypes.SELECT });
  async function drain() {
    for (let i = 0; i < 100; i++) {
      const [{ n }] = await query('SELECT count(*)::int n FROM ai_data.matching_event_outbox WHERE processed_at IS NULL');
      if (!n) return;
      await runWorkerOnce({ limit: 64 });
    }
    assert.fail('Unprocessed QA events after draining worker');
  }
  const viewer = await register('M5 QA viewer');
  const candidates = [];
  const profile = { is_active: true, region_code: '01', dating_goal: 'long_term', interest_tags: '["coffee"]' };
  await putProfile(viewer, profile);
  for (let i = 0; i < 11; i++) {
    const peer = await register('M5 QA candidate ' + i);
    await putProfile(peer, profile);
    candidates.push(peer);
  }
  const records = () => query(`SELECT * FROM ai_data.matching_event_ledger
    WHERE actor_id=$viewer AND consent_scope=$scope ORDER BY received_at`, { viewer: viewer.userId, scope });
  const snapshots = subject => query(`SELECT s.features FROM ai_data.matching_event_ledger e
    JOIN ai_data.matching_feature_snapshots s USING (event_id,consent_scope)
    WHERE e.actor_id=$viewer AND e.subject_id=$subject AND e.consent_scope=$scope`, { viewer: viewer.userId, subject, scope });
  const observe = (actor, subject, presentation, surface = 'DISCOVER', type = 'card_impression', extras = {}) =>
    actor.request('dating/events', { method: 'POST', body: { event_type: type, surface, subject_id: subject,
      presentation_id: presentation, occurred_at: new Date().toISOString(), ...extras } });
  const act = (card, token = card.presentation_id, direction = 'LEFT') => viewer.request('dating/swipe', {
    method: 'POST', body: { direction, swiped_id: card.user.user_id, surface: 'DISCOVER', presentation_id: token },
  });
  const initial = await readBatch(viewer);
  assert.equal(initial.data.length, 10);
  await observe(viewer, initial.data[0].user.user_id, initial.data[0].presentation_id);
  await drain();
  assert.deepEqual(await records(), []);
  await grant(viewer);
  await readBatch(viewer);
  await drain();
  assert.deepEqual(await records(), []);
  for (const peer of candidates) await grant(peer);
  const slate = await readBatch(viewer);
  assert.equal(slate.data.length, 10);
  const [first, second, third, fourth] = slate.data;
  const firstId = first.user.user_id;
  await observe(viewer, firstId, first.presentation_id);
  const refresh = await readBatch(viewer, slate.meta.batch);
  assert.equal(refresh.data[0].presentation_key, first.presentation_key);
  await Promise.all([observe(viewer, firstId, first.presentation_id), observe(viewer, firstId, refresh.data[0].presentation_id)]);
  await assert.rejects(observe(candidates.find(c => c.userId !== firstId), firstId, first.presentation_id), { status: 400 });
  await assert.rejects(observe(viewer, second.user.user_id, first.presentation_id), { status: 400 });
  await assert.rejects(observe(viewer, firstId, first.presentation_id, 'DISCOVER', 'match_created'), { status: 400 });
  await assert.rejects(observe(viewer, firstId, first.presentation_id, 'DISCOVER', 'card_impression', { content: 'private' }), { status: 400 });
  await drain();
  const exposed = await records();
  const served = exposed.filter(r => r.event_type === 'slate_served');
  assert.equal(served.length, 10);
  assert.equal(exposed.filter(r => r.event_type === 'card_impression').length, 1);
  const explore = served.find(r => r.event_data.payload.selection_kind === 'exploration').event_data;
  assert.equal(explore.payload.eligible_pool_size, 11);
  assert.equal(explore.payload.exploration_pool_size, 2);
  assert.equal(explore.position, 10);
  assert.equal(explore.payload.exploration_position, 10);
  assert.equal(explore.sampling_probability, 0.5);
  assert.equal(explore.payload.position_probability_given_selection, 1);
  assert.equal(explore.payload.selection_probability, 0.5);
  const beforeEdit = await snapshots(firstId);
  assert.equal(beforeEdit.length, 1);
  assert.equal(beforeEdit[0].features.shared_interest_count, 1);
  await putProfile(candidates.find(c => c.userId === firstId), { interest_tags: '[]', dating_goal: 'friendship' });
  assert.deepEqual(await snapshots(firstId), beforeEdit);

  await Promise.all([act(second), act(second)]);
  await act(third, first.presentation_id);
  await swipe(viewer, { userId: fourth.user.user_id }, 'LEFT');
  await drain();
  const decisions = (await records()).filter(r => r.event_type === 'swipe_committed');
  assert.equal(decisions.length, 3);
  assert.deepEqual(decisions.map(r => r.event_data.payload.attribution).sort(), ['direct_interaction', 'unknown', 'unknown']);
  assert.equal((await records()).filter(r => r.event_type === 'card_impression').length, 1);

  const inbound = candidates.find(c => c.userId === firstId);
  await swipe(inbound, viewer, 'RIGHT');
  const likes = await viewer.request('dating/likes');
  const tile = likes.data.find(card => card.user.user_id === inbound.userId);
  await observe(viewer, firstId, tile.presentation_id, 'INCOMING_LIKES_GRID');
  await assert.rejects(observe(viewer, firstId, tile.presentation_id, 'INCOMING_LIKES_DETAIL'), { status: 400 });
  await observe(viewer, firstId, tile.detail_presentation_id, 'INCOMING_LIKES_DETAIL', 'detail_open');
  await observe(viewer, firstId, tile.detail_presentation_id, 'INCOMING_LIKES_DETAIL');
  await drain();
  const all = await records();
  for (const row of all) {
    assert.ok(checkLedger(JSON.parse(JSON.stringify(row))), JSON.stringify(checkLedger.errors));
    assert.ok(row.occurred_at <= row.received_at && row.received_at <= row.available_at);
  }
  assert.deepEqual(all.filter(r => r.event_type === 'card_impression').map(r => r.event_data.surface).sort(),
    ['DISCOVER', 'INCOMING_LIKES_DETAIL', 'INCOMING_LIKES_GRID']);
  assert.equal(all.filter(r => r.event_type === 'detail_open').length, 1);
  await grant(inbound, false, 1);
  await grant(inbound, true, 2);
  await observe(viewer, firstId, tile.detail_presentation_id, 'INCOMING_LIKES_DETAIL');
  await drain();
  assert.equal((await records()).filter(r => r.subject_id === firstId).length, 0);
  assert.equal((await snapshots(firstId)).length, 0);
  await grant(viewer, false, 1);
  assert.deepEqual(await records(), []);
  console.log('PASS: M5 consent off/one-sided, ten served/one impression, replay, refresh, token bindings, reserved event and payload rejection.');
  console.log('PASS: M5 exploration, immutable ranking evidence, concurrent swipe retry, unknown and direct opportunities, three observation surfaces, stale grant, ledger schema and deletion.');
}

module.exports = { runBehavioralIntegration };
