import { postPath } from '../../services/postPath.js'

// Only canonical post links on this app's origin become navigable; no remote previews.
export function messagePostLinks(content, origin) {
  const text = typeof content === 'string' ? content : ''
  const parts = []; let end = 0
  for (const match of text.matchAll(/https?:\/\/[^\s<>"']+/gu)) {
    try {
      const url = new URL(match[0]), pathMatch = /^\/posts\/([^/]+)$/.exec(url.pathname)
      const path = pathMatch && postPath(decodeURIComponent(pathMatch[1]))
      if (url.origin !== origin || url.username || url.password || url.search || url.hash || !path || path !== url.pathname) continue
      if (match.index > end) parts.push({ text: text.slice(end, match.index) })
      parts.push({ text: match[0], path }); end = match.index + match[0].length
    } catch { /* Keep invalid or untrusted URLs as plain text. */ }
  }
  if (end < text.length) parts.push({ text: text.slice(end) })
  return parts
}
