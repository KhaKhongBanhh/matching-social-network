'use strict';

module.exports = {
  async up(queryInterface) {
    const db = queryInterface.sequelize;
    await db.transaction(transaction => db.query(`
      CREATE TABLE ai_data.matching_interest_controls (
        user_id varchar(50) NOT NULL REFERENCES account.users(user_id) ON DELETE CASCADE,
        source text NOT NULL CHECK (source IN ('social','dating')),
        topic_id varchar(50) NOT NULL,
        state text NOT NULL CHECK (state IN ('normal','reduced','suppressed')),
        ignore_before timestamptz,
        updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        PRIMARY KEY (user_id,source,topic_id)
      );
      CREATE TABLE ai_data.matching_dating_interest_evidence (
        swipe_id varchar(50) PRIMARY KEY REFERENCES dating.swipe_interactions(swipe_id) ON DELETE CASCADE,
        actor_id varchar(50) NOT NULL REFERENCES account.users(user_id) ON DELETE CASCADE,
        subject_id varchar(50) NOT NULL REFERENCES account.users(user_id) ON DELETE CASCADE,
        topic_ids text[] NOT NULL CHECK (cardinality(topic_ids) BETWEEN 1 AND 5 AND array_position(topic_ids,NULL) IS NULL),
        taxonomy_version integer NOT NULL CHECK (taxonomy_version = 1),
        consent_epoch integer NOT NULL CHECK (consent_epoch > 0),
        subject_consent_epoch integer NOT NULL CHECK (subject_consent_epoch > 0),
        occurred_at timestamptz NOT NULL,
        available_at timestamptz NOT NULL,
        expires_at timestamptz NOT NULL,
        CHECK (actor_id <> subject_id AND occurred_at <= available_at AND occurred_at < expires_at)
      );
      CREATE INDEX matching_dating_evidence_actor_time
        ON ai_data.matching_dating_interest_evidence(actor_id,occurred_at DESC,swipe_id);
      CREATE INDEX matching_dating_evidence_subject
        ON ai_data.matching_dating_interest_evidence(subject_id);
      CREATE INDEX matching_dating_evidence_expiry
        ON ai_data.matching_dating_interest_evidence(expires_at);
      ALTER TABLE ai_data.matching_conversation_attributions
        DROP CONSTRAINT matching_conversation_attributions_policy_version_check,
        ADD CONSTRAINT matching_conversation_attributions_policy_version_check
          CHECK (policy_version IN ('matching-v1','matching-v2','matching-v3','incoming-v1'));
    `, { transaction }));
  },
  async down(queryInterface) {
    const db = queryInterface.sequelize;
    await db.transaction(transaction => db.query(`
      DROP TABLE ai_data.matching_dating_interest_evidence, ai_data.matching_interest_controls;
      UPDATE ai_data.matching_conversation_attributions
        SET presentation_id=NULL,introduction_at=NULL,matching_source=NULL,policy_version=NULL
        WHERE policy_version='matching-v3';
      ALTER TABLE ai_data.matching_conversation_attributions
        DROP CONSTRAINT matching_conversation_attributions_policy_version_check,
        ADD CONSTRAINT matching_conversation_attributions_policy_version_check
          CHECK (policy_version IN ('matching-v1','matching-v2','incoming-v1'));
    `, { transaction }));
  },
};
