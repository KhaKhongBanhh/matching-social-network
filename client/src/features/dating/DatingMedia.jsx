import { useEffect, useRef, useState } from 'react'
import Icon from '../../components/ui/Icon.jsx'
import { resolveMediaUrl } from '../../services/mediaUrl.js'
import { dating } from './datingService.js'

export default function DatingMedia({ media, name, fallback, onReady, onUnavailable }) {
  const id = media?.media_id
  const url = media?.url
  const local = url?.startsWith('/uploads/dating/')
  const publicUrl = resolveMediaUrl(url || fallback, import.meta.env.VITE_API_BASE_URL || '/api')
  const isVideo = media?.type === 'VIDEO'
  const element = useRef(null)
  const [result, setResult] = useState(null)
  const [failed, setFailed] = useState(null)
  useEffect(() => {
    if (!local) return
    const controller = new AbortController()
    let objectUrl
    dating.media(id, controller.signal).then(blob => {
      if (controller.signal.aborted) return
      if (!/^(image|video)\//.test(blob.type)) {
        setResult({ id, url: null })
        return
      }
      objectUrl = URL.createObjectURL(blob)
      setResult({ id, url: objectUrl })
    }).catch(() => { if (!controller.signal.aborted) setResult({ id, url: null }) })
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [id, local])

  const src = local ? (result?.id === id ? result.url : null) : publicUrl
  const unavailable = local ? result?.id === id && !result.url : !publicUrl
  useEffect(() => {
    if (unavailable || (src && failed === src)) {
      onUnavailable?.()
      return
    }
    // An interrupted fade can bring back a layer that has already loaded.
    const node = element.current
    if (onReady && node && (isVideo ? node.readyState >= 1 : node.complete && node.naturalWidth > 0)) onReady()
  }, [failed, isVideo, onReady, onUnavailable, src, unavailable])

  if (!src || failed === src) return <div className="dating-media-fallback" aria-label={'Ảnh hồ sơ của ' + name}>
    <Icon name="person" />
  </div>
  if (isVideo) return <video ref={element} src={src} controls preload="metadata" onLoadedMetadata={onReady}
    onError={() => setFailed(src)} aria-label={'Video của ' + name} />
  return <img ref={element} src={src} alt={'Ảnh của ' + name} referrerPolicy="no-referrer" onLoad={onReady} onError={() => setFailed(src)} />
}
