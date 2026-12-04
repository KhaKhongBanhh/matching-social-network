'use strict';

module.exports = {
  async up(queryInterface) {
    const sequelize = queryInterface.sequelize;
    await sequelize.transaction(transaction => sequelize.query(`
      CREATE TABLE ai_data.matching_social_sources (
        source_revision bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        user_id varchar(50) NOT NULL REFERENCES account.users(user_id) ON DELETE CASCADE,
        source_type text NOT NULL CHECK (source_type IN ('public_hashtag','saved_public_post')),
        source_key varchar(50) NOT NULL REFERENCES content.posts(post_id) ON DELETE CASCADE,
        topic_id text NOT NULL,
        taxonomy_version integer NOT NULL CHECK (taxonomy_version = 1),
        occurred_at timestamptz NOT NULL,
        expires_at timestamptz NOT NULL,
        consent_epoch integer NOT NULL CHECK (consent_epoch > 0),
        available_at timestamptz,
        next_attempt_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        lease_token uuid,
        lease_until timestamptz,
        attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
        last_error text CHECK (last_error = 'processing_error'),
        UNIQUE (user_id, source_type, source_key),
        CHECK (expires_at > occurred_at),
        CHECK (available_at IS NULL OR available_at >= occurred_at),
        CHECK ((lease_token IS NULL) = (lease_until IS NULL))
      );
      CREATE INDEX matching_social_source_post ON ai_data.matching_social_sources(source_key);
      CREATE INDEX matching_social_source_expiry ON ai_data.matching_social_sources(expires_at);
      CREATE INDEX matching_social_source_due ON ai_data.matching_social_sources(next_attempt_at,source_revision)
        WHERE available_at IS NULL;

      CREATE TABLE ai_data.matching_social_evidence (
        evidence_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        source_revision bigint NOT NULL UNIQUE REFERENCES ai_data.matching_social_sources(source_revision) ON DELETE CASCADE,
        evidence_status text NOT NULL DEFAULT 'active' CHECK (evidence_status = 'active')
      );
      CREATE VIEW ai_data.matching_social_evidence_records AS
        SELECT e.evidence_id,s.user_id,s.source_type,s.source_key,s.topic_id,s.taxonomy_version,s.source_revision,
          s.occurred_at,s.available_at,s.expires_at,s.consent_epoch,e.evidence_status
        FROM ai_data.matching_social_evidence e JOIN ai_data.matching_social_sources s USING (source_revision);
      CREATE TABLE ai_data.matching_social_metrics (
        singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
        withdrawn_revisions bigint NOT NULL DEFAULT 0,
        expired_revisions bigint NOT NULL DEFAULT 0,
        consent_rejections bigint NOT NULL DEFAULT 0,
        worker_errors bigint NOT NULL DEFAULT 0
      );
      INSERT INTO ai_data.matching_social_metrics DEFAULT VALUES;
    `, { transaction }));
  },
  async down(queryInterface) {
    const sequelize = queryInterface.sequelize;
    await sequelize.transaction(transaction => sequelize.query(`
      DROP VIEW ai_data.matching_social_evidence_records;
      DROP TABLE ai_data.matching_social_evidence, ai_data.matching_social_sources, ai_data.matching_social_metrics;
    `, { transaction }));
  },
};
