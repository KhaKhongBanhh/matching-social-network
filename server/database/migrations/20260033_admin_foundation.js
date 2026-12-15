'use strict';

const run = (qi, sql) => qi.sequelize.transaction(transaction => qi.sequelize.query(sql, { transaction }));

module.exports = {
  up: qi => run(qi, `
    ALTER TABLE account.accounts ADD COLUMN auth_version integer NOT NULL DEFAULT 0 CHECK (auth_version >= 0);
    CREATE FUNCTION account.invalidate_identity() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        NEW.auth_version := OLD.auth_version + 1;
        UPDATE auth.refresh_tokens SET is_revoked=true, updated_at=now()
          WHERE account_id=OLD.account_id AND is_revoked IS NOT TRUE;
        RETURN NEW;
      END $$;
    CREATE TRIGGER invalidate_identity BEFORE UPDATE OF role,is_active,is_email_verified ON account.accounts
      FOR EACH ROW WHEN (OLD.role IS DISTINCT FROM NEW.role OR OLD.is_active IS DISTINCT FROM NEW.is_active
        OR (OLD.is_email_verified IS TRUE AND NEW.is_email_verified IS NOT TRUE))
      EXECUTE FUNCTION account.invalidate_identity();

    CREATE TABLE account.moderation_actions (
      action_id varchar(50) PRIMARY KEY DEFAULT gen_random_uuid()::text,
      actor_account_id varchar(50) NOT NULL REFERENCES account.accounts(account_id),
      subject_account_id varchar(50) NOT NULL REFERENCES account.accounts(account_id),
      target_type varchar(32) NOT NULL,
      target_id varchar(50) NOT NULL,
      action varchar(32) NOT NULL,
      reason text NOT NULL CHECK (length(trim(reason)) > 0),
      report_id varchar(50) REFERENCES ai_data.user_reports(report_id),
      created_at timestamptz NOT NULL DEFAULT now(),
      expires_at timestamptz,
      reversed_at timestamptz,
      reversed_by varchar(50) REFERENCES account.accounts(account_id),
      reversal_reason text,
      CHECK (actor_account_id <> subject_account_id),
      CHECK ((action IN ('LOCK','WARN') AND target_type='USER' AND target_id=subject_account_id)
          OR (action='REMOVE' AND target_type IN ('POST','COMMENT'))
          OR (action='SUSPEND' AND target_type='DATING_PROFILE')),
      CHECK (expires_at IS NULL OR (action IN ('LOCK','SUSPEND') AND expires_at > created_at)),
      CHECK (num_nonnulls(reversed_at, reversed_by, reversal_reason) IN (0,3))
    );
    CREATE UNIQUE INDEX moderation_open ON account.moderation_actions(target_type,target_id,action)
      WHERE reversed_at IS NULL AND action <> 'WARN';
    CREATE INDEX moderation_history ON account.moderation_actions(subject_account_id,created_at DESC);

    CREATE TABLE account.admin_audit_logs (
      log_id varchar(50) PRIMARY KEY DEFAULT gen_random_uuid()::text,
      actor_account_id varchar(50) NOT NULL REFERENCES account.accounts(account_id),
      action varchar(50) NOT NULL,
      target_type varchar(32) NOT NULL,
      target_id varchar(50) NOT NULL,
      action_id varchar(50) REFERENCES account.moderation_actions(action_id),
      request_id varchar(50) NOT NULL,
      before_state jsonb, after_state jsonb,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX audit_actor ON account.admin_audit_logs(actor_account_id,created_at DESC);
    CREATE INDEX audit_target ON account.admin_audit_logs(target_type,target_id,created_at DESC);
    CREATE FUNCTION account.reject_audit_change() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'Admin audit records are append-only'; END $$;
    CREATE TRIGGER audit_immutable BEFORE UPDATE OR DELETE OR TRUNCATE ON account.admin_audit_logs
      FOR EACH STATEMENT EXECUTE FUNCTION account.reject_audit_change();

    ALTER TABLE ai_data.user_reports
      ADD COLUMN reviewed_by varchar(50) REFERENCES account.accounts(account_id),
      ADD COLUMN reviewed_at timestamptz, ADD COLUMN resolution_reason text;
    ALTER TABLE ai_data.appeal_requests
      ADD COLUMN action_id varchar(50) REFERENCES account.moderation_actions(action_id),
      ADD COLUMN reviewed_at timestamptz, ADD COLUMN decision_reason text,
      ADD CONSTRAINT appeal_reviewer_fk FOREIGN KEY (reviewed_by) REFERENCES account.accounts(account_id) NOT VALID;
    CREATE INDEX reports_queue ON ai_data.user_reports(status,created_at);
    CREATE INDEX appeals_queue ON ai_data.appeal_requests(status,created_at);
  `),
  down: qi => run(qi, `
    LOCK TABLE account.accounts, account.moderation_actions, account.admin_audit_logs,
      ai_data.user_reports, ai_data.appeal_requests IN ACCESS EXCLUSIVE MODE;
    DO $$ BEGIN
      IF EXISTS (SELECT FROM account.accounts WHERE auth_version <> 0)
        OR EXISTS (SELECT FROM account.moderation_actions) OR EXISTS (SELECT FROM account.admin_audit_logs)
        OR EXISTS (SELECT FROM ai_data.user_reports WHERE num_nonnulls(reviewed_by,reviewed_at,resolution_reason)>0)
        OR EXISTS (SELECT FROM ai_data.appeal_requests WHERE num_nonnulls(action_id,reviewed_at,decision_reason)>0)
      THEN RAISE EXCEPTION 'Admin state exists, refusing destructive rollback'; END IF;
    END $$;
    DROP INDEX ai_data.reports_queue, ai_data.appeals_queue;
    ALTER TABLE ai_data.appeal_requests DROP CONSTRAINT appeal_reviewer_fk,
      DROP COLUMN action_id, DROP COLUMN reviewed_at, DROP COLUMN decision_reason;
    ALTER TABLE ai_data.user_reports DROP COLUMN reviewed_by, DROP COLUMN reviewed_at, DROP COLUMN resolution_reason;
    DROP TABLE account.admin_audit_logs;
    DROP FUNCTION account.reject_audit_change();
    DROP TABLE account.moderation_actions;
    DROP TRIGGER invalidate_identity ON account.accounts;
    DROP FUNCTION account.invalidate_identity();
    ALTER TABLE account.accounts DROP COLUMN auth_version;
  `),
};
