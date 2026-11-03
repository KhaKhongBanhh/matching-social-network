import { useEffect, useId, useRef, useState } from 'react'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { DETAIL_FIELDS, DETAIL_TEXT, detailChanges, normalizeInterest, validateDetails } from './profileDetailsValidation.js'
import './profile-details.css'

function DetailsEditor({ draft, values, store, state, onCancel }) {
  const id = useId(), form = useRef(null), errorBox = useRef(null), submitting = useRef(false), alive = useRef(false)
  const [interestError, setInterestError] = useState(null)
  const blocked = state.busy || values.needsCheck
  const dirty = Object.keys(detailChanges(values.values, values.baseline)).length > 0
  useEffect(() => {
    alive.current = true; form.current?.elements.namedItem('education')?.focus()
    return () => { alive.current = false }
  }, [])
  function fieldProps(field) {
    return { id: `${id}-${field}`, name: field, value: values.values[field], disabled: blocked,
      onChange: event => draft.edit(field, event.target.value), 'aria-invalid': Boolean(state.fieldErrors[field]),
      'aria-describedby': `${id}-${field}-hint${state.fieldErrors[field] ? ` ${id}-${field}-error` : ''}` }
  }
  function addInterest() {
    if (blocked) return
    const item = normalizeInterest(values.interestInput)
    const error = validateDetails({ interests: [...values.values.interests, item] }).interests
    setInterestError(error || null)
    if (!error) { draft.edit('interests', [...values.values.interests, item]); draft.set({ interestInput: '' }); store.clearError() }
    form.current?.elements.namedItem('interests')?.focus()
  }
  async function submit(event) {
    event.preventDefault()
    if (blocked || submitting.current || !dirty || values.interestInput.trim()) return
    submitting.current = true
    try { await store.save() }
    catch {
      if (alive.current) {
        const first = DETAIL_FIELDS.find(field => store.getSnapshot().fieldErrors[field])
        if (first) form.current?.elements.namedItem(first)?.focus()
        else errorBox.current?.focus()
      }
    } finally { submitting.current = false }
  }
  const interestsError = interestError || state.fieldErrors.interests
  return <form ref={form} className="profile-details-editor" onSubmit={submit} noValidate aria-label="Chỉnh sửa thông tin thêm" aria-busy={state.busy}>
    <div className="profile-form-grid">
      {['education', 'work', 'relationship_status', 'phone_number'].map(field => {
        const { label, max } = DETAIL_TEXT[field]
        return <div className="profile-form-field" key={field}>
          <label htmlFor={`${id}-${field}`}>{label}</label>
          {['education', 'work'].includes(field) ? <textarea {...fieldProps(field)} rows={3} /> : <input {...fieldProps(field)} type={field === 'phone_number' ? 'tel' : 'text'} autoComplete={field === 'phone_number' ? 'tel' : 'off'} />}
          {state.fieldErrors[field] && <p className="field-error" id={`${id}-${field}-error`}>{state.fieldErrors[field]}</p>}
          <small id={`${id}-${field}-hint`} className={Array.from(values.values[field].trim()).length > max ? 'over-limit' : ''}>{Array.from(values.values[field].trim()).length}/{max} ký tự · không bắt buộc</small>
        </div>
      })}
      <div className="profile-form-field profile-field-wide">
        <label htmlFor={`${id}-interests`}>Sở thích</label>
        <div className="interest-entry"><input id={`${id}-interests`} name="interests" value={values.interestInput} disabled={blocked}
          placeholder="Ví dụ: Âm nhạc, đọc sách…" aria-invalid={Boolean(interestsError)} aria-describedby={`${id}-interests-hint${interestsError ? ` ${id}-interests-error` : ''}`}
          onChange={event => { draft.set({ interestInput: event.target.value }); setInterestError(null) }}
          onKeyDown={event => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); addInterest() } }} />
          <Button variant="secondary" disabled={blocked || !values.interestInput.trim()} onClick={addInterest}>Thêm</Button></div>
        <small id={`${id}-interests-hint`}>{values.values.interests.length}/10 sở thích · tối đa 40 ký tự/mục. Nhấn Thêm hoặc Enter để đưa vào danh sách.</small>
        {interestsError && <p className="field-error" role="alert" id={`${id}-interests-error`}>{interestsError}</p>}
        <ul className="editable-interests" aria-label="Sở thích đang chọn">{values.values.interests.map((interest, index) => <li key={`${index}-${interest}`}><span>{interest}</span><button type="button" disabled={blocked} aria-label={`Gỡ sở thích ${interest}`} onClick={() => { draft.edit('interests', values.values.interests.filter((_, i) => i !== index)); setInterestError(null); store.clearError() }}><Icon name="close" size={14} /></button></li>)}</ul>
      </div>
    </div>
    <p className="profile-form-hint">Bạn có thể để trống các mục và gỡ hết sở thích.</p>
    {values.interestInput.trim() && <p className="profile-form-hint" role="status">Hãy nhấn Thêm hoặc xóa nội dung ô sở thích trước khi lưu.</p>}
    {state.error && <div ref={errorBox} className="profile-feedback is-error" role="alert" tabIndex={-1}>{Object.keys(state.fieldErrors).length ? 'Vui lòng kiểm tra các mục được đánh dấu.' : state.error.message}</div>}
    {values.needsCheck && !state.busy && <div className="profile-feedback is-error" role="alert"><p>Chưa rõ thay đổi đã được lưu hay chưa. Tải bản đã lưu sẽ thay nội dung đang sửa bằng thông tin từ máy chủ.</p><Button variant="secondary" onClick={() => { void store.reload().catch(() => {}) }}>Tải bản đã lưu</Button></div>}
    <div className="profile-editor-footer"><Button variant="secondary" disabled={state.busy} onClick={onCancel}>Hủy</Button><Button type="submit" variant="dark" disabled={blocked || !dirty || Boolean(values.interestInput.trim())}>{state.busy ? 'Đang xử lý…' : 'Lưu thông tin thêm'}</Button></div>
  </form>
}

export default function ProfileDetailsPanel({ profile, draft, values, store, state, disabled }) {
  const editButton = useRef(null), wasEditing = useRef(false)
  useEffect(() => {
    if (wasEditing.current && !values.editing) editButton.current?.focus()
    wasEditing.current = values.editing
  }, [values.editing])
  return <section className="my-profile-card profile-details-card" aria-label="Thông tin thêm">
    <div className="profile-details-heading"><div><h2>Thông tin thêm</h2><p>Những điều làm nên bạn và điều bạn yêu thích.</p></div>{!values.editing && <Button ref={editButton} variant="secondary" disabled={disabled || state.busy || !profile} onClick={() => { store.clearError(); draft.begin(profile) }}>Chỉnh sửa thông tin thêm</Button>}</div>
    {state.notice && <p className="profile-feedback" role="status">{state.notice}</p>}
    {values.editing ? <DetailsEditor draft={draft} values={values} state={state} store={store} onCancel={() => { draft.cancel(profile); store.clearError() }} /> : <>
      {!profile ? <p className="page-description">Tài khoản này chưa có hồ sơ mở rộng để chỉnh sửa.</p> : <>
        <dl className="profile-fields profile-detail-fields">{['education', 'work', 'relationship_status', 'phone_number'].map(field => <div key={field}><dt>{DETAIL_TEXT[field].label}</dt><dd>{profile[field] || 'Chưa cung cấp'}</dd></div>)}</dl>
        <div className="profile-interests"><h3>Sở thích</h3>{profile.interests?.length ? <ul>{profile.interests.map((interest, index) => <li key={`${index}-${interest}`}>{interest}</li>)}</ul> : <p className="profile-no-interests">Chưa cung cấp</p>}</div>
      </>}
      {state.error && <p className="profile-feedback is-error" role="alert">{state.error.message}</p>}
      {values.needsCheck && <div className="profile-feedback is-error" role="alert"><p>Thay đổi thông tin thêm trước đó chưa được xác nhận. Hãy kiểm tra bản đã lưu trước khi gửi tiếp.</p><Button variant="secondary" disabled={disabled || state.busy} onClick={() => { void store.reload().catch(() => {}) }}>Kiểm tra thông tin thêm</Button></div>}
    </>}
  </section>
}
