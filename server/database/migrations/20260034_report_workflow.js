'use strict';

const run = (qi, sql) => qi.sequelize.transaction(transaction => qi.sequelize.query(sql, { transaction }));

module.exports = {
  up: qi => run(qi, `
    CREATE TABLE ai_data.lock_appeal_codes (
      account_id varchar(50) PRIMARY KEY REFERENCES account.accounts(account_id) ON DELETE CASCADE,
      action_id varchar(50) NOT NULL REFERENCES account.moderation_actions(action_id),
      digest bytea, attempts integer NOT NULL DEFAULT 0,
      issued_at timestamptz NOT NULL, window_start timestamptz NOT NULL, issued_count integer NOT NULL
    );
    CREATE INDEX reports_by_reporter ON ai_data.user_reports(reporter_id, created_at DESC);
    CREATE INDEX appeals_by_owner ON ai_data.appeal_requests(user_id, created_at DESC);
    CREATE INDEX appeals_by_decision ON ai_data.appeal_requests(action_id) WHERE action_id IS NOT NULL;
    CREATE INDEX moderation_by_report ON account.moderation_actions(report_id) WHERE report_id IS NOT NULL;

    -- Keep existing catalogs intact. A fresh installation must also be able to file reports.
    INSERT INTO ai_data.report_categories(name, created_at, updated_at)
      SELECT name, now(), now() FROM (VALUES ('Quấy rối'), ('Giả mạo'), ('Lừa đảo'),
        ('Spam hoặc quảng cáo'), ('Nội dung không phù hợp'), ('Bạo lực hoặc thù ghét'), ('Khác')) AS defaults(name)
      WHERE NOT EXISTS (SELECT 1 FROM ai_data.report_categories)
      ON CONFLICT DO NOTHING;
  `),
  // Categories can already be referenced by reports. Retain them and all case history.
  down: qi => run(qi, `
    DROP INDEX account.moderation_by_report;
    DROP INDEX ai_data.appeals_by_decision, ai_data.appeals_by_owner, ai_data.reports_by_reporter;
    DROP TABLE ai_data.lock_appeal_codes;
  `),
};
