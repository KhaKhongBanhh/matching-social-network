const { randomUUID } = require('crypto');
const { sequelize, models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { requirePermission } = require('../../account/services/accessPolicy');
const { RefreshSessionService } = require('../../account/services/refreshSession.service');
const { reasonText } = require('../helpers/userInput');
const NotificationService = require('../../notification/services/notification.service');

const { Account, ModerationAction, AdminAuditLog } = models;

async function audit(actor, action, targetType, targetId, transaction, decision = null) {
  if (!transaction) throw new Error('Audit requires transaction');
  const states = {
    LOCK: [{ locked: false }, { locked: true }],
    UNLOCK: [{ locked: true }, { locked: false }],
    WARN: [null, { issued: true }],
    REMOVE: [{ removed: false }, { removed: true }],
    RESTORE: [{ removed: true }, { removed: false }],
    SUSPEND: [{ suspended: false }, { suspended: true }],
    LIFT_SUSPENSION: [{ suspended: true }, { suspended: false }],
    REVOKE_WARNING: [{ issued: true }, { issued: false }],
    REVIEW_REPORT: [{ status: 'PENDING' }, { status: 'REVIEWED' }],
    RESOLVE_REPORT: [{ status: 'REVIEWED' }, { status: 'RESOLVED' }],
    DISMISS_REPORT: [{ status: 'REVIEWED' }, { status: 'DISMISSED' }],
    APPROVE_APPEAL: [{ status: 'PENDING' }, { status: 'APPROVED' }],
    REJECT_APPEAL: [{ status: 'PENDING' }, { status: 'REJECTED' }],
  };
  const [before_state, after_state] = states[action];
  return AdminAuditLog.create({
    request_id: randomUUID(), actor_account_id: actor.accountId, action,
    target_type: targetType, target_id: targetId, action_id: decision?.action_id,
    before_state, after_state,
  }, { transaction });
}

async function notifyDecision(recipientId, title, body, data, transaction) {
  const notification = await models.Notification.create({
    recipient_id: recipientId, type: 'SYSTEM', title, body, data,
  }, { transaction });
  transaction.afterCommit(() => NotificationService.publish(notification)
    .catch(() => console.warn('[Admin] Không thể phát thông báo theo thời gian thực.')));
}

// Case decisions must share one commit (including afterCommit hooks) with their sanction.
const inTransaction = (tx, work) => tx ? work(tx) : sequelize.transaction(work);

async function withSubject(actor, accountId, permission, work, tx) {
  if (actor.accountId === accountId) throw ApiError.forbidden();
  return inTransaction(tx, async transaction => {
    await requirePermission(actor, permission, transaction);
    const account = await Account.findOne({ where: { account_id: accountId, role: 'USER' },
      attributes: ['account_id', 'auth_version', 'is_active'], transaction, lock: transaction.LOCK.UPDATE });
    if (!account) throw ApiError.notFound('Không tìm thấy tài khoản người dùng.');
    return work(account, transaction);
  });
}

async function issueWarning(actor, accountId, input, tx) {
  const reason = reasonText(input.reason);
  return withSubject(actor, accountId, 'USER_WARN', async (account, transaction) => {
    const user = await models.User.findOne({ where: { account_id: account.account_id },
      attributes: ['user_id'], transaction, lock: transaction.LOCK.SHARE });
    if (!user) throw ApiError.conflict('Tài khoản chưa có hồ sơ để nhận cảnh cáo.');
    const decision = await ModerationAction.create({
      actor_account_id: actor.accountId, subject_account_id: accountId, target_type: 'USER',
      target_id: accountId, action: 'WARN', reason,
    }, { transaction });
    await notifyDecision(user.user_id, 'Cảnh cáo từ ban quản trị Gần', reason,
      { action_id: decision.action_id, action: 'WARN' }, transaction);
    await audit(actor, 'WARN', 'USER', accountId, transaction, decision);
    return decision;
  }, tx);
}

async function changeLock(actor, accountId, { reason, expiresAt = null, reverseId = null }, tx) {
  reason = reasonText(reason);
  return withSubject(actor, accountId, 'USER_MANAGE', async (account, transaction) => {
    if (expiresAt !== null && (reverseId !== null || !(new Date(expiresAt).getTime() > Date.now()))) {
      throw ApiError.badRequest('Thời hạn không hợp lệ');
    }
    const target = { target_type: 'USER', target_id: accountId, action: 'LOCK' };
    const open = await ModerationAction.findOne({ where: { ...target, reversed_at: null },
      transaction, lock: transaction.LOCK.UPDATE });
    const expired = open?.expires_at && open.expires_at <= new Date();
    if (reverseId !== null) {
      if (!open || open.action_id !== reverseId || expired) throw ApiError.conflict('Lệnh khóa không còn hiệu lực.');
      await open.update({ reversed_at: new Date(), reversed_by: actor.accountId,
        reversal_reason: reason }, { transaction });
      await audit(actor, 'UNLOCK', 'USER', accountId, transaction, open);
      return open;
    }
    if (!account.is_active) throw ApiError.conflict('Tài khoản đã bị vô hiệu hóa.');
    if (open && !expired) throw ApiError.conflict('Tài khoản đang bị khóa.');
    if (expired) await open.update({ reversed_at: open.expires_at, reversed_by: actor.accountId,
      reversal_reason: 'Đã hết hạn' }, { transaction });
    const decision = await ModerationAction.create({ ...target, actor_account_id: actor.accountId,
      subject_account_id: accountId, reason, expires_at: expiresAt }, { transaction });
    await RefreshSessionService.invalidateLocked(account, transaction);
    await audit(actor, 'LOCK', 'USER', accountId, transaction, decision);
    return decision;
  }, tx);
}

async function reverseLock(actor, actionId, { reason }) {
  const decision = await ModerationAction.findOne({
    where: { action_id: actionId, target_type: 'USER', action: 'LOCK' },
    attributes: ['subject_account_id'],
  });
  if (!decision) throw ApiError.notFound('Không tìm thấy lệnh khóa.');
  // changeLock rechecks this ID with the account and decision rows locked.
  return changeLock(actor, decision.subject_account_id, { reason, reverseId: actionId });
}

module.exports = { changeLock, reverseLock, issueWarning, audit, notifyDecision, inTransaction };
