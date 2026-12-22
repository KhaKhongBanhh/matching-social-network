import { useEffect, useRef, useState } from 'react'
import Button from '../../components/ui/Button.jsx'

export function SelectedAttachment({ file }) {
  const image = useRef(null)
  useEffect(() => {
    if (!image.current) return
    const preview = URL.createObjectURL(file)
    image.current.src = preview
    return () => URL.revokeObjectURL(preview)
  }, [file])
  return <span className="selected-file">{file.type.startsWith('image/') && <img ref={image} alt="Ảnh đã chọn" />}<span>{file.name} · {(file.size / 1024).toFixed(1)} KiB</span></span>
}

export default function MessageAttachment({ file, service, conversationId }) {
  const [state, setState] = useState({ url: null, error: false, loading: true })
  const [attempt, setAttempt] = useState(0)
  const container = useRef(null)
  const isVideo = ['video/mp4', 'video/webm'].includes(file.mime_type)
  const isImage = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.mime_type)
  useEffect(() => {
    const controller = new AbortController()
    let url
    const load = () => service.attachment(conversationId, file.attachment_id, controller.signal).then(blob => {
      if (controller.signal.aborted) return
      url = URL.createObjectURL(new Blob([blob], { type: isImage || isVideo ? file.mime_type : 'application/octet-stream' }))
      setState({ url, error: false, loading: false })
    }).catch(() => { if (!controller.signal.aborted) setState({ url: null, error: true, loading: false }) })
    let observer
    if (attempt > 0) load()
    else if (isImage) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) { observer.disconnect(); load() }
      })
      observer.observe(container.current)
    }
    return () => { observer?.disconnect(); controller.abort(); if (url) URL.revokeObjectURL(url) }
  }, [service, conversationId, file.attachment_id, file.mime_type, isImage, isVideo, attempt])
  return <div className={`message-attachment${isImage ? ' message-attachment--image' : ''}`} ref={container}>
    {!isImage && attempt === 0 && <Button variant="secondary" onClick={() => setAttempt(1)}>Mở {file.file_name || 'tệp đính kèm'}</Button>}
    {state.loading && (isImage || attempt > 0) && <span role="status">Đang tải tệp…</span>}
    {state.error && <span role="alert">Tệp không khả dụng hoặc chưa tải được. <Button variant="secondary" onClick={() => {
      setState({ url: null, error: false, loading: true }); setAttempt(value => value + 1)
    }}>Thử tải lại</Button></span>}
    {state.url && <>
      {isVideo && <video controls playsInline preload="metadata" style={{ maxWidth: '100%' }} src={state.url} />}
      {isImage && <img src={state.url} alt={file.file_name || 'Ảnh đính kèm'} />}
      <a href={state.url} download={file.file_name || 'tep-dinh-kem'}>Tải {file.file_name || 'tệp đính kèm'}</a>
    </>}
    <small>{(Number(file.file_size || 0) / 1024).toFixed(1)} KiB</small>
  </div>
}
