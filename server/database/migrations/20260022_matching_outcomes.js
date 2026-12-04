'use strict';

const behaviorTypes = "'slate_served','card_impression','detail_open','swipe_committed'";
const outcomeTypes = "'match_created','human_message_sent','human_message_recalled','unmatched','blocked'";
const tables = ['matching_event_outbox', 'matching_event_ledger'];

module.exports = {
  async up(queryInterface) {
    const db = queryInterface.sequelize;
    await db.transaction(async transaction => {
      for (const table of tables) {
        await db.query(`
          ALTER TABLE ai_data.${table}
            DROP CONSTRAINT ${table}_schema_version_check,
            DROP CONSTRAINT ${table}_event_type_check,
            ADD CONSTRAINT ${table}_versioned_event_check CHECK (
              (schema_version = 2 AND event_type IN (${behaviorTypes})) OR
              (schema_version = 3 AND event_type IN (${outcomeTypes}) AND consent_scope = 'evaluation_training')
            )
        `, { transaction });
      }
      await db.query(`
        CREATE TABLE ai_data.matching_conversation_attributions (
          match_id varchar(50) PRIMARY KEY REFERENCES dating.dating_matches(match_id) ON DELETE CASCADE,
          pair_id char(64) NOT NULL,
          conversation_id varchar(50) NOT NULL UNIQUE REFERENCES conversation.conversations(conversation_id) ON DELETE CASCADE,
          actor_id varchar(50) NOT NULL REFERENCES account.users(user_id) ON DELETE CASCADE,
          subject_id varchar(50) NOT NULL REFERENCES account.users(user_id) ON DELETE CASCADE,
          consent_epoch integer NOT NULL CHECK (consent_epoch > 0),
          subject_consent_epoch integer NOT NULL CHECK (subject_consent_epoch > 0),
          matched_at timestamptz NOT NULL,
          expires_at timestamptz NOT NULL,
          conversation_origin text NOT NULL CHECK (conversation_origin IN ('new','reused')),
          matching_source text CHECK (matching_source IN ('DISCOVER','INCOMING_LIKES_GRID','INCOMING_LIKES_DETAIL')),
          policy_version text CHECK (policy_version IN ('matching-v1','matching-v2','incoming-v1')),
          presentation_id uuid,
          introduction_at timestamptz,
          CHECK (actor_id <> subject_id AND matched_at < expires_at),
          CHECK ((matching_source IS NULL AND policy_version IS NULL AND presentation_id IS NULL AND introduction_at IS NULL)
            OR (matching_source IS NOT NULL AND policy_version IS NOT NULL AND presentation_id IS NOT NULL
              AND introduction_at IS NOT NULL
              AND introduction_at BETWEEN matched_at - interval '168 hours' AND matched_at))
        );
        CREATE INDEX matching_attributions_actor ON ai_data.matching_conversation_attributions(actor_id);
        CREATE INDEX matching_attributions_subject ON ai_data.matching_conversation_attributions(subject_id);
        CREATE INDEX matching_attributions_expiry ON ai_data.matching_conversation_attributions(expires_at);
        CREATE INDEX matching_attributions_pair ON ai_data.matching_conversation_attributions(pair_id, matched_at);
        CREATE INDEX matching_ledger_match_outcomes
          ON ai_data.matching_event_ledger ((event_data->'payload'->>'match_id'), occurred_at)
          WHERE schema_version = 3;
        CREATE INDEX matching_outbox_match_outcomes
          ON ai_data.matching_event_outbox ((event_data->'payload'->>'match_id'), occurred_at)
          WHERE schema_version = 3 AND processed_at IS NULL;
        CREATE INDEX matching_ledger_attributed_pair
          ON ai_data.matching_event_ledger(pair_id, occurred_at)
          WHERE consent_scope = 'evaluation_training' AND event_type IN ('card_impression','detail_open','swipe_committed');
        CREATE INDEX matching_outbox_attributed_pair
          ON ai_data.matching_event_outbox(pair_id, occurred_at)
          WHERE consent_scope = 'evaluation_training' AND event_type IN ('card_impression','detail_open','swipe_committed')
            AND processed_at IS NULL;
      `, { transaction });
    });
  },
  async down(queryInterface) {
    const db = queryInterface.sequelize;
    await db.transaction(async transaction => {
      await db.query(`
        DROP INDEX ai_data.matching_outbox_attributed_pair, ai_data.matching_ledger_attributed_pair,
          ai_data.matching_ledger_match_outcomes, ai_data.matching_outbox_match_outcomes;
        DROP TABLE ai_data.matching_conversation_attributions;
      `, { transaction });
      for (const table of tables) {
        await db.query(`
          DELETE FROM ai_data.${table} WHERE schema_version = 3;
          ALTER TABLE ai_data.${table}
            DROP CONSTRAINT ${table}_versioned_event_check,
            ADD CONSTRAINT ${table}_schema_version_check CHECK (schema_version = 2),
            ADD CONSTRAINT ${table}_event_type_check CHECK (event_type IN (${behaviorTypes}))
        `, { transaction });
      }
    });
  },
};
