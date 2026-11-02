import { useState } from 'react'

function validAvatar(url) {
  if (typeof url !== 'string' || !url) return null
  if (url.startsWith('/uploads/')) {
    const base = import.meta.env.VITE_API_BASE_URL || '/api'
    return /^https?:\/\//.test(base) ? new URL(url, base).href : url
  }
  try {
    const parsed = new URL(url)
    return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : null
  } catch { return null }
}

export default function Avatar({ url, name = '' }) {
  const [failedUrl, setFailedUrl] = useState(null)
  const src = validAvatar(url)
  const initials = name.trim().split(/\s+/).slice(-2).map(part => part[0]).join('').toUpperCase() || 'G'
  return <span className="avatar" aria-hidden="true">
    {src && failedUrl !== src ? <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailedUrl(src)} /> : initials}
  </span>
}
