import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import Avatar from '../../components/ui/Avatar.jsx'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { addImages, characterCount, IMAGE_TYPES, MAX_IMAGES, MAX_POST_LENGTH, validatePost, VISIBILITIES } from './postValidation.js'
import { uncertainWrite } from './feedStore.js'

function ImagePreview({ file, index, onRemove, disabled }) {
  const image = useRef(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    image.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  return <div className="composer-preview">
    <img ref={image} alt={`Ảnh đã chọn ${index + 1}: ${file.name}`} />
    <button type="button" aria-label={`Gỡ ảnh ${index + 1}: ${file.name}`} onClick={onRemove} disabled={disabled}><Icon name="close" size={16} /></button>
    <span>{index + 1}</span>
  </div>
}

export default function PostComposer({ draft, store, creating, user }) {
  const values = useSyncExternalStore(draft.subscribe, draft.getSnapshot)
  const [error, setError] = useState(null)
  const [uncertain, setUncertain] = useState(false)
  const input = useRef(null)
  const textarea = useRef(null)
  const alive = useRef(false)
  const lock = useRef(false)
  const id = useId()
  const count = characterCount(values.content)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])

  function selectImages(event) {
    const result = addImages(values.files, Array.from(event.target.files || []))
    input.current.value = '' // Re-selecting a previously removed file must fire change.
    setError(result.error)
    if (!result.error) draft.set({ files: result.files })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (creating || lock.current) return
    const validation = validatePost(values)
    setError(validation)
    setUncertain(false)
    if (validation) { textarea.current?.focus(); return }
    lock.current = true
    try {
      await store.createPost(values)
      draft.clear()
      if (input.current) input.current.value = ''
    } catch (failure) {
      if (alive.current && failure.name !== 'AbortError') {
        setError(failure.message || 'Chưa đăng được bài viết. Vui lòng thử lại.')
        setUncertain(uncertainWrite(failure))
      }
    } finally { lock.current = false }
  }

  return <section className="post-composer" aria-labelledby={`${id}-title`}>
    <div className="composer-heading"><Avatar url={user.avatar_url} name={user.full_name} /><div><h2 id={`${id}-title`}>Một điều bạn muốn kể?</h2><p>Chia sẻ một chút về ngày của bạn.</p></div></div>
    <form onSubmit={handleSubmit} noValidate aria-busy={creating}>
      <label className="sr-only" htmlFor={`${id}-content`}>Nội dung bài viết</label>
      <textarea id={`${id}-content`} ref={textarea} value={values.content} onChange={event => draft.set({ content: event.target.value })} placeholder="Hôm nay của bạn thế nào?" readOnly={creating} aria-invalid={count > MAX_POST_LENGTH} aria-describedby={`${id}-count${error ? ` ${id}-error` : ''}`} />
      <div className="composer-options"><label htmlFor={`${id}-visibility`}><Icon name="globe" size={16} />Ai có thể xem?</label><select id={`${id}-visibility`} value={values.visibility} disabled={creating} onChange={event => draft.set({ visibility: event.target.value })}>{Object.entries(VISIBILITIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><span id={`${id}-count`} className={count > MAX_POST_LENGTH ? 'over-limit' : ''}>{count.toLocaleString('vi-VN')} / 10.000</span></div>
      {values.files.length > 0 && <div className="composer-previews">{values.files.map((file, index) => <ImagePreview key={`${file.name}-${file.lastModified}-${file.size}-${file.type}`} file={file} index={index} disabled={creating} onRemove={() => draft.set({ files: values.files.filter((_, i) => i !== index) })} />)}</div>}
      {error && <div className="feed-error" id={`${id}-error`} role="alert"><p>{error}</p>{uncertain && <p>Máy chủ có thể đã nhận bài viết. Hãy kiểm tra bảng tin trước khi gửi lại để tránh trùng bài.</p>}{uncertain && <Button variant="secondary" onClick={() => store.refresh()}>Kiểm tra bảng tin</Button>}</div>}
      <div className="composer-actions"><div><input ref={input} type="file" id={`${id}-images`} className="sr-only" multiple accept={IMAGE_TYPES.join(',')} onChange={selectImages} disabled={creating || values.files.length >= MAX_IMAGES} /><Button variant="secondary" onClick={() => input.current.click()} disabled={creating || values.files.length >= MAX_IMAGES}><Icon name="image" size={19} />Thêm ảnh{values.files.length > 0 ? ` (${values.files.length}/10)` : ''}</Button><span className="composer-image-hint">Tối đa 10 ảnh · 10 MB/ảnh</span></div><Button type="submit" variant="dark" disabled={creating}>{creating ? 'Đang đăng…' : 'Đăng bài'}<Icon name="arrow" size={17} /></Button></div>
    </form>
  </section>
}
