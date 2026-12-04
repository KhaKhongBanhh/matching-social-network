'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { EventEmitter } = require('node:events');
const { PassThrough } = require('node:stream');
const { fixtureEnabled, featureRow, predictBatch, shadow, demoAccountEnabled, demoEnabled, rerankDemo } = require('../modules/ai_data/services/matchingShadow');

const env = { NODE_ENV: 'test', DB_NAME: 'gan_matching_m01_test', DB_HOST: '127.0.0.1', DB_PORT: '55525',
  MATCHING_ML_SHADOW: 'synthetic-qa' };
const user = 'm9-shadow-fixture-test';
const options = { manifest: 'fixture.json', checksum: 'a'.repeat(64) };

function launch(reply) {
  return () => {
    const child = new EventEmitter();
    child.stdin = new PassThrough();
    child.stdout = new PassThrough();
    child.kill = () => child.emit('close', null);
    if (reply) queueMicrotask(() => { child.stdout.write(reply); child.emit('close', 0); });
    return child;
  };
}

test('shadow is confined to the explicit isolated fixture environment', () => {
  assert.equal(fixtureEnabled(user, env), true);
  assert.equal(fixtureEnabled(user, { ...env, NODE_ENV: 'production' }), false);
  assert.equal(fixtureEnabled(user, { ...env, MATCHING_ML_SHADOW: '' }), false);
  assert.equal(fixtureEnabled('normal-person', env), false);
  assert.deepEqual(featureRow({ reverse_preference: false, shared_interest_count: 0, contact: 'hidden' }), {
    reverse_fit: false, goal_compatibility: null, shared_interest_count: 0,
    missing_viewer_interests: null, missing_candidate_interests: null,
  });
});

test('batch validates output cardinality and reports timeout without a score', async () => {
  const rows = [featureRow(null), featureRow(null)];
  assert.deepEqual(await predictBatch(rows, { ...options, launch: launch('{"probabilities":[0.4,0.1]}') }), [.4, .1]);
  await assert.rejects(predictBatch(rows, { ...options, launch: launch('{"probabilities":[2]}') }), /Inference failed/);
  const report = await shadow(rows, { ...options, launch: launch(), timeout: 10 });
  assert.equal(report.status, 'timeout');
  assert.equal(report.candidates, 2);
  assert.equal(report.missing, 10);
});

test('only the designated isolated demo account can reorder a fully synthetic slate', async () => {
  const viewer = 'm9-shadow-fixture-demo-viewer';
  const demoEnv = { ...env, MATCHING_ML_DEMO_RERANK: '1', MATCHING_ML_DEMO_USER_ID: viewer };
  const items = ['a', 'b', 'c'].map(name => ({ user: { user_id: 'm9-shadow-fixture-demo-' + name } }));
  const evidence = items.map(() => ({ snapshot: { shared_interest_count: 0 } }));
  const slate = { items, evidence };
  const score = { ...options, launch: launch('{"probabilities":[0.2,0.6,0.6]}') };
  const demoOff = { ...demoEnv, MATCHING_ML_DEMO_RERANK: '0' };

  assert.equal(demoAccountEnabled(viewer, demoOff), true);
  assert.equal(demoEnabled(viewer, demoOff), false);
  assert.equal(demoAccountEnabled(user, demoEnv), false);
  assert.equal(demoAccountEnabled(viewer, { ...demoEnv, MATCHING_ML_SHADOW: '' }), false);
  assert.equal(demoAccountEnabled(viewer, { ...demoEnv, DB_NAME: 'production' }), false);

  assert.deepEqual(await rerankDemo(viewer, slate, demoEnv, score), [items[1], items[2], items[0]]);
  assert.equal(await rerankDemo(viewer, slate, demoOff, score), null);
  assert.equal(await rerankDemo(viewer, slate, env, score), null);
  assert.equal(await rerankDemo(user, slate, demoEnv, score), null);
  assert.equal(await rerankDemo(viewer, slate, { ...demoEnv, DB_NAME: 'production' }, score), null);
  assert.equal(await rerankDemo(viewer, { ...slate, items: [items[0], items[1], { user: { user_id: 'real-profile' } }] }, demoEnv, score), null);
  assert.equal(await rerankDemo(viewer, { ...slate, evidence: [evidence[0], evidence[1], {}] }, demoEnv, score), null);
  assert.equal(await rerankDemo(viewer, slate, demoEnv, { ...score, launch: launch(), timeout: 10 }), null);
});
