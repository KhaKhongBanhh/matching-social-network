const ApiError = require('../../../utils/ApiError');

function only(input, keys) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(key => !keys.includes(key))) {
    throw ApiError.badRequest('Dữ liệu yêu cầu không hợp lệ.');
  }
}

function identifier(value) {
  if (typeof value !== 'string' || !value.trim() || value.length > 50 || /[\x00-\x1f/]/.test(value)) {
    throw ApiError.badRequest('Mã định danh không hợp lệ.');
  }
  return value;
}

function positive(value, fallback, max) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value) || Number(value) > max) {
    throw ApiError.badRequest('Số trang hoặc kích thước trang không hợp lệ.');
  }
  return Number(value);
}

function listInput(query, history = false) {
  only(query, history ? ['page', 'limit'] : ['page', 'limit', 'q', 'status', 'verified']);
  const page = positive(query.page, 1, 1000000);
  const limit = positive(query.limit, 20, 100);
  const { q = '', status = 'ALL', verified } = query;
  if (typeof q !== 'string' || q.length > 255 || q.includes('\0') ||
      !['ALL', 'ACTIVE', 'UNVERIFIED', 'LOCKED', 'DISABLED'].includes(status) ||
      ![undefined, 'true', 'false'].includes(verified)) {
    throw ApiError.badRequest('Bộ lọc người dùng không hợp lệ.');
  }
  return { page, limit, offset: (page - 1) * limit, q: q.trim(), status,
    verified: verified === undefined ? null : verified === 'true' };
}

function reasonText(reason) {
  if (typeof reason !== 'string' || !reason.trim() || reason.length > 2000 || reason.includes('\0')) {
    throw ApiError.badRequest('Cần nhập lý do, tối đa 2.000 ký tự.');
  }
  return reason.trim();
}

function decisionInput(body, lock = false) {
  only(body, lock ? ['reason', 'expiresAt'] : ['reason']);
  const reason = reasonText(body.reason);
  if (!lock || body.expiresAt == null) return { reason };
  const value = body.expiresAt;
  const iso = /^([1-9]\d{3}-\d\d-\d\d)T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
  const match = typeof value === 'string' && iso.exec(value);
  const instant = new Date(match ? value : NaN);
  if (!(instant.getTime() > Date.now()) || new Date(match[1]).toISOString().slice(0, 10) !== match[1]) {
    throw ApiError.badRequest('Thời hạn phải ở tương lai và có múi giờ.');
  }
  return { reason, expiresAt: instant };
}

function contentInput(query) {
  only(query, ['page', 'limit', 'q', 'status', 'author', 'from', 'to']);
  const { status = 'ALL', author = '', from, to, ...search } = query;
  if (!['ALL', 'VISIBLE', 'REMOVED', 'HIDDEN'].includes(status) ||
      typeof author !== 'string' || author.length > 100 || author.includes('\0')) {
    throw ApiError.badRequest('Bộ lọc nội dung không hợp lệ.');
  }
  if (from !== undefined || to !== undefined) {
    require('./dashboardPeriod').dashboardPeriod({ from, to });
  }
  return { ...listInput(search), status, author: author.trim(), from, to };
}

function reviewInput(query, audit = false) {
  const ids = ['actorAccountId', 'targetId', 'actionId', 'requestId'];
  only(query, ['page', 'limit', 'from', 'to', ...(audit ? [...ids, 'action', 'targetType'] : ['q', 'status'])]);
  const { from, to, page, limit } = query;
  if (from !== undefined || to !== undefined) require('./dashboardPeriod').dashboardPeriod({ from, to });
  const dates = { from: from ?? null, to: to ?? null };
  if (!audit) {
    const { status = 'ALL', q } = query;
    if (!['ALL', 'ACTIVE', 'HIDDEN', 'SUSPENDED'].includes(status)) {
      throw ApiError.badRequest('Trạng thái hồ sơ Hẹn hò không hợp lệ.');
    }
    const pagination = listInput({ page, limit, q });
    return { ...pagination, ...dates, status };
  }
  const { action = null, targetType = null } = query;
  if (![null, 'WARN', 'LOCK', 'UNLOCK', 'REMOVE', 'RESTORE', 'SUSPEND', 'LIFT_SUSPENSION',
    'REVOKE_WARNING', 'REVIEW_REPORT', 'RESOLVE_REPORT', 'DISMISS_REPORT', 'APPROVE_APPEAL', 'REJECT_APPEAL'].includes(action) ||
      ![null, 'USER', 'POST', 'COMMENT', 'DATING_PROFILE', 'REPORT', 'APPEAL'].includes(targetType)) {
    throw ApiError.badRequest('Bộ lọc nhật ký không hợp lệ.');
  }
  const filters = { ...listInput({ page, limit }, true), ...dates, action, targetType };
  for (const key of ids) filters[key] = query[key] === undefined ? null : identifier(query[key]);
  return filters;
}

module.exports = { only, identifier, listInput, decisionInput, reasonText, contentInput, reviewInput };
