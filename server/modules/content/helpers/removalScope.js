const { Op, literal } = require('sequelize');

// The moderation ledger is the single source of truth. Keep owner deletion
// independent. Sequelize qualifies these fields for "post" joins as well.
function removedIds(type) {
  return `(SELECT target_id FROM account.moderation_actions WHERE target_type = '${type}'
    AND action = 'REMOVE' AND reversed_at IS NULL)`;
}

function visibilityOptions(isComment = false) {
  const where = { is_deleted: false, post_id: { [Op.notIn]: literal(removedIds('POST')) } };
  if (isComment) {
    const visible = { [Op.notIn]: literal(removedIds('COMMENT')) };
    where.comment_id = visible;
    where[Op.or] = [{ parent_comment_id: null }, { parent_comment_id: visible }];
  }
  return { whereMergeStrategy: 'and', defaultScope: { where } };
}

module.exports = { removedIds, visibilityOptions };
