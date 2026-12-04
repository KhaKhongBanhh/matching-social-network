'use strict';

module.exports = {
  async up({ sequelize }) {
    await sequelize.transaction(transaction => sequelize.query(`
      CREATE FUNCTION ai_data.deprecate_matching_models() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        UPDATE ai_data.ai_model_versions AS model SET status='DEPRECATED',updated_at=clock_timestamp()
        WHERE EXISTS(SELECT 1 FROM ai_data.ai_training_runs AS run
          WHERE run.dataset_id=NEW.dataset_id AND run.model_version_id=model.model_version_id)
        AND model.status IS DISTINCT FROM 'DEPRECATED';
        RETURN NULL;
      END; $$;
      CREATE TRIGGER matching_model_dataset_invalidation
        AFTER UPDATE OF invalidated_at ON ai_data.matching_dataset_registry
        FOR EACH ROW WHEN (OLD.invalidated_at IS NULL AND NEW.invalidated_at IS NOT NULL)
        EXECUTE FUNCTION ai_data.deprecate_matching_models();
    `, { transaction }));
  },
  async down({ sequelize }) {
    await sequelize.transaction(transaction => sequelize.query(`
      DROP TRIGGER matching_model_dataset_invalidation ON ai_data.matching_dataset_registry;
      DROP FUNCTION ai_data.deprecate_matching_models();
    `, { transaction }));
  },
};
