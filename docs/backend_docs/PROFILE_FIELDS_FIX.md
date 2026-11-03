# Optional basic profile fields

Verified local API/DB: 2026-11-03. No migration or account service changes.

`PUT /api/v1/account/me` still updates only the authenticated user's allowed
fields. Optional `bio`, `location`, `website`, `date_of_birth`, `gender` now accept
`null`, empty strings or whitespace to clear their value to SQL NULL. Omitted
fields remain unchanged. `full_name` remains required when supplied: a string of
2–100 characters after trim; null/blank is rejected.

Non-null values must be strings. Date of birth is strictly `YYYY-MM-DD`, a real
calendar date, year 0001–9999, no later than the current UTC date. Website is at
most 255 characters and must be an explicit HTTP(S) URL without credentials.
Bare domains and FTP URLs previously accepted by the broad validator now return
400; callers should send a full `https://...` URL. Bio limit remains 500, location
255. Unknown/protected fields are ignored by the existing service allowlist.

Run `node scripts/profileIntegration.cjs` from `client` with DB :5433, API :3000,
Vite :5173. It guards non-production local connections, creates two unique users,
checks updates/re-read, all optional clears, validation/types/Unicode limits,
omitted field retention, no partial write on validation failure, identity/role/
email/avatar isolation and cleans only its own accounts/dependent rows.

Avatar, cover, extended profile and privacy endpoints are unchanged. This does
not add edit version/ETag conflict detection across devices.
