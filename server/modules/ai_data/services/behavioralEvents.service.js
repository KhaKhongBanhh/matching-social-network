'use strict';

const { createHash } = require('node:crypto');
const { QueryTypes } = require('sequelize');
const { sequelize } = require('../../../utils/modelRegistry');
const { readMatchingRetention } = require('../../../config/matchingRetention');
const { withAuthorizedUse } = require('./matchingConsent.service');
const { SCOPES, OUTCOME_SCOPE, OUTCOME_TYPES, eventFields, validateEvent } = require('./behavioralEventValidation');

const query = (sql, bind, transaction) => sequelize.query(sql, {
  type: QueryTypes.SELECT, bind, transaction, logging: false,
});
const digest = values => createHash('sha256').update(JSON.stringify(values)).digest('hex');
const pairId = (actorId, subjectId) => digest([actorId, subjectId].sort());

// A stable opaque UUID per logical directed occurrence. The DB key adds purpose
// so one consent can be independently erased, including after outbox cleanup.
function eventId(event, epochs = []) {
  const hash = digest([event.event_type, event.actor_id, event.subject_id, event.business_key, ...epochs]);
  return [hash.slice(0, 8), hash.slice(8, 12), '8' + hash.slice(13, 16),
    ((parseInt(hash[16], 16) & 3) | 8).toString(16) + hash.slice(17, 20), hash.slice(20, 32)].join('-');
}

async function lockPeople(ids, transaction) {
  // The ordinality reproduces withUserPair's JS sort exactly, independently of DB collation.
  await query(`SELECT u.user_id FROM unnest($ids::varchar[]) WITH ORDINALITY AS requested(id, seq)
    JOIN account.users u ON u.user_id = requested.id ORDER BY requested.seq FOR UPDATE OF u`,
  { ids: [...new Set(ids)].sort() }, transaction);
}

async function consentRows(ids, transaction) {
  const rows = await query(`SELECT c.user_id,c.scope,c.epoch,c.granted_at FROM ai_data.matching_consents c
    JOIN account.users u ON u.user_id=c.user_id JOIN account.accounts a ON a.account_id=u.account_id
    WHERE c.user_id = ANY($ids::varchar[]) AND c.scope = ANY($scopes::text[]) AND c.granted AND a.is_active`,
  { ids: [...new Set(ids)], scopes: SCOPES }, transaction);
  return new Map(rows.map(row => [JSON.stringify([row.user_id, row.scope]), row]));
}

function currentEpochs(grants, actor, subject, scope, at, expected) {
  const rows = [actor, subject].map(id => grants.get(JSON.stringify([id, scope])));
  if (rows.some(row => !row || row.granted_at > at)) return null;
  const epochs = rows.map(row => row.epoch);
  if (expected !== undefined && epochs.some((epoch, i) => expected[scope]?.[i] !== epoch)) return null;
  return epochs;
}

async function captureEvents(events, transaction) {
  if (!Array.isArray(events) || events.length > 100) throw new TypeError('Invalid behavioral event batch');
  events.forEach(validateEvent);
  if (!events.length) return [];
  if (!transaction && events.some(event => OUTCOME_TYPES.includes(event.event_type))) {
    throw new TypeError('Outcome intake requires a business transaction');
  }
  if (!transaction) return sequelize.transaction(tx => captureEvents(events, tx));

  const ids = events.flatMap(event => [event.actor_id, event.subject_id]);
  await lockPeople(ids, transaction);
  const grants = await consentRows(ids, transaction);
  const receivedAt = new Date();
  const { rawBehaviorMs, behavioralEvidenceMaxMs } = readMatchingRetention();
  const records = [];
  let rejected = 0;
  const receipts = events.map(event => {
    const id = eventId(event);
    const occurred = new Date(event.occurred_at);
    const isOutcome = OUTCOME_TYPES.includes(event.event_type);
    const earliest = new Date(Math.min(occurred.getTime(), new Date(event.authorization_at ?? occurred).getTime(),
      new Date(event.snapshot?.ranked_at ?? occurred).getTime(), new Date(event.payload.introduction_at ?? occurred).getTime()));
    const epochs = {};
    for (const scope of isOutcome ? [OUTCOME_SCOPE] : SCOPES) {
      const pair = currentEpochs(grants, event.actor_id, event.subject_id, scope, earliest, event.expected_epochs);
      if (!pair || occurred > receivedAt || earliest <= receivedAt.getTime() - rawBehaviorMs) {
        rejected++;
        continue;
      }
      epochs[scope] = pair;
      const data = Object.fromEntries(Object.keys(eventFields).filter(key => Object.hasOwn(event, key)).map(key => [key, event[key]]));
      records.push({
        event_id: eventId(event, pair), occurrence_id: id, event_type: event.event_type, consent_scope: scope, consent_epoch: pair[0],
        subject_consent_epoch: pair[1], actor_id: event.actor_id, subject_id: event.subject_id,
        pair_id: pairId(event.actor_id, event.subject_id), occurred_at: occurred, received_at: receivedAt,
        expires_at: new Date(occurred.getTime() + rawBehaviorMs), event_data: { ...data, payload: event.payload },
        snapshot: event.snapshot ? { features: event.snapshot,
          expires_at: new Date(new Date(event.snapshot.ranked_at).getTime() + behavioralEvidenceMaxMs) } : null,
        schema_version: isOutcome ? 3 : 2,
      });
    }
    return { occurrence_id: id, epochs };
  });
  let inserted = 0;
  if (records.length) {
    const rows = await query(`INSERT INTO ai_data.matching_event_outbox
      (event_id,occurrence_id,event_type,consent_scope,consent_epoch,subject_consent_epoch,actor_id,subject_id,pair_id,
       occurred_at,received_at,expires_at,event_data,snapshot,schema_version)
      SELECT src.* FROM jsonb_to_recordset($records::jsonb) AS src(
        event_id uuid,occurrence_id uuid,event_type text,consent_scope text,consent_epoch integer,subject_consent_epoch integer,
        actor_id varchar,subject_id varchar,pair_id text,occurred_at timestamptz,received_at timestamptz,
        expires_at timestamptz,event_data jsonb,snapshot jsonb,schema_version smallint)
      WHERE NOT EXISTS (SELECT 1 FROM ai_data.matching_event_ledger l
        WHERE l.event_id=src.event_id AND l.consent_scope=src.consent_scope)
      ON CONFLICT DO NOTHING RETURNING event_id`, { records: JSON.stringify(records) }, transaction);
    inserted = rows.length;
  }
  if (rejected || inserted < records.length) {
    await query(`UPDATE ai_data.matching_event_metrics SET duplicate_count=duplicate_count+$duplicates,
      consent_rejections=consent_rejections+$rejected`, { duplicates: records.length - inserted, rejected }, transaction);
  }
  return receipts;
}

// All future purpose-specific readers should operate inside this callback. The
// first lookup retrieves only the identities/epochs needed to acquire M2 locks.
async function withEventForUse(id, scope, work) {
  if (!SCOPES.includes(scope)) throw new TypeError('Invalid matching purpose');
  const bind = { id, scope };
  const key = 'event_id=$id AND consent_scope=$scope AND expires_at>clock_timestamp()';
  const [source] = await query(`SELECT actor_id,subject_id,consent_epoch,subject_consent_epoch,occurred_at
    FROM ai_data.matching_event_ledger WHERE ${key}`, bind);
  if (!source) return null;
  return withAuthorizedUse({
    scope, actor: { userId: source.actor_id, epoch: source.consent_epoch },
    subject: { userId: source.subject_id, epoch: source.subject_consent_epoch }, occurredAt: source.occurred_at,
  }, async transaction => {
    const [event] = await query(`SELECT * FROM ai_data.matching_event_ledger WHERE ${key} FOR SHARE`, bind, transaction);
    if (!event) return null;
    const evidenceCutoff = new Date(Date.now() - readMatchingRetention().behavioralEvidenceMaxMs);
    const [snapshot] = await query(`SELECT features FROM ai_data.matching_feature_snapshots WHERE ${key}
      AND (features->>'ranked_at')::timestamptz > $evidenceCutoff FOR SHARE`, { ...bind, evidenceCutoff }, transaction);
    return work(event, snapshot?.features ?? null, transaction);
  });
}

module.exports = { captureEvents, withEventForUse, consentRows, lockPeople, currentEpochs, eventId, pairId, query };
