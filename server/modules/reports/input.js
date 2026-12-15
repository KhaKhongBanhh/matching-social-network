const ApiError = require('../../utils/ApiError');
const { only, identifier, reasonText, listInput, decisionInput } = require('../admin/helpers/userInput');
const { dashboardPeriod } = require('../admin/helpers/dashboardPeriod');
const isEmail = require('validator/lib/isEmail');
const normalizeEmail = require('validator/lib/normalizeEmail');

const targets = ['USER', 'POST', 'COMMENT', 'DATING_PROFILE'];
const invalid = () => ApiError.badRequest('Thông tin báo cáo hoặc khiếu nại không hợp lệ.');

function reportInput(body) {
  only(body, ['targetType', 'targetId', 'categoryId', 'description']);
  if (!targets.includes(body.targetType)) throw invalid();
  return { content_type: body.targetType, content_id: identifier(body.targetId),
    category_id: identifier(body.categoryId), description: body.description === undefined ? null : reasonText(body.description) };
}

function appealInput(body) {
  only(body, ['actionId', 'reason']);
  return { actionId: identifier(body.actionId), reason: reasonText(body.reason) };
}

function lockedInput(body, mode) {
  only(body, mode === 'code' ? ['email'] : mode === 'status' ? ['email', 'code'] : ['email', 'code', 'reason']);
  if (typeof body.email !== 'string' || body.email.length > 255 || !isEmail(body.email.trim())) throw invalid();
  const email = normalizeEmail(body.email.trim());
  if (!email) throw invalid();
  if (mode === 'code') return { email };
  if (typeof body.code !== 'string' || !/^\d{6}$/.test(body.code)) throw invalid();
  return { email, code: body.code, reason: mode === 'submit' ? reasonText(body.reason) : null };
}

function queueInput(query, appeals, mine = false) {
  only(query, ['page', 'limit', 'status', 'from', 'to', ...(mine ? [] : ['q', 'targetType']),
    ...(appeals ? [] : ['categoryId'])]);
  const { page, limit, q, status = 'ALL', from, to, targetType = null, categoryId } = query;
  if (from !== undefined || to !== undefined) dashboardPeriod({ from, to });
  const states = appeals ? ['APPROVED', 'REJECTED'] : ['REVIEWED', 'RESOLVED', 'DISMISSED'];
  if (!['ALL', 'PENDING', ...states].includes(status) || (targetType !== null && !targets.includes(targetType))) throw invalid();
  const filters = listInput({ page, limit, q });
  return { page: filters.page, limit: filters.limit, offset: filters.offset, q: filters.q, status,
    from: from ?? null, to: to ?? null, targetType, categoryId: categoryId === undefined ? null : identifier(categoryId) };
}

function resultInput(body, appeals) {
  only(body, appeals ? ['status', 'reason'] : ['status', 'reason', 'action', 'expiresAt']);
  const { status, action = null, reason, expiresAt } = body;
  if (!(appeals ? ['APPROVED', 'REJECTED'] : ['RESOLVED', 'DISMISSED']).includes(status)) throw invalid();
  if (action !== null && (status !== 'RESOLVED' || !['WARN', 'LOCK', 'REMOVE', 'SUSPEND'].includes(action))) throw invalid();
  const timed = action === 'LOCK' || action === 'SUSPEND';
  if (expiresAt !== undefined && !timed) throw invalid();
  return { status, action, ...decisionInput({ reason, ...(timed && { expiresAt }) }, timed) };
}

module.exports = { reportInput, appealInput, lockedInput, queueInput, resultInput };
