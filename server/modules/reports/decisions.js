const { sequelize, models: m } = require('../../utils/modelRegistry');
const ApiError = require('../../utils/ApiError');
const { requirePermission } = require('../account/services/accessPolicy');
const { audit, notifyDecision, issueWarning, changeLock } = require('../admin/services/moderation.service');
const { moderate } = require('../admin/services/contentReview.service');
const { changeSuspension } = require('../admin/services/datingReview.service');
const { targetOwner, effective } = require('./submissions');

const conflict = () => ApiError.conflict('Yêu cầu đã thay đổi. Vui lòng tải lại.');
const notFound = () => ApiError.notFound('Không tìm thấy yêu cầu.');
const incompatible = () => ApiError.badRequest('Biện pháp không phù hợp với đối tượng báo cáo.');
const actionPermission = { WARN: 'USER_WARN', LOCK: 'USER_MANAGE', REMOVE: 'CONTENT_MODERATE', SUSPEND: 'DATING_MODERATE' };

async function sanction(actor, report, input, transaction) {
  const { content_type: type, content_id: id } = report;
  if (!type || !id || (input.action === 'REMOVE' && !['POST', 'COMMENT'].includes(type)) ||
      (input.action === 'SUSPEND' && type !== 'DATING_PROFILE')) throw incompatible();
  await requirePermission(actor, actionPermission[input.action], transaction);
  const user = await targetOwner(type, id, transaction);
  if ((report.reported_id && report.reported_id !== user.user_id) || user.user_id === report.reporter_id) {
    throw ApiError.conflict('Không thể xác nhận chủ sở hữu của đối tượng báo cáo.');
  }
  let decision;
  if (input.action === 'LOCK') {
    decision = await changeLock(actor, user.account_id, input, transaction);
  } else if (input.action === 'WARN') {
    decision = await issueWarning(actor, user.account_id, input, transaction);
  } else if (input.action === 'REMOVE') {
    decision = await moderate(actor, type, id, input, null, transaction);
  } else if (input.action === 'SUSPEND') {
    decision = await changeSuspension(actor, id, input, null, transaction);
  } else throw incompatible();
  if (decision.subject_account_id !== user.account_id) throw conflict();
  await decision.update({ report_id: report.report_id }, { transaction });
  return decision;
}

async function handleReport(actor, id, input = null) {
  return sequelize.transaction(async transaction => {
    await requirePermission(actor, 'REPORT_REVIEW', transaction);
    const row = await m.UserReport.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!row) throw notFound();
    if (actor.userId && [row.reporter_id, row.reported_id].includes(actor.userId)) throw ApiError.forbidden();
    if (row.status !== (input ? 'REVIEWED' : 'PENDING')) throw conflict();
    const status = input?.status ?? 'REVIEWED';
    const decision = input?.action ? await sanction(actor, row, input, transaction) : null;
    await row.update({ status, reviewed_by: actor.accountId, reviewed_at: new Date(),
      resolution_reason: input?.reason ?? null }, { transaction });
    const event = { REVIEWED: 'REVIEW_REPORT', RESOLVED: 'RESOLVE_REPORT', DISMISSED: 'DISMISS_REPORT' }[status];
    await audit(actor, event, 'REPORT', id, transaction, decision);
    if (input && await m.User.count({ where: { user_id: row.reporter_id }, transaction })) {
      // The reporter sees only the outcome. Never forward the sanction or its private details.
      await notifyDecision(row.reporter_id, 'Đã xem xét báo cáo của bạn',
        status === 'RESOLVED' ? 'Ban quản trị đã xử lý báo cáo.' : 'Ban quản trị đã đóng báo cáo do chưa đủ căn cứ.',
        { report_id: id, status }, transaction);
    }
    return { report_id: id, status, action_id: decision?.action_id ?? null };
  });
}

async function reverse(actor, action, reason, transaction) {
  await requirePermission(actor, actionPermission[action.action], transaction);
  // A previous manual reversal or expiry needs no second side effect. Never look up a newer action by target.
  if (!effective(action)) return;
  const { action_id: key, target_type: type, target_id: id } = action;
  if (action.action === 'LOCK') {
    await changeLock(actor, id, { reason, reverseId: key }, transaction);
  } else if (action.action === 'SUSPEND') {
    await changeSuspension(actor, id, { reason }, key, transaction);
  } else if (action.action === 'REMOVE') {
    await moderate(actor, type, id, { reason }, key, transaction);
  } else if (action.action === 'WARN') {
    const [count] = await m.ModerationAction.update({ reversed_by: actor.accountId, reversed_at: new Date(),
      reversal_reason: reason }, { where: { action_id: key, reversed_at: null }, transaction });
    if (!count) throw conflict();
    await audit(actor, 'REVOKE_WARNING', type, id, transaction, action);
  } else throw incompatible();
}

async function handleAppeal(actor, id, { status, reason }) {
  return sequelize.transaction(async transaction => {
    await requirePermission(actor, 'REPORT_REVIEW', transaction);
    const row = await m.AppealRequest.findByPk(id, { transaction, lock: transaction.LOCK.UPDATE });
    if (!row) throw notFound();
    if (row.status !== 'PENDING') throw conflict();
    const owner = await m.User.findByPk(row.user_id, { attributes: ['account_id'], transaction });
    if (owner?.account_id === actor.accountId) throw ApiError.forbidden();
    const action = row.action_id && await m.ModerationAction.findByPk(row.action_id, { transaction });
    if (row.action_id && (!action || action.subject_account_id !== owner?.account_id)) throw conflict();
    const approved = status === 'APPROVED';
    // Legacy appeals with no linked decision never authorize changes to any restriction.
    if (approved && action) await reverse(actor, action, reason, transaction);
    await row.update({ status, reviewed_by: actor.accountId, reviewed_at: new Date(),
      decision_reason: reason }, { transaction });
    await audit(actor, approved ? 'APPROVE_APPEAL' : 'REJECT_APPEAL', 'APPEAL', id, transaction, action);
    if (owner) await notifyDecision(row.user_id, approved ? 'Khiếu nại đã được chấp thuận' : 'Khiếu nại đã bị từ chối',
      reason, { appeal_id: id, status, action_id: row.action_id }, transaction);
    return { appeal_id: id, status, action_id: row.action_id };
  });
}

module.exports = { handleReport, handleAppeal };
