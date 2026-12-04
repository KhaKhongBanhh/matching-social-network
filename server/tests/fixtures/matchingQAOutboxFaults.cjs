'use strict';

const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');

async function runOutboxFaults({ register, putProfile, swipe, sequelize, models }) {
  require('./matchingTestDatabase.cjs');
  const { runWorkerOnce } = require('../../modules/ai_data/services/matchingEventWorker.service');
  const a = await register('M6 QA outbox actor');
  const b = await register('M6 QA outbox subject');
  const ids = [a.userId, b.userId].sort();
  for (const id of ids) assert.match(id, /^[a-f0-9-]{36}$/i);
  for (const actor of [a, b]) {
    await putProfile(actor, { is_active: true });
    await actor.request('settings/ai-consent/scopes', { method: 'PUT', body: {
      scope: 'evaluation_training', granted: true, expected_epoch: 0,
    } });
  }
  async function withRejectedInsert(type, work) {
    assert.ok(['swipe_committed', 'match_created'].includes(type));
    // Existing rows remain valid. Reject only this fixture pair's new writes.
    await sequelize.query(`ALTER TABLE ai_data.matching_event_outbox ADD CONSTRAINT matching_qa_reject
      CHECK (event_type <> '${type}' OR actor_id NOT IN ('${ids[0]}','${ids[1]}')
        OR subject_id NOT IN ('${ids[0]}','${ids[1]}')) NOT VALID`);
    try {
      await work();
    } finally {
      await sequelize.query('ALTER TABLE ai_data.matching_event_outbox DROP CONSTRAINT matching_qa_reject');
    }
  }
  const countSwipes = (from, to) => models.SwipeInteraction.count({ where: { swiper_id: from.userId, swiped_id: to.userId } });
  const countMatches = () => models.DatingMatch.count({ where: { user_id_1: ids[0], user_id_2: ids[1] } });
  const pairCounts = async (table, type, pending = false) => {
    assert.ok(['matching_event_outbox', 'matching_event_ledger'].includes(table));
    const [[row]] = await sequelize.query(`SELECT COUNT(*)::int AS n FROM ai_data.${table}
      WHERE actor_id=ANY($pair::varchar[]) AND subject_id=ANY($pair::varchar[]) AND event_type=$type
      ${pending ? 'AND processed_at IS NULL' : ''}`, { bind: { pair: ids, type } });
    return row.n;
  };
  await withRejectedInsert('swipe_committed', async () => {
    await assert.rejects(swipe(a, b, 'RIGHT'), { status: 500 });
    assert.equal(await countSwipes(a, b), 0);
    assert.equal(await pairCounts('matching_event_outbox', 'swipe_committed'), 0);
  });
  await swipe(a, b, 'RIGHT');
  await withRejectedInsert('match_created', async () => {
    await assert.rejects(swipe(b, a, 'RIGHT'), { status: 500 });
    assert.equal(await countSwipes(b, a), 0);
    assert.equal(await countMatches(), 0);
    assert.equal(await pairCounts('matching_event_outbox', 'swipe_committed'), 1);
    assert.equal(await pairCounts('matching_event_outbox', 'match_created'), 0);
  });
  const match = await swipe(b, a, 'RIGHT');
  assert.equal(await countMatches(), 1);
  const conversationId = match.data.match.conversation_id;
  const key = randomUUID();
  const send = () => a.request('conversations/' + conversationId + '/messages', { method: 'POST', body: {
    client_message_id: key, content: 'Synthetic statement-timeout fixture',
  } });
  const countMessages = () => models.Message.count({ where: { conversation_id: conversationId, client_message_id: key } });
  await sequelize.query(`
    CREATE FUNCTION ai_data.matching_qa_lock_timeout() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      PERFORM set_config('lock_timeout','150ms',true);
      PERFORM pg_advisory_xact_lock(32619, 260622);
      RETURN NEW;
    END $$;
    CREATE TRIGGER matching_qa_lock_timeout BEFORE INSERT ON ai_data.matching_event_outbox FOR EACH ROW
      WHEN (NEW.event_type = 'human_message_sent' AND NEW.actor_id = '${a.userId}' AND NEW.subject_id = '${b.userId}')
      EXECUTE FUNCTION ai_data.matching_qa_lock_timeout();
  `);
  try {
    await sequelize.transaction(async transaction => {
      await sequelize.query('SELECT pg_advisory_xact_lock(32619, 260622)', { transaction });
      await assert.rejects(send(), { status: 500 });
      assert.equal(await countMessages(), 0);
      assert.equal(await pairCounts('matching_event_outbox', 'human_message_sent'), 0);
    });
  } finally {
    await sequelize.query(`
      DROP TRIGGER matching_qa_lock_timeout ON ai_data.matching_event_outbox;
      DROP FUNCTION ai_data.matching_qa_lock_timeout()
    `);
  }
  await send();
  await send();
  assert.equal(await countMessages(), 1);

  // The API processes the operations while no worker runs. The committed rows
  // are visible to a separate DB session before worker startup.
  assert.equal(await pairCounts('matching_event_outbox', 'match_created', true), 1);
  assert.equal(await pairCounts('matching_event_outbox', 'human_message_sent', true), 1);
  assert.equal(await pairCounts('matching_event_ledger', 'match_created'), 0);
  await sequelize.query(`ALTER TABLE ai_data.matching_event_ledger ADD CONSTRAINT matching_qa_worker_reject
    CHECK (event_type <> 'human_message_sent' OR actor_id <> '${a.userId}' OR subject_id <> '${b.userId}') NOT VALID`);
  let attempt;
  try {
    attempt = await runWorkerOnce({ limit: 100 });
    assert.equal(attempt.errors, 1);
    assert.equal(await pairCounts('matching_event_outbox', 'human_message_sent', true), 1);
    assert.equal(await pairCounts('matching_event_ledger', 'human_message_sent'), 0);
    const [[failed]] = await sequelize.query(`SELECT last_error,attempts,lease_token,next_attempt_at > clock_timestamp() AS backing_off
      FROM ai_data.matching_event_outbox WHERE actor_id=$actor AND subject_id=$subject AND event_type='human_message_sent'`,
    { bind: { actor: a.userId, subject: b.userId } });
    assert.deepEqual(failed, { last_error: 'processing_error', attempts: 1, lease_token: null, backing_off: true });
  } finally {
    await sequelize.query('ALTER TABLE ai_data.matching_event_ledger DROP CONSTRAINT matching_qa_worker_reject');
  }
  await sequelize.query(`UPDATE ai_data.matching_event_outbox SET next_attempt_at=clock_timestamp()
    WHERE actor_id=$actor AND subject_id=$subject AND event_type='human_message_sent'`,
  { bind: { actor: a.userId, subject: b.userId } });
  for (let i = 0; i < 20; i++) {
    const result = await runWorkerOnce({ limit: 100 });
    assert.equal(result.errors, 0);
    if (result.claimed < 100) break;
  }
  assert.equal(await pairCounts('matching_event_ledger', 'match_created'), 1);
  assert.equal(await pairCounts('matching_event_ledger', 'human_message_sent'), 1);
  console.log('PASS: PostgreSQL outbox constraint failures roll back swipe and match, lock timeout rolls back message send, committed events drain after worker startup.');
  console.log(`PASS: forced ledger insert failure requeued after backoff (${attempt.errors}/${attempt.claimed} rows on the faulted run), then persisted once.`);
}

module.exports = { runOutboxFaults };
