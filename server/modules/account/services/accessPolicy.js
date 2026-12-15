const { Op } = require('sequelize');
const { models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');

async function isLocked(accountId, transaction) {
  return Boolean(await models.ModerationAction.findOne({
    where: { target_type: 'USER', target_id: accountId, action: 'LOCK', reversed_at: null,
      [Op.or]: [{ expires_at: null }, { expires_at: { [Op.gt]: new Date() } }] },
    attributes: ['action_id'], transaction, raw: true,
  }));
}

async function currentIdentity(claims, transaction) {
  if (!claims || typeof claims.accountId !== 'string' || !claims.accountId || claims.accountId.length > 50 ||
      claims.token_use === 'refresh' || !Number.isSafeInteger(claims.exp)) return null;
  if (await isLocked(claims.accountId, transaction)) return null;
  const account = await models.Account.findOne({
    where: { account_id: claims.accountId, is_active: true, is_email_verified: true },
    attributes: ['account_id', 'role', 'auth_version'], transaction,
    ...(transaction && { lock: transaction.LOCK.SHARE }),
  });
  if (!account || account.auth_version !== (claims.authVersion ?? 0) ||
      (claims.role && claims.role !== account.role) || claims.exp * 1000 <= Date.now()) return null;
  return { accountId: account.account_id, role: account.role, userId: claims.userId ?? null,
    authVersion: account.auth_version, exp: claims.exp };
}

async function requirePermission(identity, permission, transaction) {
  const actor = await currentIdentity(identity, transaction);
  if (!actor || actor.exp * 1000 <= Date.now()) throw ApiError.unauthorized();
  const profile = actor.role === 'ADMIN' && await models.AdminProfile.findOne({
    where: { account_id: actor.accountId }, attributes: ['permissions'], transaction,
    ...(transaction && { lock: transaction.LOCK.SHARE }),
  });
  if (!profile || !permission || !profile.permissions?.includes(permission)) throw ApiError.forbidden();
}

module.exports = { isLocked, currentIdentity, requirePermission };
