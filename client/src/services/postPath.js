import { validProfileId } from './userProfilePath.js'
import { searchReturnPath } from './searchPath.js'

export const postPath = id => validProfileId(id) ? `/posts/${encodeURIComponent(id)}` : null
export function isPostPath(path) {
  const match = typeof path === 'string' && /^\/posts\/([^/]+)$/.exec(path)
  try { return Boolean(match && validProfileId(decodeURIComponent(match[1]))) } catch { return false }
}
export function postReturnPath(value) {
  const search = searchReturnPath(value)
  if (search) return search
  if (value === '/feed' || value === '/profile') return value
  const match = typeof value === 'string' && /^\/users\/([^/]+)$/.exec(value)
  try { if (match && validProfileId(decodeURIComponent(match[1]))) return value } catch { /* Fall back to feed. */ }
  return '/feed'
}
