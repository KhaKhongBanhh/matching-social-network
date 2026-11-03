import { useEffect, useId, useRef } from 'react'
import Button from '../../components/ui/Button.jsx'
import { GENDERS, PROFILE_FIELDS, profileChanges } from './profileValidation.js'

export default function ProfileEditor({ draft, values, state, store, onCancel }) {
  const id = useId()
  const form = useRef(null)
  const errorBox = useRef(null)
  const alive = useRef(false)
  const submitting = useRef(false)
  const blocked = state.busy || values.needsCheck
  const dirty = Object.keys(profileChanges(values.values, values.baseline)).length > 0
  useEffect(() => {
    alive.current = true
    form.current?.elements.namedItem('full_name')?.focus()
    return () => { alive.current = false }
  }, [])
  function props(field) {
    return { id: `${id}-${field}`, name: field, value: values.values[field], disabled: blocked,
      onChange: event => draft.edit(field, event.target.value), 'aria-invalid': Boolean(state.fieldErrors[field]),
      'aria-describedby': state.fieldErrors[field] ? `${id}-${field}-error` : undefined }
  }
  function error(field) {
    return state.fieldErrors[field] && <p className="field-error" id={`${id}-${field}-error`}>{state.fieldErrors[field]}</p>
  }
  async function submit(event) {
    event.preventDefault()
    if (blocked || submitting.current || !dirty) return
    submitting.current = true
    try { await store.save() }
    catch {
      if (alive.current) {
        const first = PROFILE_FIELDS.find(field => store.getSnapshot().fieldErrors[field])
        if (first) form.current?.elements.namedItem(first)?.focus()
        else errorBox.current?.focus()
      }
    } finally { submitting.current = false }
  }
  async function reload() {
    if (state.busy || submitting.current) return
    submitting.current = true
    try { await store.reload() } catch { /* Store keeps error and draft. */ }
    finally { submitting.current = false }
  }
  return <form ref={form} className="profile-editor" onSubmit={submit} noValidate aria-label="Chỉnh sửa hồ sơ" aria-busy={state.busy}>
    <div className="profile-editor-heading"><h2>Thông tin cơ bản</h2><p>Một vài điều để mọi người hiểu bạn hơn.</p></div>
    <div className="profile-form-grid">
      <div className="profile-form-field profile-field-wide"><label htmlFor={`${id}-full_name`}>Họ và tên <span aria-hidden="true">*</span></label><input {...props('full_name')} autoComplete="name" required />{error('full_name')}<small>2–100 ký tự</small></div>
      <div className="profile-form-field profile-field-wide"><label htmlFor={`${id}-bio`}>Giới thiệu</label><textarea {...props('bio')} rows={4} placeholder="Bạn muốn kể điều gì về mình?" />{error('bio')}<small className={Array.from(values.values.bio.trim()).length > 500 ? 'over-limit' : ''}>{Array.from(values.values.bio.trim()).length}/500 ký tự</small></div>
      <div className="profile-form-field"><label htmlFor={`${id}-date_of_birth`}>Ngày sinh</label><input {...props('date_of_birth')} type="date" max={new Date().toISOString().slice(0, 10)} autoComplete="bday" />{error('date_of_birth')}</div>
      <div className="profile-form-field"><label htmlFor={`${id}-gender`}>Giới tính</label><select {...props('gender')}>{Object.entries(GENDERS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select>{error('gender')}</div>
      <div className="profile-form-field"><label htmlFor={`${id}-location`}>Nơi sống</label><input {...props('location')} autoComplete="address-level2" placeholder="Ví dụ: Đà Nẵng" />{error('location')}</div>
      <div className="profile-form-field"><label htmlFor={`${id}-website`}>Website</label><input {...props('website')} type="url" inputMode="url" autoComplete="url" placeholder="https://example.com" />{error('website')}</div>
    </div>
    <p className="profile-form-hint">Ngoài họ tên, bạn có thể để trống các mục còn lại.</p>
    {state.error && <div ref={errorBox} className="profile-feedback is-error" role="alert" tabIndex={-1}>{Object.keys(state.fieldErrors).length ? 'Vui lòng kiểm tra các mục được đánh dấu.' : state.error.message}</div>}
    {values.needsCheck && !state.busy && <div className="profile-feedback is-error" role="alert"><p>Chưa rõ thay đổi đã được lưu hay chưa. Tải bản đã lưu sẽ thay nội dung đang sửa bằng thông tin từ máy chủ.</p><Button variant="secondary" onClick={reload} disabled={state.busy}>Tải bản đã lưu</Button></div>}
    <div className="profile-editor-footer"><Button variant="secondary" disabled={state.busy} onClick={onCancel}>Hủy</Button><Button type="submit" variant="dark" disabled={blocked || !dirty}>{state.busy ? 'Đang xử lý…' : 'Lưu thay đổi'}</Button></div>
  </form>
}
