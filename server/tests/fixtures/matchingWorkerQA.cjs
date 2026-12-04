'use strict';

// Run exclusively against the disposable matching QA database, with the worker daemon stopped.
require('./matchingTestDatabase.cjs');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { spawn } = require('node:child_process');
const { setTimeout: sleep } = require('node:timers/promises');
const { sequelize, models } = require('../../utils/modelRegistry');
const { captureEvents, withEventForUse, query } = require('../../modules/ai_data/services/behavioralEvents.service');
const { updateScope } = require('../../modules/ai_data/services/matchingConsent.service');
const { purgeExpiredMatchingData } = require('../../modules/ai_data/services/matchingDeletion.service');
const { claimEvents, processClaim, runWorkerOnce, getEventStats } = require('../../modules/ai_data/services/matchingEventWorker.service');
const { readMatchingRetention } = require('../../config/matchingRetention');

const dating = 'dating_personalization';
const evaluation = 'evaluation_training';
const grant = (id, scope, granted, epoch) => updateScope(id, { scope, granted, expected_epoch: epoch });
const ledgerInsert = statement => statement.sql?.includes('INSERT INTO ai_data.matching_event_ledger');

async function crashChild() {
  sequelize.addHook('afterQuery', (_options, statement) => {
    // Simulate process/connection death after SQL insertion and before COMMIT or queue acknowledgement.
    if (ledgerInsert(statement)) process.exit(62);
  });
  await processClaim(JSON.parse(process.argv[3]));
  throw new Error('Crash checkpoint was never reached');
}

async function verify() {
  assert.equal((await models.Account.count()), 0, 'Requires empty disposable database');
  const ids = [randomUUID(), randomUUID()];
  const [actor, subject] = ids;
  const consent = (scope, granted, epoch) => Promise.all(ids.map(id => grant(id, scope, granted, epoch)));
  function served(a = actor, b = subject) {
    const now = new Date();
    const id = randomUUID();
    return {
      event_type: 'slate_served', actor_id: a, subject_id: b, occurred_at: now, authorization_at: now,
      business_key: 'slate_served:' + id, slate_id: randomUUID(), presentation_id: id, request_id: randomUUID(),
      surface: 'DISCOVER', position: 1, policy_version: 'matching-v2', feature_version: 'declared-v2', taxonomy_version: '1',
      sampling_probability: 1, payload: { selection_kind: 'ranked', sampling_policy_version: 'conditional-tail-v1',
        eligible_pool_size: 1, exploration_pool_size: 0, selection_probability: 1, position_probability_given_selection: 1 },
      snapshot: { scorer_version: 'declared-v2', ranked_at: now.toISOString(), reverse_preference: null,
        goal_compatibility: 'unknown', shared_interest_count: 0, viewer_interests_missing: true, subject_interests_missing: true },
    };
  }
  const count = async (table, scope) => Number((await query(`SELECT count(*) AS n FROM ai_data.${table}
    WHERE consent_scope=$scope`, { scope }))[0].n);
  const drained = async expected => {
    const result = await runWorkerOnce({ limit: 100 });
    assert.equal(result.errors, 0);
    assert.equal(result.processed, expected);
  };
  try {
    for (const id of ids) {
      await models.Account.create({ account_id: id, username: id, email: id + '@example.test', password_hash: 'qa-invalid' });
      await models.User.create({ user_id: id, account_id: id, full_name: 'Synthetic QA user' });
    }
    await consent(dating, true, 0);
    await grant(actor, evaluation, true, 0);
    const first = served();
    const [receipt] = await captureEvents([first]);
    assert.deepEqual(receipt.epochs, { [dating]: [1, 1] });
    await captureEvents([first]);
    const [claimed] = await claimEvents({ limit: 1 });
    const code = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [__filename, 'crash', JSON.stringify(claimed)], { windowsHide: true, stdio: 'inherit' });
      child.once('error', reject);
      child.once('exit', resolve);
    });
    assert.equal(code, 62);
    assert.equal(await count('matching_event_ledger', dating), 0);
    assert.equal((await claimEvents()).length, 0, 'Live lease hides abandoned work');
    await query("UPDATE ai_data.matching_event_outbox SET lease_until=clock_timestamp()-interval '1 second' WHERE event_id=$id",
      { id: claimed.event_id });
    const [[reclaimed], other] = await Promise.all([claimEvents({ limit: 1 }), claimEvents({ limit: 1 })])
      .then(sets => sets.sort((a, b) => b.length - a.length));
    assert.deepEqual(other, []);
    assert.equal(await processClaim(claimed), 'lost_lease');
    assert.equal(await processClaim(reclaimed), 'processed');
    assert.equal(await processClaim(reclaimed), 'lost_lease');
    assert.equal(await count('matching_event_ledger', dating), 1);
    assert.equal(await count('matching_event_ledger', evaluation), 0);
    await withEventForUse(claimed.event_id, dating, (_event, snapshot) => assert.deepEqual(snapshot, first.snapshot));
    const retention = readMatchingRetention();
    const shortLife = new Date(Date.now() + retention.processedOutboxMs + 2000);
    const cleanup = await purgeExpiredMatchingData(shortLife);
    assert.equal(cleanup.eventOutbox, 1);
    assert.equal(cleanup.eventLedger, 0);
    await captureEvents([first]);
    assert.equal(await count('matching_event_outbox', dating), 0, 'Ledger prevents requeue after outbox expiry');
    console.log('PASS Real process death after ledger insert, lease fencing, concurrent claims, logical replay, 72h cleanup and authorized use.');

    await grant(subject, evaluation, true, 0);
    const next = served(subject, actor);
    await captureEvents([next]);
    const claimedPair = await claimEvents({ limit: 2 });
    const target = claimedPair.find(row => row.consent_scope === dating);
    assert.equal(await processClaim(claimedPair.find(row => row.consent_scope === evaluation)), 'processed');
    let entered, release;
    const paused = new Promise(resolve => { entered = resolve; });
    const held = new Promise(resolve => { release = resolve; });
    sequelize.addHook('afterQuery', 'qa-pause-write', async (_options, statement) => {
      if (ledgerInsert(statement)) { entered(statement.connection.processID); await held; }
    });
    const writing = processClaim(target);
    let revoke;
    try {
      const pid = await Promise.race([paused, writing.then(() => assert.fail('Worker did not reach checkpoint'))]);
      revoke = grant(subject, dating, false, 1);
      // Verify a PostgreSQL waiter exists while ledger materialization holds the participant lock.
      let blocked = false;
      const end = Date.now() + 10000;
      while (!blocked && Date.now() < end) {
        const [row] = await query('SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE $pid::int=ANY(pg_blocking_pids(pid))) AS yes', { pid });
        blocked = row.yes;
        if (!blocked) await sleep(20);
      }
      assert.ok(blocked, 'Revocation should wait for worker transaction');
    } finally {
      release();
      await Promise.all([writing, revoke]);
      sequelize.removeHook('afterQuery', 'qa-pause-write');
    }
    for (const t of ['matching_event_outbox', 'matching_event_ledger', 'matching_feature_snapshots']) {
      assert.equal(await count(t, dating), 0);
      assert.equal(await count(t, evaluation), 1);
    }
    await grant(subject, dating, true, 2);
    const late = {
      event_type: 'card_impression', actor_id: actor, subject_id: subject, occurred_at: new Date(), authorization_at: first.occurred_at,
      business_key: 'card_impression:' + first.presentation_id, slate_id: first.slate_id, presentation_id: first.presentation_id,
      surface: 'DISCOVER', position: 1, expected_epochs: receipt.epochs, payload: { attribution: 'viewport' },
    };
    const [rejected] = await captureEvents([late]);
    assert.deepEqual(rejected.epochs, {});
    assert.equal(await withEventForUse(claimed.event_id, dating, () => assert.fail('Deleted event reused')), null);
    console.log('PASS Concurrent revoke after in-transaction worker insert, actor/subject erasure, independent purposes and stale-epoch replay after regrant.');

    await captureEvents([served(), served(subject, actor)]);
    await drained(4);
    const before = await getEventStats();
    assert.ok(before.feature_snapshot_coverage.with_snapshot >= 3);
    assert.equal(before.worker.backlog, 0);
    assert.ok(before.duplicate_scope_deliveries >= 2 && before.consent_scope_rejections >= 1);
    const obsolete = await purgeExpiredMatchingData(new Date(Date.now() + retention.rawBehaviorMs + 2000));
    assert.equal(obsolete.eventLedger, 5);
    assert.equal(obsolete.featureSnapshots, 5);
    assert.equal(await count('matching_event_outbox', dating), 0);
    assert.equal(await count('matching_event_outbox', evaluation), 0);
    console.log('PASS Retention of raw events and snapshots, current aggregate coverage, heartbeat and backlog.');
  } finally {
    await models.Account.destroy({ where: { account_id: ids } });
  }
}

(process.argv[2] === 'crash' ? crashChild() : verify()).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => sequelize.close());
