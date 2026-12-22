import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { resolveMediaUrl } from '../../services/mediaUrl.js'
import { characterCount, IMAGE_TYPES, MAX_POST_LENGTH, VISIBILITIES } from './postValidation.js'
import { retainedMedia, selectEditImages, validatePostEdit } from './postEditValidation.js'
import ImagePreview from './ImagePreview.jsx'
import MusicEditor from '../music/MusicEditor.jsx'

function SavedMedia({ media, removed, disabled, onToggle, index }) {
  const url = resolveMediaUrl(media.url, import.meta.env.VITE_API_BASE_URL || '/api')
  const [failed, setFailed] = useState(false)
  return <div className={`edit-saved-media${removed ? ' is-removed' : ''}`}>
    {url && !failed ? media.type === 'VIDEO'
      ? <video src={url} controls preload="metadata" aria-label={`Video hiện có ${index + 1}`} onError={() => setFailed(true)} />
      : <img src={url} alt={`Ảnh hiện có ${index + 1}`} onError={() => setFailed(true)} />
      : <span className="edit-media-fallback">Không tải được media</span>}
    <button type="button" disabled={disabled} onClick={onToggle}>{removed ? 'Giữ lại' : 'Gỡ khỏi bài'}</button>
    {removed && <span className="edit-removed-label">Sẽ gỡ khi lưu</span>}
  </div>
}

export default function PostEditDialog({ draft, busy, uncertain, error, onSave, onReload, onCancel }) {
  const values = useSyncExternalStore(draft.subscribe, draft.getSnapshot)
  const [validation, setValidation] = useState(null)
  const dialog = useRef(null)
  const input = useRef(null)
  const textarea = useRef(null)
  const lock = useRef(false)
  const id = useId()
  const count = characterCount(values.content)
  const mediaCount = retainedMedia(values).length + values.files.length
  const needsCheck = uncertain || values.needsCheck
  const blocked = busy || needsCheck
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    textarea.current?.focus()
    return () => element.close()
  }, [])

  async function save(event) {
    event.preventDefault()
    if (blocked || lock.current) return
    const problem = validatePostEdit(values)
    setValidation(problem)
    if (problem) { textarea.current?.focus(); return }
    lock.current = true
    try { await onSave(values) } finally { lock.current = false }
  }
  function selectImages(event) {
    const result = selectEditImages(values, Array.from(event.target.files || []))
    event.target.value = ''
    setValidation(result.error)
    if (!result.error) draft.set({ files: result.files })
  }
  async function reload() {
    if (busy || lock.current) return
    lock.current = true
    try { if (await onReload()) setValidation(null) } finally { lock.current = false }
  }
  return <dialog ref={dialog} className="post-edit-dialog" aria-labelledby={`${id}-title`} onCancel={event => { event.preventDefault(); if (!busy) onCancel() }}>
    <form onSubmit={save} noValidate aria-busy={busy}>
      <header className="post-dialog-heading"><div><p className="eyebrow">CÂU CHUYỆN CỦA BẠN</p><h2 id={`${id}-title`}>Chỉnh sửa bài viết</h2></div><button type="button" className="post-menu-toggle" aria-label="Hủy chỉnh sửa" disabled={busy} onClick={onCancel}><Icon name="close" /></button></header>
      <label className="edit-content-label" htmlFor={`${id}-content`}>Nội dung bài viết</label>
      <textarea ref={textarea} id={`${id}-content`} value={values.content} readOnly={blocked} onChange={event => draft.set({ content: event.target.value })} aria-invalid={count > MAX_POST_LENGTH || Boolean(validation)} aria-describedby={`${id}-count`} />
      <div className="composer-options"><label htmlFor={`${id}-visibility`}>Ai có thể xem?</label><select id={`${id}-visibility`} value={values.visibility} disabled={blocked} onChange={event => draft.set({ visibility: event.target.value })}>{Object.entries(VISIBILITIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><span id={`${id}-count`} className={count > MAX_POST_LENGTH ? 'over-limit' : ''}>{count.toLocaleString('vi-VN')} / 10.000</span></div>
      {values.existingMedia.length > 0 && <><h3>Ảnh/video hiện có</h3><div className="edit-media-grid">{values.existingMedia.map((media, index) => <SavedMedia key={media.media_id} media={media} index={index} removed={values.removedIds.includes(media.media_id)} disabled={blocked} onToggle={() => draft.set({ removedIds: values.removedIds.includes(media.media_id) ? values.removedIds.filter(id => id !== media.media_id) : [...values.removedIds, media.media_id] })} />)}</div></>}
      {values.files.length > 0 && <><h3>Ảnh mới</h3><div className="edit-media-grid">{values.files.map((file, index) => <ImagePreview key={`${file.name}-${file.lastModified}-${file.size}-${file.type}`} file={file} index={index} disabled={blocked} onRemove={() => draft.set({ files: values.files.filter((_, i) => i !== index) })} />)}</div></>}
      <div className="edit-image-tools"><input ref={input} className="sr-only" type="file" multiple accept={IMAGE_TYPES.join(',')} aria-label="Chọn ảnh mới cho bài viết" disabled={blocked || mediaCount >= 10} onChange={selectImages} /><Button variant="secondary" disabled={blocked || mediaCount >= 10} onClick={() => input.current.click()}><Icon name="image" size={18} />Thêm ảnh</Button><span>{mediaCount}/10 ảnh/video · 10 MB/ảnh mới</span></div>
      <MusicEditor value={values.music} onChange={music => draft.set({ music })} disabled={blocked} />
      {validation && <div className="feed-error" role="alert">{validation}</div>}
      {error && <div className="feed-error" role="alert">{error.message}</div>}
      {needsCheck && !busy && <div className="feed-error" role="alert"><p>Chưa rõ bài viết đã được lưu hay chưa. Tải bản đã lưu sẽ thay nội dung đang sửa và bỏ các ảnh mới chưa xác nhận, giúp tránh gửi ảnh trùng.</p><Button variant="secondary" disabled={busy} onClick={reload}>Tải bản đã lưu</Button></div>}
      <footer className="post-dialog-footer"><Button variant="secondary" disabled={busy} onClick={onCancel}>Hủy</Button><Button variant="dark" type="submit" disabled={blocked}>{busy ? 'Đang xử lý…' : 'Lưu thay đổi'}</Button></footer>
    </form>
  </dialog>
}
