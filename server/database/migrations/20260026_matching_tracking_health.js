'use strict';

module.exports = {
  async up({ sequelize }) {
    await sequelize.transaction(transaction => sequelize.query(`
      CREATE TABLE ai_data.matching_tracking_health (
        sample_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        sampled_at timestamptz NOT NULL DEFAULT clock_timestamp(),
        kind text NOT NULL CHECK(kind IN ('worker_sample','pause','resume')),
        worker_healthy boolean,
        backlog integer CHECK(backlog >= 0),
        failed_cycles integer CHECK(failed_cycles >= 0),
        CHECK((kind='worker_sample') = (worker_healthy IS NOT NULL AND backlog IS NOT NULL AND failed_cycles IS NOT NULL))
      );
      CREATE INDEX matching_tracking_health_time ON ai_data.matching_tracking_health(sampled_at);
    `, { transaction }));
  },
  async down({ sequelize }) {
    await sequelize.query('DROP TABLE ai_data.matching_tracking_health');
  },
};
