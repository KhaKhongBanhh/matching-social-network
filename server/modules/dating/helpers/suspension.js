const { QueryTypes, Op, literal } = require('sequelize');
const ApiError = require('../../../utils/ApiError');

// Fixed SQL shared by discovery, matches, chat, review and dashboard.
// Use statement time even when the transaction has waited on a participant lock.
const activeSuspensions = `SELECT target_id, action_id, expires_at, created_at, reason, actor_account_id
  FROM account.moderation_actions
  WHERE target_type = 'DATING_PROFILE' AND action = 'SUSPEND' AND reversed_at IS NULL
    AND (expires_at IS NULL OR expires_at > statement_timestamp())`;
const suspendedProfileIds = `(SELECT target_id FROM (${activeSuspensions}) s)`;
const suspendedUserIds = `(SELECT user_id FROM dating.dating_profiles
  WHERE dating_profile_id IN ${suspendedProfileIds})`;
const availableMatch = {
  user_id_1: { [Op.notIn]: literal(suspendedUserIds) },
  user_id_2: { [Op.notIn]: literal(suspendedUserIds) },
};

async function suspensions(userIds, transaction) {
  if (!userIds.length) return [];
  const { sequelize } = require('../../../utils/modelRegistry');
  return sequelize.query(`SELECT p.user_id, s.expires_at FROM dating.dating_profiles p
    JOIN (${activeSuspensions}) s ON s.target_id = p.dating_profile_id
    WHERE p.user_id = ANY(CAST($ids AS text[]))`,
  { bind: { ids: userIds }, type: QueryTypes.SELECT, transaction });
}

async function checkDatingAccess(userId, transaction, peerId) {
  const rows = await suspensions(peerId ? [userId, peerId] : [userId], transaction);
  if (rows.some(row => row.user_id === userId)) throw ApiError.forbidden('Hồ sơ Hẹn hò đang bị đình chỉ.');
  if (rows.length) throw ApiError.notFound('Hồ sơ Hẹn hò không khả dụng.');
}

module.exports = { activeSuspensions, suspendedProfileIds, availableMatch, suspensions, checkDatingAccess };
