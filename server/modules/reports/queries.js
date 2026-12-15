const { QueryTypes } = require('sequelize');
const { sequelize } = require('../../utils/modelRegistry');
const ApiError = require('../../utils/ApiError');
const { createdDuring, pageSQL, pageData } = require('../admin/helpers/reviewPage');

async function listCases(appeals, input, userId = null, id = null) {
  const mine = userId !== null;
  const key = appeals ? 'appeal_id' : 'report_id';
  const owner = appeals ? 'user_id' : 'reporter_id';
  const target = appeals ? 'd.target_type' : 'a.content_type';
  const text = appeals ? 'a.reason' : 'a.description';
  const source = appeals ? `ai_data.appeal_requests a
      LEFT JOIN account.moderation_actions d ON d.action_id = a.action_id` :
    `ai_data.user_reports a LEFT JOIN ai_data.report_categories c ON c.category_id = a.category_id`;
  // Deliberately exclude reviewer IDs, internal resolution notes and report links from personal history.
  const fields = appeals ?
    `a.action_id, a.reason, a.decision_reason, d.action, d.target_id, d.target_type
      ${mine ? '' : ', a.user_id, a.report_id, d.expires_at, d.reversed_at, d.reason AS action_reason'}` :
    `a.content_type, a.content_id, a.category_id, c.name AS category_name, a.description
      ${mine ? '' : ', a.reporter_id, a.reported_id, a.resolution_reason'}`;
  const actions = id && !appeals ? `, COALESCE((SELECT json_agg(json_build_object('action_id', m.action_id,
    'action', m.action, 'target_type', m.target_type, 'target_id', m.target_id,
    'expires_at', m.expires_at, 'reversed_at', m.reversed_at) ORDER BY m.created_at)
    FROM account.moderation_actions m WHERE m.report_id = a.report_id), '[]'::json) AS actions` : '';
  const [row] = await sequelize.query(`WITH results AS (
    SELECT a.${key}, a.status, a.created_at, a.updated_at, a.reviewed_at,
      ${mine ? '' : 'a.reviewed_by,'} ${fields} ${actions}
    FROM ${source}
    WHERE ${createdDuring('a')}
      ${mine ? 'AND a.' + owner + ' = $userId' : ''}
      AND (CAST($id AS text) IS NULL OR a.${key} = $id)
      AND ($status = 'ALL' OR a.status::text = $status)
      AND (CAST($targetType AS text) IS NULL OR ${target} = $targetType)
      ${appeals ? '' : 'AND (CAST($categoryId AS text) IS NULL OR a.category_id = $categoryId)'}
      AND ($q = '' OR a.${key} = $q OR a.${owner} = $q OR strpos(lower(${text}), lower($q)) > 0
        OR ${appeals ? 'a.action_id = $q OR d.target_id = $q' : 'a.content_id = $q OR a.reported_id = $q'})
    ) ${pageSQL('created_at DESC NULLS LAST, ' + key + ' ASC')}`,
  { bind: { ...input, id, userId }, type: QueryTypes.SELECT });
  if (id && !row.items.length) throw ApiError.notFound('Không tìm thấy yêu cầu.');
  return id ? row.items[0] : pageData(row, input);
}

async function appealable(identity, input) {
  const [row] = await sequelize.query(`WITH results AS (
    SELECT d.action_id, d.action, d.target_type, d.target_id, d.reason, d.created_at, d.expires_at
    FROM account.moderation_actions d WHERE d.subject_account_id = $account
      AND d.reversed_at IS NULL AND (d.expires_at IS NULL OR d.expires_at > statement_timestamp())
      AND NOT EXISTS (SELECT 1 FROM ai_data.appeal_requests a WHERE a.action_id = d.action_id)
    ) ${pageSQL('created_at DESC, action_id ASC')}`,
  { bind: { ...input, account: identity.accountId }, type: QueryTypes.SELECT });
  return pageData(row, input);
}

module.exports = { listCases, appealable };
