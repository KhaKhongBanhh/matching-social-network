const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { consentDefaults } = require('../../../config/matchingPolicy');
const { readMatchingRetention } = require('../../../config/matchingRetention');
const { withUserPair } = require('../../friend/helpers/friend.helper');
const { revokeMatchingData } = require('./matchingDeletion.service');

const { MatchingConsent } = models;
const scopes = Object.freeze(Object.keys(consentDefaults));
const maxEpoch = 2_147_483_647;
const apiVersion = 1;

function validateScopeChange(body) {
  const { scope, granted, expected_epoch: expectedEpoch } = body || {};
  if (!scopes.includes(scope) || typeof granted !== 'boolean' || !Number.isInteger(expectedEpoch)
    || expectedEpoch < 0 || expectedEpoch > maxEpoch || Object.keys(body).length !== 3) {
    throw ApiError.badRequest('Cần quyền AI hợp lệ, trạng thái true/false và phiên bản hiện tại.');
  }
  return { scope, granted, expectedEpoch };
}

function scopeState(row, scope) {
  return row ? { granted: row.granted, epoch: row.epoch } : { granted: consentDefaults[scope], epoch: 0 };
}

async function getScopes(userId, transaction) {
  const rows = await MatchingConsent.findAll({ where: { user_id: userId }, transaction });
  const byScope = new Map(rows.map(row => [row.scope, row]));
  return { version: apiVersion, scopes: Object.fromEntries(scopes.map(scope => [scope, scopeState(byScope.get(scope), scope)])) };
}

async function updateScope(userId, body) {
  const { scope, granted, expectedEpoch } = validateScopeChange(body);
  return withUserPair(userId, userId, async transaction => {
    const key = { user_id: userId, scope };
    const row = await MatchingConsent.findOne({ where: key, transaction });
    const current = scopeState(row, scope);
    if (expectedEpoch !== current.epoch && !(granted === current.granted && expectedEpoch === current.epoch - 1)) {
      throw ApiError.conflict('Quyền AI đã thay đổi. Hãy tải lại trước khi thử lại.');
    }

    if (granted !== current.granted) {
      const next = { granted, epoch: current.epoch + 1, granted_at: granted ? new Date() : null };
      if (row) await row.update(next, { transaction });
      else await MatchingConsent.create({ ...key, ...next }, { transaction });
    }
    if (!granted) await revokeMatchingData(userId, scope, transaction);
    return getScopes(userId, transaction);
  }, true);
}

const denied = () => ApiError.forbidden('Quyền AI hiện tại không cho phép sử dụng dữ liệu này.');

// Callers carry the original server-captured epochs and occurrence time. Keep
// any read, durable write or use tied to consent inside this DB transaction.
// Omitting subject is only valid for operations involving one person.
async function withAuthorizedUse({ scope, actor, subject, occurredAt }, work) {
  if (!scopes.includes(scope) || !actor?.userId || (subject && (!subject.userId || subject.userId === actor.userId))
    || (scope === 'evaluation_training' && !subject)
    || !(occurredAt instanceof Date) || !Number.isFinite(occurredAt.getTime())) throw denied();

  const people = subject ? [actor, subject] : [actor];
  return withUserPair(actor.userId, subject ? subject.userId : actor.userId, async transaction => {
    const now = Date.now();
    const occurredMs = occurredAt.getTime();
    if (occurredMs > now || occurredMs <= now - readMatchingRetention().rawBehaviorMs) throw denied();
    const rows = await MatchingConsent.findAll({
      where: { user_id: people.map(person => person.userId), scope },
      transaction,
    });
    const byUser = new Map(rows.map(row => [row.user_id, row]));
    const allAllowed = people.every(({ userId, epoch }) => {
      const row = byUser.get(userId);
      return row?.granted && row.epoch === epoch && row.granted_at.getTime() <= occurredMs;
    });
    if (!allAllowed) throw denied();
    return work(transaction);
  }, true);
}

module.exports = { getScopes, updateScope, withAuthorizedUse, validateScopeChange };
