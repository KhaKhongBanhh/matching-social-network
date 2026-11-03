# Refresh token revocation finding

**Resolved locally 2026-11-03:** the original replay-after-logout test now passes.
See [implementation, compatibility and verification](AUTH_REFRESH_TOKEN_FIX.md).
The text below preserves the original finding from the profile-edit milestone.

Observed locally 2026-11-03 during profile-edit regression checks. No auth backend
changes made as part of the profile task.

`npm.cmd run test:auth:integration` passes guest/wrong-password, login, restore and
concurrent expired-access-token recovery, but its last assertion fails: replaying
the cookie captured before logout returns **200**, expected **401**. The same
script using the exact `session.js` from pre-task commit `e63f20d` fails at the
same assertion. This is an existing backend issue, not introduced by profile sync.

Current backend `account/services/auth.service.js` stores raw refresh JWTs with
`bcrypt.hash` and finds a matching row with `bcrypt.compare`; logout revokes the
first match. An in-memory diagnostic using the installed dependencies confirmed:
two different signed JWT values with the same first 72 bytes compare successfully
against one bcrypt hash. No token values/secrets were logged. This prevents reliable
distinction between tokens sharing that prefix. In addition, `token.helper.js`
does not include a random token identifier, so issuance with the same payload and
JWT timestamps can produce identical values.

Follow-up for the backend team: use a unique identifier per issued refresh token,
hash/compare the entire token without bcrypt truncation (e.g. SHA-256 for high-entropy
tokens), rotate/revoke the exact record atomically, and test replay after rotation
and logout plus concurrent sessions. Decide explicitly how old records expire or
migrate. No existing token rows were reset, deleted globally or migrated here.

Frontend still clears its in-memory identity/token and cookie marker at logout.
Do not claim this proves server-side session revocation. This must be resolved
before relying on logout/rotation security in production.
