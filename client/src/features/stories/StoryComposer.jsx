import { useEffect, useId, useRef, useState } from 'react'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import StoryDialog from './StoryDialog.jsx'
import MusicEditor from '../music/MusicEditor.jsx'
import { validateMusic } from '../music/music.js'

const formats = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'video/mp4']
const maxSize = 10 * 1024 * 1024

function StoryPreview({ file }) {
  const media = useRef(null)
  useEffect(() => {
    const element = media.current
    const url = URL.createObjectURL(file)
    element.src = url
    return () => {
      element.removeAttribute('src')
      URL.revokeObjectURL(url)
    }
  }, [file])
  return file.type === 'video/mp4'
    ? <video ref={media} controls playsInline preload="metadata" aria-label="Xem trước video" />
    : <img ref={media} alt="Ảnh tin xem trước" />
}

export default function StoryComposer({ service, triggerRef, onClose, onCreated, onUncertain }) {
  const inputId = useId()
  const [file, setFile] = useState(null)
  const [caption, setCaption] = useState('')
  const [music, setMusic] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submitRequest = useRef(null)
  useEffect(() => () => submitRequest.current?.abort(), [])

  function choose(event) {
    const picked = event.target.files?.[0]
    if (!picked) return
    if (!formats.includes(picked.type) || picked.size > maxSize || !picked.size) {
      setFile(null)
      setError('Chọn ảnh JPG, PNG, WebP, GIF hoặc video MP4, tối đa 10 MB.')
      event.target.value = ''
      return
    }
    setError('')
    setFile(picked)
  }

  async function submit(event) {
    event.preventDefault()
    if (submitRequest.current) return
    if (!file) { setError('Hãy chọn một ảnh hoặc video.'); return }
    if (validateMusic(music)) { setError(validateMusic(music)); return }
    const controller = new AbortController()
    submitRequest.current = controller
    setBusy(true)
    setError('')
    try {
      const story = await service.create(file, caption, controller.signal, music)
      if (!controller.signal.aborted) onCreated(story)
    } catch (failure) {
      if (controller.signal.aborted) return
      if (!failure.status || failure.status >= 500) {
        onUncertain()
        setError('Chưa xác nhận được kết quả. Hãy kiểm tra tin của bạn trước khi đăng lại.')
      } else {
        setError(failure.status === 413 ? 'Tệp vượt quá 10 MB.' : failure.message)
      }
    } finally {
      submitRequest.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return <StoryDialog title="Đăng tin" triggerRef={triggerRef} onClose={onClose} busy={busy}>
    <form onSubmit={submit} className="story-composer" aria-busy={busy}>
      <p className="story-muted"><Icon name="people" size={17} />Bạn bè có thể xem tin trong 24 giờ.</p>
      <label htmlFor={`${inputId}-media`} className="story-field">Ảnh hoặc video</label>
      <input id={`${inputId}-media`} type="file" accept={formats.join(',')} onChange={choose} disabled={busy}
        aria-describedby={`${inputId}-file-hint`} />
      <p id={`${inputId}-file-hint`} className="story-muted">Ảnh JPG, PNG, WebP, GIF hoặc video MP4 · Tối đa 10 MB</p>
      {file && <div className="story-preview"><StoryPreview file={file} /></div>}
      <label htmlFor={`${inputId}-caption`} className="story-field">Chú thích</label>
      <textarea id={`${inputId}-caption`} placeholder="Thêm vài lời nếu bạn muốn…" rows={3} maxLength={500}
        value={caption} onChange={event => setCaption(event.target.value)} readOnly={busy} />
      <MusicEditor value={music} onChange={setMusic} disabled={busy} />
      {music && file?.type === 'video/mp4' && <p className="story-muted">Video sẽ dùng nhạc đã chọn và tắt âm thanh gốc. Đoạn nhạc được lặp nếu video dài hơn.</p>}
      {error && <p className="story-error" role="alert">{error}</p>}
      <div className="story-dialog-actions">
        <Button variant="dark" type="submit" disabled={busy}>{busy ? 'Đang đăng…' : 'Đăng tin'}</Button>
      </div>
    </form>
  </StoryDialog>
}
