import { useId, useRef, useState, useSyncExternalStore } from 'react'
import Avatar from '../../components/ui/Avatar.jsx'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { addImages, characterCount, IMAGE_TYPES, MAX_IMAGES, MAX_POST_LENGTH, validatePost, VISIBILITIES } from './postValidation.js'
import ImagePreview from './ImagePreview.jsx'
import MusicEditor from '../music/MusicEditor.jsx'

export default function PostComposer({ draft, store, user, textarea }) {
  const values = useSyncExternalStore(draft.subscribe, draft.getSnapshot)
  const [editing, setEditing] = useState(false)
  const [inputError, setInputError] = useState(null)
  const [checkStatus, setCheckStatus] = useState('idle')
  const input = useRef(null)
  const id = useId()
  const count = characterCount(values.content)
  const { sending, needsCheck, checked, publicationError } = values
  const blocked = sending || needsCheck
  const error = inputError || (publicationError && (publicationError.message || 'Chưa đăng được bài viết. Vui lòng thử lại.'))
  const expanded = editing || blocked || Boolean(error || values.music || values.content || values.files.length || values.visibility !== 'PUBLIC')
  const imageLabel = values.files.length ? `Thêm ảnh (${values.files.length}/${MAX_IMAGES})` : 'Thêm ảnh'

  function selectImages(event) {
    const result = addImages(values.files, Array.from(event.target.files || []))
    event.currentTarget.value = '' // Re-selecting a previously removed file must fire change.
    setInputError(result.error)
    if (!result.error) draft.set({ files: result.files })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (blocked) return
    const validation = validatePost(values)
    setInputError(validation)
    if (validation) { textarea.current?.focus(); return }
    setEditing(false)
    try { await store.createPost(values) } catch { /* The shared draft exposes the failure on either page. */ }
  }

  async function checkPublication() {
    setCheckStatus('loading')
    try {
      if (await store.refresh()) {
        draft.markChecked()
        setCheckStatus('idle')
      } else setCheckStatus('failed')
    } catch { setCheckStatus('failed') }
  }

  return <section className="post-composer" aria-label="Viết bài">
    <form onSubmit={handleSubmit} noValidate aria-busy={sending}>
      <div className="composer-entry">
        <Avatar url={user.avatar_url} name={user.full_name} />
        <label className="sr-only" htmlFor={`${id}-content`}>Nội dung bài viết</label>
        <textarea
          id={`${id}-content`}
          ref={textarea}
          rows={expanded ? 3 : 1}
          value={values.content}
          onFocus={() => setEditing(true)}
          onChange={event => { setInputError(null); draft.set({ content: event.target.value }) }}
          placeholder="Viết gì hôm nay?"
          readOnly={blocked}
          aria-invalid={count > MAX_POST_LENGTH}
          aria-describedby={expanded ? `${id}-count${error ? ` ${id}-error` : ''}` : undefined}
        />
        <input ref={input} type="file" hidden multiple accept={IMAGE_TYPES.join(',')} onChange={selectImages} disabled={blocked || values.files.length >= MAX_IMAGES} />
        <Button className="composer-add-image" variant="secondary" aria-label={imageLabel} title={imageLabel} onClick={() => input.current.click()} disabled={blocked || values.files.length >= MAX_IMAGES}>
          <Icon name="image" size={20} /><span>{imageLabel}</span>
        </Button>
      </div>
      <MusicEditor value={values.music} onChange={music => draft.set({ music })} disabled={blocked} />
      {expanded && <div className="composer-details">
        <div className="composer-hints">
          <span>Tối đa 10 ảnh · 10 MB/ảnh</span>
          <span id={`${id}-count`} className={count > MAX_POST_LENGTH ? 'over-limit' : ''}>{count.toLocaleString('vi-VN')} / 10.000</span>
        </div>
        {values.files.length > 0 && <div className="composer-previews">{values.files.map((file, index) => <ImagePreview key={`${file.name}-${file.lastModified}-${file.size}-${file.type}`} file={file} index={index} disabled={blocked} onRemove={() => draft.set({ files: values.files.filter((_, i) => i !== index) })} />)}</div>}
        {error && <div className="feed-error" id={`${id}-error`} role="alert">
          <p>{error}</p>
          {needsCheck && <>
            <p>{checked ? 'Danh sách đã tải lại. Bạn có thấy bài vừa gửi trong danh sách không?' : 'Máy chủ có thể đã nhận bài. Hãy tải lại danh sách để kiểm tra trước khi gửi lại.'}</p>
            {checked ? <div className="composer-recovery-actions">
              <Button variant="secondary" onClick={draft.discardChecked}>Đã thấy bài · Xóa nháp</Button>
              <Button variant="secondary" onClick={draft.allowRetry}>Chưa thấy bài · Cho gửi lại</Button>
            </div> : <>
              {checkStatus === 'failed' && <p>Chưa tải lại được danh sách. Vui lòng thử lại.</p>}
              <Button variant="secondary" disabled={checkStatus === 'loading'} onClick={checkPublication}>{checkStatus === 'loading' ? 'Đang kiểm tra…' : 'Kiểm tra bài đã đăng'}</Button>
            </>}
          </>}
        </div>}
        <div className="composer-actions">
          <div className="composer-visibility">
            <label htmlFor={`${id}-visibility`}>Ai có thể xem?</label>
            <select id={`${id}-visibility`} value={values.visibility} disabled={blocked} onChange={event => draft.set({ visibility: event.target.value })}>
              {Object.entries(VISIBILITIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </div>
          <Button type="submit" disabled={blocked}>{sending ? 'Đang đăng…' : 'Đăng bài'}<Icon name="arrow" size={17} /></Button>
        </div>
      </div>}
    </form>
  </section>
}
