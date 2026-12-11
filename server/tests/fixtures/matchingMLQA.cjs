'use strict';

require('./matchingTestDatabase.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { setTimeout: delay } = require('node:timers/promises');
const { sequelize, models } = require('../../utils/modelRegistry');
const { updateScope } = require('../../modules/ai_data/services/matchingConsent.service');
const { runWorkerOnce, getWorkerHealth } = require('../../modules/ai_data/services/matchingEventWorker.service');
const { marker, recordWorkerSample, trackingStatus } = require('../../modules/ai_data/services/matchingTrackingHealth');
const { exportReal } = require('../../scripts/matchingDatasets.cjs');
const { invalidateDatasets } = require('../../modules/ai_data/services/matchingDatasetLifecycle');
const { shadow, featureRow } = require('../../modules/ai_data/services/matchingShadow');
const MatchService = require('../../modules/dating/services/match.service');
const SwipeService = require('../../modules/dating/services/swipe.service');

async function main() {
  assert.equal(await models.Account.count(), 0);
  const ids = ['m9-shadow-fixture-' + randomUUID().slice(0, 8), ...Array.from({ length: 8 }, () => randomUUID())];
  const datasets = [];
  let model;
  const grant = (id, granted, expected_epoch) => updateScope(id, { scope: 'evaluation_training', granted, expected_epoch });
  const [manifestPath] = process.argv.slice(2);
  if (!manifestPath) throw new Error('Provide a trusted training fixture manifest');
  const manifest = JSON.parse(fs.readFileSync(manifestPath));
  const options = { manifest: path.resolve(manifestPath), checksum: manifest.artifact_sha256 };
  process.env.MATCHING_DISCOVERY_POLICY = 'hybrid';
  try {
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      await models.Account.create({ account_id: id, email: 'qa-m9-' + id + '@example.test',
        username: 'qa-m9-' + i, password_hash: 'qa-only-invalid', is_active: true, is_email_verified: true });
      await models.User.create({ user_id: id, account_id: id, full_name: 'QA persona', date_of_birth: '1996-03-14', gender: 'OTHER' });
      await models.DatingProfile.create({ user_id: id, is_active: true, region_code: '01',
        interest_tags: i % 2 ? ['reading'] : [], dating_goal: i % 3 ? 'long_term' : 'get_to_know' });
      await grant(id, true, 0);
      await sequelize.query('INSERT INTO ai_data.matching_dataset_enrollment(user_id) VALUES($id)', { bind: { id } });
    }
    const viewer = ids[0];
    const baseline = await MatchService.getSuggestionBatch(viewer, { limit: 5 });
    const count = async () => Number((await sequelize.query('SELECT count(*) n FROM ai_data.matching_event_outbox'))[0][0].n);
    const before = await count();
    const ranking = result => result.items.map(item => item.user.user_id);
    const reports = [];
    const log = console.log;
    console.log = (label, body) => {
      if (label === 'matching-synthetic-shadow') reports.push(JSON.parse(body));
      else log(label, body);
    };
    try {
      process.env.MATCHING_ML_SHADOW = 'synthetic-qa';
      process.env.MATCHING_SHADOW_MANIFEST = options.manifest;
      process.env.MATCHING_SHADOW_SHA256 = options.checksum;
      for (let i = 0; i < 8; i++) {
        const result = await MatchService.getSuggestionBatch(viewer, { limit: 5, batchToken: baseline.batch });
        assert.deepEqual(ranking(result), ranking(baseline));
        assert.ok(result.items.every(card => !Object.hasOwn(card, 'probability')));
        for (let retries = 0; retries < 240 && reports.length < i + 1; retries++) await delay(25);
        assert.equal(reports.at(-1)?.status, 'ok');
      }
      process.env.MATCHING_SHADOW_SHA256 = '0'.repeat(64);
      const fallback = await MatchService.getSuggestionBatch(viewer, { limit: 5, batchToken: baseline.batch });
      assert.deepEqual(ranking(fallback), ranking(baseline));
      for (let tries = 0; tries < 240 && reports.length < 9; tries++) await delay(25);
      assert.equal(reports.at(-1)?.status, 'error');
      delete process.env.MATCHING_ML_SHADOW;
      const rollback = await MatchService.getSuggestionBatch(viewer, { limit: 5, batchToken: baseline.batch });
      assert.deepEqual(ranking(rollback), ranking(baseline));
      await delay(150);
      assert.equal(reports.length, 9);
      assert.equal(await count(), before, 'No shadow-only events or duplicate ledger entries');
      const timeout = await shadow([featureRow(null)], { ...options, timeout: 1 });
      assert.equal(timeout.status, 'timeout');
    } finally { console.log = log; }
    const latency = reports.filter(row => row.status === 'ok').map(row => row.elapsed_ms).sort((a, b) => a - b);
    console.log(JSON.stringify({ kind: 'synthetic_shadow_qa', algorithm: manifest.algorithm,
      p50_ms: latency[Math.ceil(latency.length * .5) - 1], p95_ms: latency.at(-1), samples: latency.length,
      moved: reports[0].moved, candidates: reports[0].candidates, missing: reports[0].missing,
      injected_errors: 1, injected_timeouts: 1, rollback: true }));
    const clicked = baseline.items.find(card => card.user.user_id === ids[1]) ?? baseline.items[0];
    await SwipeService.swipe(viewer, clicked.user.user_id, 'LEFT', {
      presentation_id: clicked.presentation_id, surface: 'DISCOVER',
    });
    await marker('pause');
    await runWorkerOnce({ limit: 40 });
    await recordWorkerSample(await getWorkerHealth(), false);
    assert.equal((await trackingStatus()).marker, 'pause');
    await marker('resume');
    const health = await trackingStatus();
    assert.equal(health.marker, 'resume');
    assert.equal(health.continuous_tracking_verified, false);
    const corpus = await exportReal({ qaFixture: true });
    assert.equal(corpus.manifest.source_kind, 'qa_fixture');
    assert.ok(corpus.manifest.record_count > 0);
    assert.equal(corpus.quality.by_task.directed.negative, 1);
    assert.equal(corpus.readiness.status, 'NOT_READY');
    const real = await exportReal();
    datasets.push(real.manifest.dataset_id);
    assert.equal(real.manifest.record_count, 0);
    assert.equal(real.readiness.status, 'NOT_READY');
    model = await models.AiModelVersion.create({ model_name: 'm9-lifecycle-fixture', version: '0-test', status: 'READY' });
    await models.AiTrainingRun.create({ model_version_id: model.model_version_id, dataset_id: real.manifest.dataset_id });
    await sequelize.query('UPDATE ai_data.matching_dataset_registry SET expires_at=clock_timestamp() WHERE dataset_id=$id',
      { bind: { id: real.manifest.dataset_id }, logging: false });
    await sequelize.transaction(transaction => invalidateDatasets('expiry', { now: new Date() }, transaction));
    await model.reload();
    assert.equal(model.status, 'DEPRECATED');
    await grant(clicked.user.user_id, false, 1);
    await grant(clicked.user.user_id, true, 2);
    const after = await exportReal({ qaFixture: true });
    assert.ok(after.manifest.record_count <= corpus.manifest.record_count);
    assert.equal(after.quality.by_task.directed?.negative ?? 0, 0);
    console.log('PASS shadow decisions isolated, rollback, checksum, timeout, tracking pause/resume, nonempty QA exporter and empty real.');
  } finally {
    if (model) await model.destroy();
    if (datasets.length) await models.AiDataset.destroy({ where: { dataset_id: datasets } });
    await models.DatingProfile.destroy({ where: { user_id: ids } });
    await models.Account.destroy({ where: { account_id: ids } });
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => sequelize.close());
