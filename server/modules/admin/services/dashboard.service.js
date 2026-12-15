const { QueryTypes } = require('sequelize');
const { sequelize, models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { dates, compare } = require('../helpers/dashboardPeriod');
const { removedIds } = require('../../content/helpers/removalScope');
const { suspendedProfileIds } = require('../../dating/helpers/suspension');
const visiblePost = alias => `NOT ${alias}.is_deleted AND ${alias}.post_id NOT IN ${removedIds('POST')}`;
const visibleComment = alias => `NOT ${alias}.is_deleted AND ${alias}.comment_id NOT IN ${removedIds('COMMENT')}
  AND (${alias}.parent_comment_id IS NULL OR ${alias}.parent_comment_id NOT IN ${removedIds('COMMENT')})`;

async function getProfile(accountId) {
  const account = await models.Account.findOne({
    where: { account_id: accountId, role: 'ADMIN', is_active: true, is_email_verified: true },
    attributes: ['account_id', 'username', 'role'],
    include: [{ model: models.AdminProfile, as: 'adminProfile', required: true,
      attributes: ['admin_id', 'department', 'permissions'] }],
  });
  if (!account) throw ApiError.forbidden('Thiếu hồ sơ quản trị viên.');
  const { admin_id, department, permissions } = account.adminProfile;
  return { account_id: account.account_id, username: account.username, role: account.role,
    admin_id, department, permissions: permissions ?? [] };
}

// Identifiers and predicates are fixed here. Clients can only select a registered
// route and supply bound calendar dates. Only counts leave PostgreSQL.
const sections = ['users', 'content', 'dating', 'messages', 'reports', 'ai'];
const sources = [
  {
    from: 'account.accounts a', where: "a.role = 'USER'",
    metrics: { users: { accounts: '*', locked_accounts: `NOT a.is_active OR EXISTS (
      SELECT 1 FROM account.moderation_actions ma
      WHERE ma.target_type = 'USER' AND ma.target_id = a.account_id AND ma.action = 'LOCK'
        AND ma.reversed_at IS NULL AND (ma.expires_at IS NULL OR ma.expires_at > CURRENT_TIMESTAMP)
    )` } },
  },
  { from: 'content.posts a', where: visiblePost('a'), metrics: { content: { posts: '*' } } },
  {
    from: 'content.comments a JOIN content.posts p ON p.post_id = a.post_id',
    where: visibleComment('a') + ' AND ' + visiblePost('p'), metrics: { content: { comments: '*' } },
  },
  {
    from: 'content.post_reactions a JOIN content.posts p ON p.post_id = a.post_id',
    where: visiblePost('p'), metrics: { content: { post_likes: "a.type = 'LIKE'", post_reactions: '*' } },
  },
  {
    from: `content.comment_likes a JOIN content.comments c ON c.comment_id = a.comment_id
      JOIN content.posts p ON p.post_id = c.post_id`,
    where: visibleComment('c') + ' AND ' + visiblePost('p'), metrics: { content: { comment_likes: '*' } },
  },
  { from: 'dating.dating_profiles a', metrics: { dating: { profiles: '*',
    active_profiles: `a.is_active AND a.dating_profile_id NOT IN ${suspendedProfileIds}` } } },
  {
    from: 'dating.swipe_interactions a', where: "a.direction IN ('RIGHT','SUPER')",
    metrics: { dating: { likes: '*' } },
  },
  {
    from: 'dating.dating_matches a', timestamp: 'COALESCE(a.matched_at, a.created_at)',
    metrics: { dating: { matches: '*', active_matches: 'a.is_active' } },
  },
  { from: 'conversation.conversations a', metrics: { messages: { conversations: '*' } } },
  {
    from: 'conversation.messages a', where: "NOT a.is_deleted AND a.type <> 'SYSTEM'",
    metrics: {
      messages: { messages: '*' },
      ai: { flagged_messages: "a.moderation_status = 'FLAGGED'", blocked_messages: "a.moderation_status = 'BLOCKED'" },
    },
  },
  {
    from: 'ai_data.user_reports a',
    metrics: { reports: {
      reports: '*', pending_reports: "a.status = 'PENDING'", resolved_reports: "a.status = 'RESOLVED'",
      // Multiple decisions for the same report must not inflate this count.
      confirmed_violations: `a.status = 'RESOLVED' AND EXISTS (
        SELECT 1 FROM account.moderation_actions ma
        WHERE ma.report_id = a.report_id AND ma.reversed_at IS NULL
      )`,
    } },
  },
  {
    from: 'ai_data.appeal_requests a',
    metrics: { reports: { appeals: '*', pending_appeals: "a.status = 'PENDING'" } },
  },
  { from: 'account.moderation_actions a', metrics: { reports: { moderation_actions: '*' } } },
];

// Snapshot counters describe current state, never historical activity.
const snapshot = new Set(['locked_accounts', 'active_profiles', 'active_matches',
  'pending_reports', 'resolved_reports', 'confirmed_violations', 'pending_appeals']);

function buildQuery(selected) {
  const keys = {};
  const statements = [];
  for (const { from, timestamp = 'a.created_at', where = 'TRUE', metrics } of sources) {
    const counts = [];
    for (const section of selected) {
      for (const [key, predicate] of Object.entries(metrics[section] || {})) {
        (keys[section] ??= []).push(key);
        const filter = predicate === '*' ? '' : ' FILTER (WHERE ' + predicate + ')';
        counts.push(`'${key}', count(*)${filter}`);
      }
    }
    if (!counts.length) continue;
    // Collapse dates outside the two windows into one bucket so all-time
    // counts and both periods share one scan of each source and one snapshot.
    statements.push(`SELECT CASE
      WHEN ${timestamp} >= bounds.start_at AND ${timestamp} < bounds.end_at
        THEN to_char(${timestamp} AT TIME ZONE $zone, 'YYYY-MM-DD')
      WHEN ${timestamp} >= bounds.prev_at AND ${timestamp} < bounds.start_at THEN 'previous'
      ELSE 'other' END AS bucket,
      json_build_object(${counts.join(', ')}) AS counts
      FROM ${from} CROSS JOIN bounds
      WHERE ${where}
      GROUP BY 1`);
  }
  const sql = `WITH bounds AS (SELECT
    CAST($previous AS date)::timestamp AT TIME ZONE $zone AS prev_at,
    CAST($start AS date)::timestamp AT TIME ZONE $zone AS start_at,
    (CAST($end AS date) + 1)::timestamp AT TIME ZONE $zone AS end_at)
    ${statements.join('\nUNION ALL\n')}`;
  return { sql, keys };
}

async function getDashboard(period, section) {
  const selected = section ? [section] : sections;
  const { sql, keys } = buildQuery(selected);
  const rows = await sequelize.query(sql, {
    type: QueryTypes.SELECT,
    bind: { previous: period.previous_from, start: period.from, end: period.to, zone: period.timezone },
  });
  const calendar = dates(period);
  const groups = {};
  const buckets = new Map();
  for (const { bucket, counts } of rows) {
    if (!buckets.has(bucket)) buckets.set(bucket, {});
    Object.assign(buckets.get(bucket), counts);
  }
  const count = (date, key) => buckets.get(date)?.[key] ?? 0;
  for (const name of selected) {
    const totals = {}, metrics = {};
    const activity = keys[name].filter(key => !snapshot.has(key));
    const daily = calendar.map(date => {
      const point = { date };
      for (const key of activity) point[key] = count(date, key);
      return point;
    });
    for (const key of keys[name]) {
      totals[key] = 0;
      for (const values of buckets.values()) totals[key] += values[key] ?? 0;
    }
    for (const key of activity) {
      metrics[key] = compare(totals[key] - count('previous', key) - count('other', key), count('previous', key));
    }
    groups[name] = { totals, metrics, daily };
  }
  return { period, groups };
}

module.exports = { getProfile, getDashboard, sections };
