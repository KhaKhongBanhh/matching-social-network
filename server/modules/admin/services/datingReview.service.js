const { QueryTypes } = require('sequelize');
const { models, sequelize } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { requirePermission } = require('../../account/services/accessPolicy');
const { activeSuspensions } = require('../../dating/helpers/suspension');
const { pageSQL, pageData, createdDuring } = require('../helpers/reviewPage');
const { reasonText } = require('../helpers/userInput');
const { audit, notifyDecision, inTransaction } = require('./moderation.service');

const missing = () => ApiError.notFound('Không tìm thấy hồ sơ Hẹn hò.');
const columns = `p.dating_profile_id, p.user_id, a.account_id, a.username, u.full_name,
  p.is_active, p.created_at, p.updated_at, s.action_id AS suspension_action_id, s.expires_at AS suspended_until,
  CASE WHEN s.action_id IS NOT NULL THEN 'SUSPENDED'
       WHEN p.is_active IS TRUE THEN 'ACTIVE' ELSE 'HIDDEN' END AS status`;
const source = `FROM dating.dating_profiles p
  JOIN account.users u ON u.user_id = p.user_id
  JOIN account.accounts a ON a.account_id = u.account_id AND a.role = 'USER'
  LEFT JOIN (${activeSuspensions}) s ON s.target_id = p.dating_profile_id`;

async function listDating(input) {
  const [row] = await sequelize.query(`WITH candidates AS (
    SELECT ${columns}, left(p.bio, 240) AS preview ${source}
    WHERE ${createdDuring('p')}
      AND ($q = '' OR p.dating_profile_id = $q OR a.account_id = $q OR p.user_id = $q
        OR strpos(lower(a.username), lower($q)) > 0 OR strpos(lower(u.full_name), lower($q)) > 0
        OR strpos(lower(p.bio), lower($q)) > 0)
    ), results AS (SELECT * FROM candidates WHERE $status = 'ALL' OR status = $status)
    ${pageSQL('created_at DESC NULLS LAST, dating_profile_id ASC')}`, { bind: input, type: QueryTypes.SELECT });
  return pageData(row, input);
}

async function datingDetail(id) {
  const [row] = await sequelize.query(`SELECT ${columns}, p.bio, p.dating_goal, p.interest_tags,
    s.reason AS suspension_reason, s.created_at AS suspended_at, s.actor_account_id,
    COALESCE((SELECT json_agg(json_build_object('media_id', m.media_id, 'type', m.type, 'is_primary', m.is_primary)
      ORDER BY m.is_primary DESC, m.created_at, m.media_id)
      FROM dating.dating_media m WHERE m.dating_profile_id = p.dating_profile_id), '[]'::json) AS media
    ${source} WHERE p.dating_profile_id = $id`, { bind: { id }, type: QueryTypes.SELECT });
  if (!row) throw missing();
  return row;
}

async function datingMedia(id, mediaId) {
  const [row] = await sequelize.query(`SELECT m.url ${source}
    JOIN dating.dating_media m ON m.dating_profile_id = p.dating_profile_id
    WHERE p.dating_profile_id = $id AND m.media_id = $mediaId`,
  { bind: { id, mediaId }, type: QueryTypes.SELECT });
  const match = /^\/uploads\/dating\/([a-z\d_-]+\.(?:jpe?g|png|gif|webp|mp4|mpeg|mov))$/i.exec(row?.url ?? '');
  if (!match) throw ApiError.notFound('Không tìm thấy ảnh hoặc video.');
  return match[1];
}

async function changeSuspension(actor, id, input, reverseId = null, tx) {
  const reason = reasonText(input.reason);
  const expiresAt = input.expiresAt ?? null;
  return inTransaction(tx, async transaction => {
    await requirePermission(actor, 'DATING_MODERATE', transaction);
    const [owner] = await sequelize.query(`SELECT u.account_id, u.user_id FROM dating.dating_profiles p
      JOIN account.users u ON u.user_id = p.user_id WHERE p.dating_profile_id = $id`,
    { type: QueryTypes.SELECT, bind: { id }, transaction });
    if (!owner) throw missing();
    if (actor.accountId === owner.account_id) throw ApiError.forbidden();
    // Recheck ownership under the same User lock as swipe, chat and profile writes.
    const account = await models.Account.findOne({ where: { account_id: owner.account_id, role: 'USER' },
      attributes: ['account_id'], lock: transaction.LOCK.SHARE, transaction });
    if (!account) throw missing();
    const user = await models.User.findOne({ where: owner, attributes: ['user_id'],
      lock: transaction.LOCK.UPDATE, transaction });
    const profile = user && await models.DatingProfile.findOne({
      where: { dating_profile_id: id, user_id: owner.user_id }, attributes: ['dating_profile_id'],
      lock: transaction.LOCK.UPDATE, transaction });
    if (!profile) throw missing();

    const target = { target_type: 'DATING_PROFILE', target_id: id, action: 'SUSPEND' };
    const open = await models.ModerationAction.findOne({ where: { ...target, reversed_at: null },
      transaction, lock: transaction.LOCK.UPDATE });
    const now = new Date();
    const expired = open?.expires_at && open.expires_at <= now;
    if (expiresAt !== null && (reverseId || !(expiresAt > now))) throw ApiError.badRequest('Thời hạn không hợp lệ.');
    let decision;
    if (reverseId) {
      if (expired || open?.action_id !== reverseId || open.subject_account_id !== owner.account_id) {
        throw ApiError.conflict('Lệnh đình chỉ không còn hiệu lực.');
      }
      decision = await open.update({ reversed_at: now, reversed_by: actor.accountId, reversal_reason: reason }, { transaction });
    } else {
      if (open && !expired) throw ApiError.conflict('Hồ sơ đang bị đình chỉ.');
      if (expired) await open.update({ reversed_at: open.expires_at, reversed_by: actor.accountId,
        reversal_reason: 'Đã hết hạn' }, { transaction });
      decision = await models.ModerationAction.create({ ...target, actor_account_id: actor.accountId,
        subject_account_id: owner.account_id, reason, expires_at: expiresAt }, { transaction });
    }
    const action = reverseId ? 'LIFT_SUSPENSION' : 'SUSPEND';
    const title = reverseId ? 'Đã gỡ đình chỉ hồ sơ Hẹn hò' : 'Hồ sơ Hẹn hò đã bị đình chỉ';
    await notifyDecision(owner.user_id, title, reason, { action, action_id: decision.action_id,
      expires_at: expiresAt }, transaction);
    await audit(actor, action, target.target_type, id, transaction, decision);
    return decision;
  });
}

module.exports = { listDating, datingDetail, datingMedia, changeSuspension };
