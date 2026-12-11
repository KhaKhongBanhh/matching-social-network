'use strict';

// Exclusive disposable QA database. Run with the daemon stopped.
require('./matchingTestDatabase.cjs');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { spawn } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const { QueryTypes } = require('sequelize');
const { sequelize, models } = require('../../utils/modelRegistry');
const PostService = require('../../modules/content/services/post.service');
const { updateScope } = require('../../modules/ai_data/services/matchingConsent.service');
const { claimSocialSources, processSocialClaim, runSocialWorkerOnce, withSocialEvidence, getSocialEvidenceStats } =
  require('../../modules/ai_data/services/matchingSocialEvidence.service');
const { purgeExpiredMatchingData } = require('../../modules/ai_data/services/matchingDeletion.service');
const { readMatchingRetention } = require('../../config/matchingRetention');

const scope = 'social_personalization';
const grant = (id, granted, epoch) => updateScope(id, { scope, granted, expected_epoch: epoch });
const query = (sql, bind = {}) => sequelize.query(sql, { type: QueryTypes.SELECT, bind, logging: false });
const projectionInsert = statement => statement.sql?.includes('INSERT INTO ai_data.matching_social_evidence');

async function benchmark(author, saver) {
  await grant(author, true, 0);
  await grant(saver, true, 0);
  const count = 24;
  let enqueued = 0;
  sequelize.addHook('beforeQuery', 'qa-social-count', () => { enqueued++; });
  try {
    const producingAt = performance.now();
    for (let i = 0; i < count; i++) {
      const post = await PostService.createPost(author, { content: '#photography #music' });
      await PostService.setSaved(post.post_id, saver, true);
    }
    const producedMs = performance.now() - producingAt;
    const queriesForPostsAndSaves = enqueued;
    const pending = await getSocialEvidenceStats();
    assert.equal(pending.worker.backlog, count * 2);
    const batches = [];
    let errors = 0;
    let processed = 0;
    const drainingAt = performance.now();
    while (processed < pending.worker.backlog) {
      const start = performance.now();
      const before = enqueued;
      const batch = await runSocialWorkerOnce({ limit: 12 });
      assert.ok(batch.processed > 0);
      processed += batch.processed;
      errors += batch.errors;
      batches.push({ execution_ms: Number((performance.now() - start).toFixed(2)), queries: enqueued - before });
    }
    const drainMs = performance.now() - drainingAt;
    const after = await getSocialEvidenceStats();
    assert.equal(after.worker.backlog, 0);
    console.log(JSON.stringify({
      entries: processed,
      posts_and_saves: count * 2,
      post_save_total_queries: queriesForPostsAndSaves,
      enqueue_per_second: Number((processed * 1000 / producedMs).toFixed(2)),
      backlog_before_after: [pending.worker.backlog, after.worker.backlog],
      batching: batches,
      processing_latency_ms: after.processing_latency_ms,
      drained_per_second: Number((processed * 1000 / drainMs).toFixed(2)),
      worker_errors: errors,
      retry_rate: errors / processed,
    }));
  } finally { sequelize.removeHook('beforeQuery','qa-social-count'); }
}

async function workerCrash() {
  sequelize.addHook('afterQuery', (_options, statement) => {
    if (projectionInsert(statement)) process.exit(62);
  });
  await processSocialClaim(JSON.parse(process.argv[3]));
  throw new Error('Worker did not reach crash checkpoint');
}

async function verify() {
  assert.equal(await models.Account.count(), 0, 'Social QA requires an empty disposable database');
  const ids = [randomUUID(), randomUUID()];
  const [author, saver] = ids;
  const read = id => withSocialEvidence(id, rows => rows);
  const count = async table => (await query('SELECT count(*)::int AS n FROM ai_data.' + table))[0].n;
  try {
    for (const id of ids) {
      await models.Account.create({ account_id: id, username: id, email: id + '@example.test', password_hash: 'qa-invalid' });
      await models.User.create({ user_id: id, account_id: id, full_name: 'Synthetic QA user' });
      await models.UserProfile.create({ user_id: id, privacy_level: 'PRIVATE' });
    }
    if (process.argv[2] === 'benchmark') {
      await benchmark(author, saver);
      return;
    }
    const legacy = await PostService.createPost(author, { content: 'Legacy #photography' });
    await PostService.setSaved(legacy.post_id, saver, true);
    await grant(author, true, 0);
    await grant(saver, true, 0);
    await PostService.updatePost(legacy.post_id, author, { content: 'Existing alias #chụpảnh' });
    await PostService.setSaved(legacy.post_id, saver, true);
    await PostService.createPost(author, { content: '#photography', visibility: 'FRIENDS' });
    await PostService.createPost(author, { content: '#photography', visibility: 'PRIVATE' });
    assert.equal(await count('matching_social_sources'), 0);

    const post = await PostService.createPost(author, { content: 'Fixture #photography #music' });
    const firstRevision = (await query('SELECT source_revision FROM ai_data.matching_social_sources'))[0].source_revision;
    const [initial] = await claimSocialSources({ limit: 1 });
    assert.equal(initial.source_revision, firstRevision, 'Capture survives worker downtime');
    const exit = await new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [__filename, 'crash', JSON.stringify(initial)], { windowsHide: true, stdio: 'inherit' });
      child.once('error', reject);
      child.once('exit', resolve);
    });
    assert.equal(exit, 62);
    assert.equal(await count('matching_social_evidence'), 0, 'Uncommitted projection rolled back');
    assert.deepEqual(await claimSocialSources(), [], 'Active lease prevents concurrent claiming');
    await query("UPDATE ai_data.matching_social_sources SET lease_until=clock_timestamp()-interval '1 second'");
    const claims = await Promise.all([claimSocialSources({ limit: 1 }), claimSocialSources({ limit: 1 })]);
    const [reclaimed] = claims.flat();
    assert.equal(claims.flat().length, 1);
    assert.equal(await processSocialClaim(initial), false);
    assert.equal(await processSocialClaim(reclaimed), true);
    assert.equal(await processSocialClaim(reclaimed), false);
    assert.deepEqual((await read(author)).map(r => [r.source_type,r.topic_id]), [['public_hashtag','photography']]);
    console.log('PASS social capture survives worker downtime, crash rollback, lease expiry, concurrent claim and replay. No pre-grant backfill.');

    await Promise.all([PostService.setSaved(post.post_id, saver, true), PostService.setSaved(post.post_id, saver, true)]);
    const [oldSave] = await claimSocialSources();
    await PostService.setSaved(post.post_id, saver, false);
    await PostService.setSaved(post.post_id, saver, true);
    assert.equal(await processSocialClaim(oldSave), false);
    const [fresh] = await claimSocialSources();
    assert.ok(BigInt(fresh.source_revision) > BigInt(oldSave.source_revision));
    let entered;
    let release;
    const paused = new Promise(resolve => { entered = resolve; });
    const held = new Promise(resolve => { release = resolve; });
    sequelize.addHook('afterQuery', 'qa-social-pause', async (_options, statement) => {
      if (projectionInsert(statement)) { entered(statement.connection.processID); await held; }
    });
    const work = processSocialClaim(fresh);
    let deletion;
    try {
      const pid = await Promise.race([paused, work.then(() => assert.fail('Projection did not pause'))]);
      deletion = PostService.deletePost(post.post_id, { userId: author, role: 'USER' });
      let blocked = false;
      const end = Date.now() + 10_000;
      while (!blocked && Date.now() < end) {
        const [row] = await query('SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE $pid::int=ANY(pg_blocking_pids(pid))) AS waiting', { pid });
        blocked = row.waiting;
        if (!blocked) await delay(20);
      }
      assert.ok(blocked, 'Post deletion should wait for the worker source lock');
    } finally {
      release();
      await Promise.all([work, deletion]);
      sequelize.removeHook('afterQuery', 'qa-social-pause');
    }
    assert.equal(await count('matching_social_sources'), 0);
    assert.equal(await count('matching_social_evidence'), 0);

    const changed = await PostService.createPost(author, { content: '#music' });
    await PostService.setSaved(changed.post_id, saver, true);
    const old = await claimSocialSources({ limit: 50 });
    await grant(saver, false, 1);
    await grant(saver, true, 2);
    for (const claim of old) await processSocialClaim(claim);
    assert.deepEqual(await read(saver), []);
    await PostService.setSaved(changed.post_id, saver, true);
    assert.equal(await count('matching_social_sources'), 1, 'Idempotent old save stays inactive after regrant');
    await PostService.setSaved(changed.post_id, saver, false);
    await PostService.setSaved(changed.post_id, saver, true);
    await runSocialWorkerOnce();
    assert.equal((await read(saver))[0].consent_epoch, 3);
    await PostService.updatePost(changed.post_id, author, { content: '#reading' });
    await runSocialWorkerOnce();
    assert.deepEqual((await read(author)).map(r => r.topic_id), ['reading']);
    assert.deepEqual(await read(saver), []);
    await PostService.updatePost(changed.post_id, author, { visibility: 'FRIENDS' });
    assert.deepEqual(await read(author), []);
    const expires = await PostService.createPost(author, { content: '#travel' });
    await runSocialWorkerOnce();
    const future = new Date(Date.now() + readMatchingRetention().rawBehaviorMs + 2000);
    const removed = await purgeExpiredMatchingData(future);
    assert.ok(removed.social.socialSourceRevisions >= 1);
    assert.equal(await count('matching_social_evidence'), 0);
    assert.ok(await models.Post.findByPk(expires.post_id));
    assert.ok((await getSocialEvidenceStats()).withdrawn_revisions >= 5);
    console.log('PASS social source races, out-of-order claims, duplicate saves, revoke/regrant, edits, privacy and retention.');

    const beforeFault = await models.Post.count();
    sequelize.addHook('afterQuery', 'qa-social-fail', (_options, statement) => {
      if (statement.sql?.includes('INSERT INTO ai_data.matching_social_sources')) throw new Error('QA enqueue failure');
    });
    try {
      await assert.rejects(PostService.createPost(author, { content: '#music' }), /QA enqueue failure/);
    } finally { sequelize.removeHook('afterQuery', 'qa-social-fail'); }
    assert.equal(await models.Post.count(), beforeFault);
    assert.equal(await count('matching_social_sources'), 0);

    const blocker = await sequelize.transaction();
    try {
      await sequelize.query('LOCK TABLE ai_data.matching_social_sources IN SHARE MODE', { transaction: blocker });
      sequelize.addHook('afterQuery', 'qa-social-timeout', async (_options, statement) => {
        if (statement.sql?.includes('INSERT INTO "content"."posts"')) {
          await statement.connection.query("SET LOCAL lock_timeout='150ms'");
        }
      });
      await assert.rejects(PostService.createPost(author, { content: '#music' }), error => error.original?.code === '55P03');
    } finally {
      sequelize.removeHook('afterQuery','qa-social-timeout');
      await blocker.rollback();
    }
    assert.equal(await models.Post.count(), beforeFault);
    assert.equal(await count('matching_social_sources'), 0);
    console.log('PASS social enqueue failure and PostgreSQL lock timeout both roll back authored post and queue atomically.');
  } finally {
    const posts = await models.Post.findAll({ attributes: ['post_id','is_deleted'], where: { user_id: ids } });
    for (const post of posts) {
      if (!post.is_deleted) {
        const owner = await models.Post.findByPk(post.post_id, { attributes: ['user_id'] });
        await PostService.deletePost(post.post_id, { userId: owner.user_id, role: 'USER' });
      }
    }
    await models.Post.destroy({ where: { user_id: ids } });
    await models.Account.destroy({ where: { account_id: ids } });
  }
}

(process.argv[2] === 'crash' ? workerCrash() : verify()).catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(() => sequelize.close());
