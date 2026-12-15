const { randomUUID } = require('crypto');
const { isLocked } = require('./accessPolicy');
const { Op } = require('sequelize');
const { sequelize, models } = require('../../../utils/modelRegistry');
const ApiError = require('../../../utils/ApiError');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken,
  hashRefreshToken, matchesRefreshHash } = require('../helpers/token.helper');

const { Account, User, RefreshToken } = models;
const invalid = () => ApiError.unauthorized('Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.');
const mint = (accountId, sid) => {
  const value = generateRefreshToken({ accountId, sid });
  const claims = verifyRefreshToken(value);
  return { value, token_hash: hashRefreshToken(value), expires_at: new Date(claims.exp * 1000) };
};
const accessFor = (account, user) => generateAccessToken({ accountId: account.account_id,
  userId: user?.user_id || null, role: account.role, authVersion: account.auth_version });

// Common lock order: account first, then session. Serializes login/rotation/logout/
// logout-all/settings revocation, including inserts that would evade a row scan.
const withSessionLock = (accountId, work) => sequelize.transaction(async transaction => {
  const account = await Account.findByPk(accountId, { transaction, lock: transaction.LOCK.UPDATE });
  return work(account, transaction);
});

async function sessionUser(account, transaction) {
  if (account.role === 'USER') return User.findOne({ where: { account_id: account.account_id }, transaction });
  if (account.role !== 'ADMIN' || !await models.AdminProfile.findOne({
    where: { account_id: account.account_id }, attributes: ['admin_id'], transaction,
  })) throw invalid();
  return null;
}

class RefreshSessionService {
  static async open(credentialAccount, req) {
    return withSessionLock(credentialAccount.account_id, async (account, transaction) => {
      if (!account || account.role !== credentialAccount.role || account.password_hash !== credentialAccount.password_hash) throw invalid();
      if (!account.is_active || await isLocked(account.account_id, transaction)) throw ApiError.forbidden('Tài khoản đã bị vô hiệu hóa');
      if (!account.is_email_verified) throw ApiError.forbidden('Vui lòng xác thực email trước khi đăng nhập');
      const user = await sessionUser(account, transaction);
      const accessToken = accessFor(account, user);
      const sid = randomUUID();
      const refresh = mint(account.account_id, sid);
      await RefreshToken.create({ token_id: sid, account_id: account.account_id,
        token_hash: refresh.token_hash, expires_at: refresh.expires_at,
        device_info: req.headers['user-agent'] || null, ip_address: req.ip || null }, { transaction });
      return { account, user, accessToken, refresh };
    });
  }

  static async rotate(value) {
    let claims;
    try { claims = verifyRefreshToken(value); } catch { throw invalid(); }
    const result = await withSessionLock(claims.accountId, async (account, transaction) => {
      if (!account || !account.is_active || !account.is_email_verified || await isLocked(account.account_id, transaction)) return null;
      const session = await RefreshToken.findOne({ where: { token_id: claims.sid, account_id: claims.accountId },
        transaction, lock: transaction.LOCK.UPDATE });
      if (!session || session.is_revoked || session.expires_at <= new Date()) return null;
      if (!matchesRefreshHash(value, session.token_hash)) {
        // Signed stale token: revoke this entire session, including its latest token.
        // Return rather than throw so this revocation commits before the 401 below.
        await session.update({ is_revoked: true }, { transaction });
        return null;
      }
      const user = await sessionUser(account, transaction);
      const accessToken = accessFor(account, user);
      const refresh = mint(account.account_id, claims.sid);
      await session.update({ token_hash: refresh.token_hash, expires_at: refresh.expires_at }, { transaction });
      return { accessToken, refresh };
    });
    if (!result) throw invalid();
    return result;
  }

  static async revoke(value, accountId) {
    let claims;
    // Logout can close the session even with an expired/rotated ancestor cookie.
    try { claims = verifyRefreshToken(value, { ignoreExpiration: true }); } catch { return; }
    if (claims.accountId !== accountId) return;
    await withSessionLock(accountId, async (account, transaction) => {
      if (account) await RefreshToken.update({ is_revoked: true }, {
        where: { token_id: claims.sid, account_id: accountId }, transaction,
      });
    });
  }

  // Caller holds the account row lock until commit.
  static async invalidateLocked(account, transaction) {
    const accountId = account.account_id;
    await account.update({ auth_version: account.auth_version + 1 }, { transaction });
    await RefreshToken.update({ is_revoked: true }, { where: { account_id: accountId, is_revoked: false }, transaction });
    transaction.afterCommit(() => require('../../../sockets').disconnectAccount(accountId));
  }

  static async revokeAll(accountId) {
    await withSessionLock(accountId, async (account, transaction) => {
      if (account) await this.invalidateLocked(account, transaction);
    });
  }

  static currentClaims(value) {
    try { return verifyRefreshToken(value); } catch { return null; }
  }

  static isCurrent(session, value) {
    const claims = RefreshSessionService.currentClaims(value);
    return Boolean(claims && claims.sid === session.token_id && claims.accountId === session.account_id
      && matchesRefreshHash(value, session.token_hash));
  }

  static async revokeOthers(accountId, value) {
    const claims = RefreshSessionService.currentClaims(value);
    if (!claims || claims.accountId !== accountId) throw ApiError.badRequest('Không xác định được phiên hiện tại. Vui lòng đăng nhập lại.');
    return withSessionLock(accountId, async (account, transaction) => {
      if (!account) throw invalid();
      const current = await RefreshToken.findOne({ where: { token_id: claims.sid, account_id: accountId,
        is_revoked: false, expires_at: { [Op.gt]: new Date() } }, transaction });
      if (!current || !matchesRefreshHash(value, current.token_hash)) throw invalid();
      const [revokedCount] = await RefreshToken.update({ is_revoked: true }, { where: {
        account_id: accountId, token_id: { [Op.ne]: claims.sid }, is_revoked: false,
        expires_at: { [Op.gt]: new Date() }, token_hash: { [Op.like]: 'rt2:%' },
      }, transaction });
      return { revoked_count: revokedCount };
    });
  }
}

const setRefreshCookie = (res, refresh) => res.cookie('refreshToken', refresh.value, {
  httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/',
  maxAge: Math.max(0, refresh.expires_at.getTime() - Date.now()),
});
const clearRefreshCookie = res => res.clearCookie('refreshToken', {
  httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/',
});

module.exports = { RefreshSessionService, withSessionLock, setRefreshCookie, clearRefreshCookie };
