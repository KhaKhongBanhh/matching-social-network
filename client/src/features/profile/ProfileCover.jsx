import { useState } from 'react'
import Icon from '../../components/ui/Icon.jsx'
import { resolveMediaUrl } from '../../services/mediaUrl.js'
import './profile-media.css'

export default function ProfileCover({ url, name, emptyLabel = 'Ảnh bìa của bạn' }) {
  const [failed, setFailed] = useState(null)
  const src = resolveMediaUrl(url, import.meta.env.VITE_API_BASE_URL || '/api')
  return src && failed !== src ? <img className="profile-cover-image" src={src} alt={`Ảnh bìa của ${name}`} referrerPolicy="no-referrer" onError={() => setFailed(src)} />
    : <div className="profile-cover-placeholder"><Icon name="image" size={36} /><span>{emptyLabel}</span></div>
}
