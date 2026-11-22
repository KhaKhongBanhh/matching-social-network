import { useEffect, useState } from 'react'
import Icon from '../../components/ui/Icon.jsx'
import { resolveMediaUrl } from '../../services/mediaUrl.js'
import { dating } from './datingService.js'

export default function DatingMedia({ media, name, fallback }) {
  const id = media?.media_id
  const url = media?.url
  const local = url?.startsWith('/uploads/dating/')
  const [result, setResult] = useState(null)
  const [failed, setFailed] = useState(null)
  useEffect(() => {
    if (!local) return
    const controller = new AbortController()
    let objectUrl
    dating.media(id, controller.signal).then(blob => {
      if (controller.signal.aborted) return
      if (!/^(image|video)\//.test(blob.type)) return
      objectUrl = URL.createObjectURL(blob)
      setResult({ id, url: objectUrl })
    }).catch(() => {})
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [id, local])

  const publicUrl = resolveMediaUrl(url || fallback, import.meta.env.VITE_API_BASE_URL || '/api')
  const src = local ? (result?.id === id ? result.url : null) : publicUrl
  if (!src || failed === src) return <div className="dating-media-fallback" aria-label={'Ảnh hồ sơ của ' + name}>
    <Icon name="person" />
  </div>
  if (media?.type === 'VIDEO') return <video src={src} controls preload="metadata" onError={() => setFailed(src)} aria-label={'Video của ' + name} />
  return <img src={src} alt={'Ảnh của ' + name} referrerPolicy="no-referrer" onError={() => setFailed(src)} />
}
