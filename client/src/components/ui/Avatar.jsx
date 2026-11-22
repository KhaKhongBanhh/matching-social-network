import { useState } from 'react'
import { resolveMediaUrl } from '../../services/mediaUrl.js'

export default function Avatar({ url, name = '' }) {
  const [failedUrl, setFailedUrl] = useState(null)
  const src = resolveMediaUrl(url, import.meta.env.VITE_API_BASE_URL || '/api')
  const initials = name.trim().split(/\s+/).slice(-2).map(part => part[0]).join('').toUpperCase() || 'G'
  return <span className="avatar" aria-hidden="true">
    {src && failedUrl !== src ? <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setFailedUrl(src)} /> : initials}
  </span>
}
