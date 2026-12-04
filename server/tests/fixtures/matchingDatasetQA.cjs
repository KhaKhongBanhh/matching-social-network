'use strict';

require('./matchingTestDatabase.cjs');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { sequelize, models } = require('../../utils/modelRegistry');
const { captureEvents } = require('../../modules/ai_data/services/behavioralEvents.service');
const { runWorkerOnce } = require('../../modules/ai_data/services/matchingEventWorker.service');
const { updateScope } = require('../../modules/ai_data/services/matchingConsent.service');
const { purgeExpiredMatchingData } = require('../../modules/ai_data/services/matchingDeletion.service');
const { exportReal, withDataset } = require('../../scripts/matchingDatasets.cjs');

async function main() {
  assert.equal(await models.Account.count(), 0);
  const ids = [randomUUID(), randomUUID()];
  const records = [];
  const grant = (id, granted, expected_epoch) => updateScope(id, { scope: 'evaluation_training', granted, expected_epoch });
  const sql = (query, bind) => sequelize.query(query, { bind, logging: false });
  try {
    const clean = await exportReal();
    const empty = clean.manifest.dataset_id;
    records.push(empty);
    assert.equal(clean.manifest.record_count, 0);
    assert.equal(clean.readiness.status, 'NOT_READY');
    assert.equal(await withDataset(empty, document => JSON.parse(document).manifest.source_kind), 'real');
    for (const id of ids) {
      await models.Account.create({ account_id: id, email: id + '@example.test', username: 'qa-' + id,
        password_hash: 'qa-only-invalid', is_active: true, is_email_verified: true });
      await models.User.create({ user_id: id, account_id: id, full_name: 'Synthetic dataset fixture' });
      await grant(id, true, 0);
      await sql('INSERT INTO ai_data.matching_dataset_enrollment(user_id) VALUES ($id)', { id });
    }
    const now = new Date();
    await captureEvents([{ event_type: 'slate_served', actor_id: ids[0], subject_id: ids[1], occurred_at: now,
      business_key: randomUUID(), presentation_id: randomUUID(), slate_id: randomUUID(), position: 1, surface: 'DISCOVER',
      policy_version: 'matching-v2', payload: { selection_kind: 'ranked', sampling_policy_version: 'conditional-tail-v1' } }]);
    assert.equal((await runWorkerOnce({ limit: 20 })).errors, 0);
    const contaminated = await exportReal();
    records.push(contaminated.manifest.dataset_id);
    assert.equal(contaminated.manifest.record_count, 0);
    assert.equal(contaminated.quality.source_audit.consent_or_provenance_exclusions, 1);
    console.log('PASS M8: valid empty real dataset and proven QA exclusion even with consent and enrollment.');

    // Attach QA-only lineage to empty documents to force lifecycle paths while
    // leaving synthetic participants and behavior out of all real documents.
    for (const id of ids) await sql(`INSERT INTO ai_data.matching_dataset_participants(dataset_id,user_id,consent_epoch)
      VALUES($dataset,$id,1)`, { dataset: empty, id });
    await assert.rejects(withDataset(empty, () => assert.fail('QA evidence accessed')), /unavailable/);
    await grant(ids[1], false, 1);
    await grant(ids[1], true, 2);
    const [[revoked]] = await sql('SELECT document,invalidation_reason FROM ai_data.matching_dataset_registry WHERE dataset_id=$id', { id: empty });
    assert.deepEqual(revoked, { document: null, invalidation_reason: 'revoke' });
    await assert.rejects(withDataset(empty, () => assert.fail('Revoked dataset accessed')), /unavailable/);
    const expiring = contaminated.manifest.dataset_id;
    await sql('UPDATE ai_data.matching_dataset_registry SET expires_at=clock_timestamp() WHERE dataset_id=$id', { id: expiring });
    await assert.rejects(withDataset(expiring, () => assert.fail('Expired dataset accessed')), /unavailable/);
    assert.equal((await purgeExpiredMatchingData()).datasets, 1);
    const [[expired]] = await sql('SELECT document,invalidation_reason FROM ai_data.matching_dataset_registry WHERE dataset_id=$id', { id: expiring });
    assert.deepEqual(expired, { document: null, invalidation_reason: 'expiry' });
    await assert.rejects(sql(`INSERT INTO ai_data.matching_dataset_registry(dataset_id,source_kind,manifest,document)
      VALUES($id,'real','{"source_kind":"synthetic"}','{}')`, { id: randomUUID() }), /check constraint/);
    const removed = await exportReal();
    records.push(removed.manifest.dataset_id);
    const removedId = removed.manifest.dataset_id;
    await sql(`INSERT INTO ai_data.matching_dataset_participants(dataset_id,user_id,consent_epoch)
      VALUES($dataset,$id,1)`, { dataset: removedId, id: ids[0] });
    await sql('DELETE FROM ai_data.matching_dataset_enrollment WHERE user_id=$id', { id: ids[0] });
    await assert.rejects(withDataset(removedId, () => assert.fail('Removed source accessed')), /unavailable/);
    console.log('PASS M8: registry provenance constraint, revoke/regrant, expired access blocked and retention erases payload.');
  } finally {
    if (records.length) await models.AiDataset.destroy({ where: { dataset_id: records } });
    await models.Account.destroy({ where: { account_id: ids } });
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; }).finally(() => sequelize.close());
