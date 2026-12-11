'use strict';

module.exports = {
  async up({ sequelize }) {
    await sequelize.transaction(transaction => sequelize.query(`
      CREATE TABLE ai_data.matching_dataset_enrollment (
        user_id varchar(50) PRIMARY KEY REFERENCES account.users(user_id) ON DELETE CASCADE,
        verified_at timestamptz NOT NULL DEFAULT clock_timestamp()
      );
      CREATE TABLE ai_data.matching_dataset_registry (
        dataset_id varchar(50) PRIMARY KEY REFERENCES ai_data.ai_datasets(dataset_id) ON DELETE CASCADE,
        source_kind text NOT NULL CHECK(source_kind = 'real'),
        manifest jsonb NOT NULL CHECK(manifest->>'source_kind' IS NOT NULL AND manifest->>'source_kind' = 'real'),
        document text,
        expires_at timestamptz,
        invalidated_at timestamptz,
        invalidation_reason text CHECK(invalidation_reason IN ('revoke','expiry','source_removed')),
        CHECK((document IS NULL) = (invalidated_at IS NOT NULL))
      );
      CREATE TABLE ai_data.matching_dataset_participants (
        dataset_id varchar(50) REFERENCES ai_data.matching_dataset_registry(dataset_id) ON DELETE CASCADE,
        user_id varchar(50) REFERENCES ai_data.matching_dataset_enrollment(user_id) ON DELETE CASCADE,
        consent_epoch integer NOT NULL CHECK(consent_epoch > 0),
        PRIMARY KEY(dataset_id,user_id)
      );
      CREATE INDEX matching_dataset_participant_user ON ai_data.matching_dataset_participants(user_id);
      CREATE INDEX matching_dataset_active_expiry ON ai_data.matching_dataset_registry(expires_at) WHERE invalidated_at IS NULL;
      CREATE FUNCTION ai_data.invalidate_matching_dataset_removed_source() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        WITH removed AS (
          UPDATE ai_data.matching_dataset_registry SET document=NULL,invalidated_at=clock_timestamp(),
            invalidation_reason='source_removed' WHERE invalidated_at IS NULL AND dataset_id IN (
              SELECT dataset_id FROM ai_data.matching_dataset_participants WHERE user_id=OLD.user_id
            ) RETURNING dataset_id
        ) DELETE FROM ai_data.matching_dataset_participants WHERE dataset_id IN (SELECT dataset_id FROM removed);
        RETURN OLD;
      END; $$;
      CREATE TRIGGER matching_dataset_enrollment_removal BEFORE DELETE ON ai_data.matching_dataset_enrollment
        FOR EACH ROW EXECUTE FUNCTION ai_data.invalidate_matching_dataset_removed_source();
    `, { transaction }));
  },
  async down({ sequelize }) {
    await sequelize.transaction(transaction => sequelize.query(`
      DROP TRIGGER matching_dataset_enrollment_removal ON ai_data.matching_dataset_enrollment;
      DROP FUNCTION ai_data.invalidate_matching_dataset_removed_source();
      DELETE FROM ai_data.ai_datasets WHERE dataset_id IN (SELECT dataset_id FROM ai_data.matching_dataset_registry);
      DROP TABLE ai_data.matching_dataset_participants,ai_data.matching_dataset_registry,ai_data.matching_dataset_enrollment;
    `, { transaction }));
  },
};
