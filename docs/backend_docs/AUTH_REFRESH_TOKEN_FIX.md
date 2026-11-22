# Refresh token v2 — exact revocation and atomic rotation

Implemented and verified locally 2026-11-03 on `codex/backend-refresh-token-fix`,
from `d926689`. No push/merge/deployment or database schema migration.

## Result

The original reproduction now passes: a refresh cookie captured before logout
returns **401** after logout. Login and rotation use a SHA-256 digest of the entire
signed token, replacing bcrypt's partial-input comparison. Each login has its own
random UUID `sid`; each issuance has a new random UUID `jti`, including issuance
within the same second. JWTs carry `ver: 2`, `token_use: refresh` and are verified
with HS256 plus required identity/session/expiry claims.

One existing `auth.refresh_tokens` row now represents one login session:
`token_id = sid`, `token_hash = rt2:<SHA-256 hex>`. Rotation changes the digest and
expiry in that row rather than creating a new row. Cookie max-age and DB expiry
follow the JWT `exp` from `JWT_REFRESH_EXPIRES_IN`, not a hard-coded seven days.
Cookies remain HttpOnly, SameSite=Strict, Path=/, Secure in production.

## Rotation, replay and logout

- Login, rotation, logout, logout-all and settings revocation serialize using an
  account row lock in a transaction. Consistent lock order is account then session;
  dependent queries use the same transaction/connection.
- Only the current exact digest of an active, unexpired session can rotate.
  Rotation publishes a cookie only after commit. Disabled/unverified accounts,
  unknown/revoked/expired sessions and invalid tokens are rejected.
- A valid signed old token with the same `sid` is replay: reject with 401 and
  commit revocation of that session, including its latest token. Other sessions
  and accounts remain active. Return from the transaction before throwing the
  HTTP error so replay revocation is not accidentally rolled back.
- Two raw concurrent refreshes using the same token produce at most one 200; the
  second is replay and closes that family. The winner's token is then unusable.
  This strict policy follows [RFC 9700 §4.14.2](https://www.rfc-editor.org/rfc/rfc9700.html#section-4.14.2).
  The frontend already shares refresh work and serializes cookie writes with Web
  Locks where supported. Independent clients must also coordinate refresh; there
  is no replay grace window.
- Logout verifies the signed `sid` and authenticated account, and revokes that
  row even if the supplied cookie is a rotated/expired ancestor. This closes the
  current descendant in a refresh/logout race. Malformed/missing/wrong-account
  cookies clear the caller's cookie without revoking unrelated sessions.
- Logout-all serializes with rotation/login and revokes all session rows of that
  account. A genuinely new login after it commits is a new valid session.
- Settings lists only active v2 sessions, marks exactly one current session using
  signature/session ID/full digest, revokes exact other sessions, and rejects
  bulk revocation when the current cookie cannot be validated.

## Compatibility and limits

**One-time re-login is required for old refresh cookies.** Legacy JWTs/bcrypt rows
are not accepted or upgraded: the old hash cannot establish an exact token match.
Existing account/profile/content data and old rows are not deleted or globally
reset. Old rows expire naturally and are hidden from active-session lists. An
explicit logout-all may mark them revoked. Existing token_hash/token_id columns
and indexes suffice; no migration or new secret is needed.

Already-issued access JWTs are still stateless and remain valid until their expiry.
This fix revokes refresh sessions; it does not add an access-token denylist or a
per-request session DB check. Lost/missing refresh cookies cannot identify a
current family for normal logout; authenticated logout-all remains available.
Password hashing and unrelated password/email flows are unchanged. Production
still needs HTTPS, distinct strong secrets, proxy/cookie configuration and rollout
review; the fix has only been applied to the local development process.

## Files

| File | Change |
| --- | --- |
| `server/modules/account/helpers/token.helper.js` | v2 claims, unique IDs, strict refresh verification, full-token digest |
| `server/modules/account/services/refreshSession.service.js` | shared lock, issue/rotate/revoke and cookie helpers |
| `server/modules/account/services/auth.service.js` | delegate lifecycle, publish cookies after transaction |
| `server/modules/account/services/settings.service.js` | exact current-session identification and atomic revocation |
| `server/tests/token.helper.test.cjs` | six helper/claims/hash/expiry regressions |
| `client/scripts/refreshTokenIntegration.cjs` | real local HTTP/DB races, replay, settings and forced rollback |
| `server/package.json`, `client/package.json` | opt-in test commands, no new dependencies |

## Verification

- `server`: `npm.cmd run test:auth:unit` — **6/6 pass**; changed service files pass
  `node --check`.
- `client`: **110/110 unit tests**, ESLint and production build pass.
- `npm.cmd run test:refresh:integration` — unique sessions, full digests and
  JWT-aligned expiry; rotation/replay/logout/ancestor logout; isolation between
  users and sessions; invalid/legacy/tampered/expired/unknown tokens; DB expiry and
  disabled account; three repetitions each of double-refresh, refresh/logout,
  refresh/logout-all; settings current/single/bulk revoke; forced login/rotation/
  logout rollback with no cookie side effect before commit. Uses two unique local
  test accounts and deletes only those accounts/dependent token rows in finally.
- The previously failing `npm.cmd run test:auth:integration` now passes the entire
  login/restore/shared-refresh/logout/replayed-cookie flow.
- `npm.cmd run test:profile:integration` passes again, including session sync and
  restore with the new token format. No UI implementation changed; no additional
  browser test was required for this backend-only task.
- No credentials, raw tokens or cookie values printed or committed. No external
  users messaged, no global token cleanup, no changes to `ml/` or the CSV.
