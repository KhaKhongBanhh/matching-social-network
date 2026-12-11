'use strict';

module.exports = {
  async up(queryInterface) {
    const db = queryInterface.sequelize;
    const common = `
      event_id uuid NOT NULL, occurrence_id uuid NOT NULL,
      consent_scope text NOT NULL CHECK (consent_scope IN ('dating_personalization','evaluation_training')),
      schema_version smallint NOT NULL CHECK (schema_version = 2),
      event_type text NOT NULL CHECK (event_type IN ('slate_served','card_impression','detail_open','swipe_committed')),
      actor_id varchar(50) NOT NULL REFERENCES account.users(user_id) ON DELETE CASCADE,
      subject_id varchar(50) NOT NULL REFERENCES account.users(user_id) ON DELETE CASCADE,
      pair_id char(64) NOT NULL,
      consent_epoch integer NOT NULL CHECK (consent_epoch > 0),
      subject_consent_epoch integer NOT NULL CHECK (subject_consent_epoch > 0),
      occurred_at timestamptz NOT NULL,
      received_at timestamptz NOT NULL,
      expires_at timestamptz NOT NULL,
      PRIMARY KEY (event_id, consent_scope),
      CHECK (actor_id <> subject_id AND occurred_at <= received_at AND occurred_at < expires_at)`;
    await db.transaction(async transaction => {
      await db.query(`
        CREATE TABLE ai_data.matching_event_outbox (
          ${common}, event_data jsonb, snapshot jsonb,
          next_attempt_at timestamptz NOT NULL DEFAULT now(), attempts integer NOT NULL DEFAULT 0,
          lease_token uuid, lease_until timestamptz, processed_at timestamptz,
          last_error text CHECK (last_error IN ('processing_error')),
          CHECK ((lease_token IS NULL) = (lease_until IS NULL)),
          CHECK ((event_data IS NULL) = (processed_at IS NOT NULL))
        );
        CREATE INDEX matching_outbox_due ON ai_data.matching_event_outbox(next_attempt_at, received_at) WHERE processed_at IS NULL;
        CREATE INDEX matching_outbox_done ON ai_data.matching_event_outbox(processed_at) WHERE processed_at IS NOT NULL;
        CREATE TABLE ai_data.matching_event_ledger (
          ${common}, event_data jsonb NOT NULL, available_at timestamptz NOT NULL,
          CHECK (received_at <= available_at)
        );
        CREATE TABLE ai_data.matching_feature_snapshots (
          event_id uuid NOT NULL, consent_scope text NOT NULL, features jsonb NOT NULL,
          expires_at timestamptz NOT NULL, PRIMARY KEY (event_id, consent_scope),
          FOREIGN KEY (event_id, consent_scope) REFERENCES ai_data.matching_event_ledger ON DELETE CASCADE
        );
        CREATE INDEX matching_snapshot_expiry ON ai_data.matching_feature_snapshots(expires_at);
        CREATE TABLE ai_data.matching_event_metrics (
          singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton), duplicate_count bigint NOT NULL DEFAULT 0,
          consent_rejections bigint NOT NULL DEFAULT 0, worker_errors bigint NOT NULL DEFAULT 0,
          expired_outbox bigint NOT NULL DEFAULT 0, expired_ledger bigint NOT NULL DEFAULT 0,
          expired_snapshots bigint NOT NULL DEFAULT 0, last_heartbeat timestamptz, last_cleanup timestamptz
        );
        INSERT INTO ai_data.matching_event_metrics(singleton) VALUES (true);
      `, { transaction });
      for (const table of ['matching_event_outbox', 'matching_event_ledger']) {
        for (const field of ['actor_id', 'subject_id', 'expires_at']) {
          await db.query(`CREATE INDEX ON ai_data.${table}(${field})`, { transaction });
        }
      }
    });
  },
  async down(queryInterface) {
    await queryInterface.sequelize.transaction(transaction => queryInterface.sequelize.query(`
      DROP TABLE ai_data.matching_feature_snapshots, ai_data.matching_event_ledger,
        ai_data.matching_event_outbox, ai_data.matching_event_metrics
    `, { transaction }));
  },
};
