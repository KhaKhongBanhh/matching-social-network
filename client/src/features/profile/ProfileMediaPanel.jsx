import { useEffect, useId, useRef, useState } from 'react'
import Avatar from '../../components/ui/Avatar.jsx'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { resolveMediaUrl } from '../../services/mediaUrl.js'
import { MEDIA_KINDS, PROFILE_IMAGE_TYPES, validateProfileImage } from './profileMediaValidation.js'
import './profile-media.css'

function Cover({ url, name }) {
  const [failed, setFailed] = useState(null)
  const src = resolveMediaUrl(url, import.meta.env.VITE_API_BASE_URL || '/api')
  return src && failed !== src ? <img className="profile-cover-image" src={src} alt={`Ảnh bìa của ${name}`} onError={() => setFailed(src)} />
    : <div className="profile-cover-placeholder"><Icon name="image" size={36} /><span>Ảnh bìa của bạn</span></div>
}

function SelectedImage({ file, kind, onReady, onFailed }) {
  const element = useRef(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    element.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  return <img ref={element} alt={`Xem trước ${MEDIA_KINDS[kind]} mới: ${file.name}`} onLoad={() => onReady(file)} onError={() => onFailed(file)} />
}

function PhotoDialog({ kind, removing, user, draft, values, state, store, onCancel, onDone }) {
  const dialog = useRef(null), input = useRef(null), lock = useRef(false), initialFocus = useRef(null)
  const id = useId()
  const [validation, setValidation] = useState(null)
  const [ready, setReady] = useState(null), [failed, setFailed] = useState(null)
  const value = values[kind], file = value.file
  const blocked = state.busy || value.needsCheck
  const name = MEDIA_KINDS[kind]
  useEffect(() => { const element = dialog.current; element.showModal(); initialFocus.current?.focus(); return () => element.close() }, [])
  function select(event) {
    const selected = Array.from(event.target.files || []); event.target.value = ''
    if (!selected.length) return
    const problem = selected.length !== 1 ? 'Mỗi lần chỉ chọn một ảnh.' : validateProfileImage(selected[0])
    setValidation(problem)
    if (!problem) { draft.select(kind, selected[0]); store.clearError() }
  }
  async function submit() {
    if (blocked || lock.current || (!removing && (!file || ready !== file || failed === file))) return
    lock.current = true
    try { await (removing ? store.remove(kind) : store.upload(kind)); onDone() }
    catch { /* Store retains file and reports the failure. */ }
    finally { lock.current = false }
  }
  async function check() {
    if (state.busy || lock.current) return
    lock.current = true
    try { await store.check(kind); setValidation(null) } catch { /* Keep draft and warning. */ }
    finally { lock.current = false }
  }
  return <dialog ref={dialog} className="profile-photo-dialog" aria-labelledby={`${id}-title`} onCancel={event => { event.preventDefault(); if (!state.busy) onCancel() }}>
    <header><h2 id={`${id}-title`}>{removing ? 'Gỡ' : 'Đổi'} {name}</h2><button type="button" className="photo-close" aria-label={`Đóng chỉnh sửa ${name}`} disabled={state.busy} onClick={onCancel}><Icon name="close" /></button></header>
    {removing ? <p className="photo-dialog-description">Bạn muốn gỡ {name} hiện tại? Bạn có thể chọn ảnh khác sau khi gỡ.</p> : <>
      <div className={`profile-photo-preview is-${kind}`}>{file ? <SelectedImage file={file} kind={kind} onReady={setReady} onFailed={setFailed} /> : kind === 'avatar' ? <Avatar url={user.avatar_url} name={user.full_name} /> : <Cover url={user.cover_url} name={user.full_name} />}</div>
      <input ref={input} className="sr-only" type="file" accept={PROFILE_IMAGE_TYPES.join(',')} aria-label={`Chọn ${name} mới`} disabled={blocked} onChange={select} />
      <Button ref={initialFocus} variant="secondary" disabled={blocked} onClick={() => input.current.click()}><Icon name="image" size={18} />Chọn ảnh</Button>
      <p className="photo-file-hint">JPEG, PNG, WebP · tối đa 5 MB. Ảnh được lấy phần giữa khi lưu.</p>
      <p className="photo-file-hint">Avatar và ảnh bìa được hiển thị công khai.</p>
    </>}
    {validation && <p className="profile-feedback is-error" role="alert">{validation}</p>}
    {!removing && file && failed === file && <p className="profile-feedback is-error" role="alert">Không đọc được ảnh đã chọn. Hãy chọn ảnh hợp lệ khác.</p>}
    {state.error && state.kind === kind && <p className="profile-feedback is-error" role="alert">{state.error.message}</p>}
    {value.needsCheck && !state.busy && <div className="profile-feedback is-error" role="alert"><p>Chưa rõ thao tác đã lưu hay chưa. Tải ảnh đã lưu sẽ bỏ ảnh đang chọn và kiểm tra lại từ máy chủ.</p><Button variant="secondary" onClick={check}>Tải ảnh đã lưu</Button></div>}
    <footer><Button ref={removing ? initialFocus : undefined} variant="secondary" disabled={state.busy} onClick={onCancel}>{removing ? 'Giữ lại' : 'Hủy'}</Button><Button variant="dark" disabled={blocked || (!removing && (!file || ready !== file || failed === file))} onClick={submit}>{state.busy ? 'Đang xử lý…' : removing ? `Gỡ ${name}` : 'Lưu ảnh'}</Button></footer>
  </dialog>
}

export default function ProfileMediaPanel({ user, username, draft, values, store, state, disabled }) {
  const [editing, setEditing] = useState(null)
  const opener = useRef(null), wasOpen = useRef(false)
  useEffect(() => {
    if (!editing && wasOpen.current) opener.current?.focus()
    wasOpen.current = Boolean(editing)
  }, [editing])
  function open(event, kind, removing = false) { opener.current = event.currentTarget; store.clearError(); setEditing({ kind, removing }) }
  function cancel() { draft.cancel(editing.kind); store.clearError(); setEditing(null) }
  const busy = disabled || state.busy
  return <>
    <div className="profile-cover"><Cover url={user.cover_url} name={user.full_name} /><div className="profile-cover-tools"><Button variant="secondary" disabled={busy} onClick={event => open(event, 'cover')}>Đổi ảnh bìa</Button>{user.cover_url && <Button variant="secondary" disabled={busy || values.cover.needsCheck} onClick={event => open(event, 'cover', true)}>Gỡ ảnh bìa</Button>}</div></div>
    <div className="my-profile-heading profile-photo-heading"><Avatar url={user.avatar_url} name={user.full_name} /><div className="profile-photo-name"><h2>{user.full_name}</h2><p>@{username}</p><div className="profile-avatar-tools"><button type="button" disabled={busy} onClick={event => open(event, 'avatar')}>Đổi avatar</button>{user.avatar_url && <button type="button" disabled={busy || values.avatar.needsCheck} onClick={event => open(event, 'avatar', true)}>Gỡ avatar</button>}</div></div></div>
    {state.notice && <p className="profile-feedback" role="status">{state.notice}</p>}
    {!editing && state.error && <p className="profile-feedback is-error" role="alert">{state.error.message}</p>}
    {!editing && Object.keys(MEDIA_KINDS).filter(kind => values[kind].needsCheck).map(kind => <div key={kind} className="profile-feedback is-error" role="alert"><p>Thay đổi {MEDIA_KINDS[kind]} trước đó chưa được xác nhận.</p><Button variant="secondary" disabled={busy} onClick={() => { void store.check(kind).catch(() => {}) }}>Kiểm tra {MEDIA_KINDS[kind]}</Button></div>)}
    {editing && <PhotoDialog {...editing} user={user} draft={draft} values={values} state={state} store={store} onCancel={cancel} onDone={() => setEditing(null)} />}
  </>
}
