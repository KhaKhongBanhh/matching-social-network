# Avatar / cover image API

Verified locally 2026-11-03. Branch `codex/frontend-profile-media` from `8131c4d`.
No schema migration. Backend and frontend are committed separately.

## Contract

Authenticated `PUT /api/v1/account/me/avatar` (multipart field `avatar`) and
`PUT /api/v1/account/me/cover` (field `cover`) accept exactly one JPEG/PNG/WebP,
non-empty, at most 5 MiB. No extra multipart fields. New DELETE routes at the same
paths remove the image. Repeated DELETE is harmless. Responses are
`{data: {user_id, avatar_url}}` or `{data: {user_id, cover_url}}`, with a managed
relative URL for upload or null for removal. Target identity always comes from JWT.

Sharp 0.35.5 validates signatures and decoded format/pixels, rejects corrupted,
MIME-mismatched, animated or >20 MP / >10,000 px per-axis input. It auto-orients,
center-crops, and emits WebP without original metadata. Avatar fits 512×512; cover
fits 1600×600 (8:3), without enlarging small inputs. See official
[constructor](https://sharp.pixelplumbing.com/api-constructor/) and
[resize](https://sharp.pixelplumbing.com/api-resize/) documentation for processing options.

## Files and transactions

Files use random names under `server/uploads/profiles/<SHA-256 user ID>/<kind>/`.
User IDs and upload filenames cannot become filesystem traversal components.
Only that user's exact managed kind/path is eligible for old-file cleanup; shared,
seed, external, legacy base64, post and another user's URLs are preserved.

The service validates/normalizes and saves a new file, then locks and re-reads the
user row in a transaction before swapping its column. Failed transactions remove
the new file and retain the old file/column. Old managed files are deleted only
after commit. Concurrent swaps/removals use the same user-row lock. The common
file-storage writer also unlinks its newly created partial file if disk writing
fails; ordinary post/video upload limits are unchanged.

Cleanup after commit is best-effort; process/storage failures still need an orphan
file policy. There is no ETag/version conflict check across devices. Legacy base64
values are not migrated; removing/replacing them is supported. `/uploads` remains
public static media, including avatar/cover belonging to private profiles. This
API is not a private-file delivery mechanism.

## Verification

- `server: npm.cmd run test:profile-media:unit`: 5 image/format/pixel/orientation/
  metadata/managed-path regressions pass.
- `client: node scripts/profileMediaIntegration.cjs`: real local HTTP/DB tests,
  two unique accounts, actual assets, validation and preservation on failure,
  owned/foreign-file isolation, forced PUT/DELETE rollback with file cleanup,
  concurrent same/different slots, three PUT/DELETE races, repeat DELETE and legacy
  base64 removal. Finally removes exact test accounts and their own managed files.
- Added sharp only to backend with lockfile; no frontend dependency. npm audit
  reports 14 existing dependency advisories (including multer/proxy-addr/etc.; none
  attributed to sharp); no unrelated/breaking audit fixes applied in this task.
- Frontend/session and browser acceptance: [FRONTEND_PROFILE_MEDIA.md](../../client/docs/FRONTEND_PROFILE_MEDIA.md).

Main files: `profileImageUpload.middleware.js`, `profileImage.helper.js`,
`profileMedia.service.js`, account controller/routes/service, `fileStorage.js`,
`tests/profileImage.test.cjs`, `client/scripts/profileMediaIntegration.cjs`.
