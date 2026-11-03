# Search basic identity and stable post pages

2026-11-04, `codex/frontend-search` from `a767dba`. Search users previously
returned bio regardless of profile privacy. Search now selects/returns basic
identity only; bio is read through the profile endpoint with its visibility
policy. Existing friend metadata is retained. No schema or dependency changes.

Post search orders both selection and enrichment by createdAt descending then
post_id descending, so equal timestamps have a stable order across pages.

`client: node scripts/searchIntegration.cjs` uses three unique local fixtures:
guest, name/username, no bio/email/phone, self/inactive, paging, post visibility,
deleted posts, tied timestamps, wildcard escaping, unfriend/block both ways.
Fixtures are cleaned; existing accounts/demo/AI are untouched. Offset paging
can still shift during concurrent changes. This does not add realtime or change
existing search history behavior. Local-only; no push/merge.
