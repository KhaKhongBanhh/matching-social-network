# Post edit/delete transactions

Verified locally: 2026-11-03. No schema/migration changes.

`server/modules/content/services/post.service.js` now reads the current post under
`SELECT ... FOR UPDATE` inside update/delete transactions. The lock is shared
with comment writes. Update repeats ownership/existence checks after taking the
lock, then loads current media and checks the combined retained/new media limit.
Delete checks the active row under that same lock before soft-deleting and
decrementing hashtag counts. A repeated delete returns 404 rather than decrementing
again. A late edit cannot revive a deleted post.

Uploads are saved after a fast permission check. On transaction failure, newly
saved files are removed; old files and metadata remain. Removed old files are
deleted only after a successful transaction commit. Soft deletion retains existing
media, comments and reactions as before; post/comment APIs stop exposing the post.

Run from `client`: `npm.cmd run test:feed:integration`. The script guards the local
API/DB, creates unique temporary identities and cleans only its own rows/files.
Verified cases: owner/non-owner edits and deletes, visibility changes, image-only
validation, replacing an image, forced rollback after media insertion, two uploads
against a 9-media post (one succeeds, one returns 400, final count 10), two deletes
against one hashtagged post (one succeeds, one returns 404, count decremented once),
retention of soft-deleted dependencies and three update/delete races.

Limits: no edit version/ETag check; serialized edits still use last committed
values for supplied fields. File deletion is best-effort after commit; process
crashes/storage failures need a separate orphan-file cleanup policy. Existing
public static `/uploads` serving and unrelated post reaction/save/share races are
outside this fix. Soft-deleted posts have no restore UI.
