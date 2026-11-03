export const validProfileId = value => typeof value === 'string' && /^[\p{L}\p{N}_-]{1,50}$/u.test(value)

export function userProfilePath(userId, viewerId) {
  if (!validProfileId(userId)) return null
  return userId === viewerId ? '/profile' : `/users/${encodeURIComponent(userId)}`
}

export function isUserProfilePath(path) {
  const match = typeof path === 'string' && /^\/users\/([^/]+)$/.exec(path)
  if (!match) return false
  try { return validProfileId(decodeURIComponent(match[1])) } catch { return false }
}
