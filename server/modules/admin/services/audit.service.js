const { QueryTypes } = require('sequelize');
const { sequelize } = require('../../../utils/modelRegistry');
const { pageSQL, pageData, createdDuring } = require('../helpers/reviewPage');

function safeState(state) {
  if (!state) return null;
  const allowed = ['locked', 'issued', 'removed', 'suspended'];
  const clean = Object.fromEntries(allowed.filter(key => typeof state[key] === 'boolean').map(key => [key, state[key]]));
  if (['PENDING', 'REVIEWED', 'RESOLVED', 'DISMISSED', 'APPROVED', 'REJECTED'].includes(state.status)) {
    clean.status = state.status;
  }
  return clean;
}

async function listAudit(input) {
  const [row] = await sequelize.query(`WITH results AS (
    SELECT l.log_id, l.actor_account_id, l.action, l.target_type, l.target_id, l.action_id,
      l.request_id, l.created_at, l.before_state, l.after_state
    FROM account.admin_audit_logs l
    WHERE ${createdDuring('l')}
      AND (CAST($actorAccountId AS text) IS NULL OR l.actor_account_id = $actorAccountId)
      AND (CAST($targetType AS text) IS NULL OR l.target_type = $targetType)
      AND (CAST($targetId AS text) IS NULL OR l.target_id = $targetId)
      AND (CAST($action AS text) IS NULL OR l.action = $action)
      AND (CAST($actionId AS text) IS NULL OR l.action_id = $actionId)
      AND (CAST($requestId AS text) IS NULL OR l.request_id = $requestId)
    ) ${pageSQL('created_at DESC, log_id ASC')}`, { bind: input, type: QueryTypes.SELECT });
  for (const item of row.items) {
    item.before_state = safeState(item.before_state);
    item.after_state = safeState(item.after_state);
  }
  return pageData(row, input);
}

module.exports = { listAudit };
