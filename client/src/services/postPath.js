import { validProfileId } from './userProfilePath.js'
import { searchReturnPath } from './searchPath.js'
import { isMessagePath } from '../features/messages/messageService.js'

export const postPath = id => validProfileId(id) ? `/posts/${encodeURIComponent(id)}` : null
export function isPostPath(path) {
  const match = typeof path === 'string' && /^\/posts\/([^/]+)$/.exec(path)
  try { return Boolean(match && validProfileId(decodeURIComponent(match[1]))) } catch { return false }
}
export function postReturnPath(value) {
  const search = searchReturnPath(value)
  if (search) return search
  if (value === '/feed' || value === '/saved' || isMessagePath(value)) return value
  const profilePath = typeof value === 'string' ? value.replace(/\?tab=photos$/, '') : ''
  if (profilePath === '/profile') return value
  const match = /^\/users\/([^/?#]+)$/.exec(profilePath)
  try { if (match && validProfileId(decodeURIComponent(match[1]))) return value } catch { /* Fall back to feed. */ }
  return '/feed'
}
