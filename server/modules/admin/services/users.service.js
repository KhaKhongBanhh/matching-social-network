const { QueryTypes } = require('sequelize');
const { sequelize } = require('../../../utils/modelRegistry');
const { pageSQL, pageData } = require('../helpers/reviewPage');
const ApiError = require('../../../utils/ApiError');

const select = (sql, bind) => sequelize.query(sql, { bind, type: QueryTypes.SELECT });
const notFound = () => ApiError.notFound('Không tìm thấy tài khoản người dùng.');

// The partial unique index moderation_open allows at most one open lock per account.
const columns = `a.account_id, a.username, a.is_email_verified, a.is_active, a.created_at,
  u.user_id, u.full_name, u.avatar_url, l.action_id AS lock_action_id, l.expires_at AS locked_until,
  CASE WHEN a.is_active IS NOT TRUE THEN 'DISABLED'
       WHEN l.action_id IS NOT NULL THEN 'LOCKED'
       WHEN a.is_email_verified IS NOT TRUE THEN 'UNVERIFIED'
       ELSE 'ACTIVE' END AS status`;
const joins = `FROM account.accounts a
  LEFT JOIN account.users u ON u.account_id = a.account_id
  LEFT JOIN account.moderation_actions l ON l.target_type = 'USER' AND l.target_id = a.account_id
    AND l.action = 'LOCK' AND l.reversed_at IS NULL
    AND (l.expires_at IS NULL OR l.expires_at > CURRENT_TIMESTAMP)`;

async function listUsers(input) {
  const { q, status, verified, offset, limit } = input;
  // strpos treats % and _ as literal characters. Account and user IDs match exactly.
  const [row] = await select(`WITH candidates AS (
    SELECT ${columns} ${joins}
    WHERE a.role = 'USER'
      AND (CAST($verified AS boolean) IS NULL OR a.is_email_verified = $verified)
      AND ($q = '' OR a.account_id = $q OR u.user_id = $q
        OR strpos(lower(a.username), lower($q)) > 0
        OR strpos(lower(a.email), lower($q)) > 0
        OR strpos(lower(u.full_name), lower($q)) > 0)
    ), results AS (SELECT * FROM candidates WHERE $status = 'ALL' OR status = $status)
    ${pageSQL('created_at DESC NULLS LAST, account_id ASC')}`,
  { q, status, verified, limit, offset });
  return pageData(row, input);
}

async function userDetail(id) {
  const [user] = await select(`SELECT ${columns}, a.email, l.reason AS lock_reason,
    CASE WHEN u.user_id IS NOT NULL THEN json_build_object(
      'bio', u.bio, 'cover_url', u.cover_url, 'website', u.website,
      'privacy_level', p.privacy_level, 'interests', p.interests) END AS profile
    ${joins}
    LEFT JOIN account.user_profiles p ON p.user_id = u.user_id
    WHERE a.role = 'USER' AND a.account_id = $id`, { id });
  if (!user) throw notFound();
  return user;
}

async function history(id, input) {
  const [row] = await select(`WITH subject AS (
      SELECT account_id FROM account.accounts WHERE role = 'USER' AND account_id = $id
    ), results AS (
      SELECT action_id, action, target_type, target_id, actor_account_id, reason, report_id,
        created_at, expires_at,
        -- A later lock can close an expired row at its original expiry. This is
        -- not a manual reversal and must not appear as one in the history.
        CASE WHEN reversed_at IS DISTINCT FROM expires_at THEN reversed_at END AS reversed_at,
        CASE WHEN reversed_at IS DISTINCT FROM expires_at THEN reversed_by END AS reversed_by,
        CASE WHEN reversed_at IS DISTINCT FROM expires_at THEN reversal_reason END AS reversal_reason,
        CASE WHEN reversed_at IS NOT NULL AND reversed_at IS DISTINCT FROM expires_at THEN 'REVERSED'
             WHEN expires_at <= CURRENT_TIMESTAMP THEN 'EXPIRED'
             WHEN action = 'WARN' THEN 'ISSUED' ELSE 'ACTIVE' END AS status
      FROM account.moderation_actions WHERE subject_account_id = $id
    )
    ${pageSQL('created_at DESC, action_id ASC')} FROM subject`,
  { id, limit: input.limit, offset: input.offset });
  if (!row) throw notFound();
  return pageData(row, input);
}

module.exports = { listUsers, userDetail, history };
