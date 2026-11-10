import { useEffect, useId, useMemo, useSyncExternalStore } from 'react'
import Button from '../../components/ui/Button.jsx'
import { createPreferenceService, NOTIFICATION_OPTIONS, PRIVACY_OPTIONS } from './preferenceService.js'
import { createPreferenceStore } from './preferenceStore.js'

export default function PreferencesPanel({ kind, request, reloadProfile, updatePrivacy }) {
  const id = useId(), privacy = kind === 'privacy'
  const store = useMemo(() => createPreferenceStore(createPreferenceService({ request, reloadProfile, updatePrivacy }, kind)), [request, reloadProfile, updatePrivacy, kind])
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  useEffect(() => { void store.start(); return () => store.dispose() }, [store])
  const dirty = state.values && Object.entries(state.values).some(([key, value]) => state.baseline[key] !== value)
  const disabled = state.busy || state.needsCheck
  return <section className="settings-card" aria-labelledby={id}>
    <div className="settings-card-heading">
      <h2 id={id}>{privacy ? 'Quyền riêng tư' : 'Thông báo'}</h2>
      <Button variant="secondary" disabled={state.busy} onClick={store.reload}>Đọc lại cấu hình</Button>
    </div>
    <p className="settings-muted">{privacy
      ? 'Chọn người được xem thông tin hồ sơ và danh sách bạn bè. Quyền xem bài viết được chọn riêng khi đăng bài.'
      : 'Chọn các nhóm thông báo bạn muốn nhận trong ứng dụng. Cài đặt áp dụng cho thông báo phát sinh sau khi lưu.'}</p>
    {state.busy && <p role="status">{state.baseline ? 'Đang xử lý…' : 'Đang tải cài đặt…'}</p>}
    {state.error && <p className="form-error" role="alert">{state.error.message}</p>}
    {state.notice && <p className="auth-notice" role="status">{state.notice}</p>}
    {state.needsCheck && <p className="auth-notice" role="alert">Chưa xác nhận được kết quả lưu. Hãy đọc lại cấu hình trước khi chỉnh tiếp.</p>}
    {state.values && <form onSubmit={event => { event.preventDefault(); void store.save() }} aria-busy={state.busy}>
      <fieldset className="settings-preferences" disabled={disabled}>
        <legend className="sr-only">{privacy ? 'Người xem hồ sơ' : 'Loại thông báo'}</legend>
        {(privacy ? PRIVACY_OPTIONS : NOTIFICATION_OPTIONS).map(option => <label key={option.value} className="settings-preference">
          <input type={privacy ? 'radio' : 'checkbox'} name={privacy ? 'privacy_level' : option.value}
            value={option.value} checked={privacy ? state.values.privacy_level === option.value : state.values[option.value]}
            onChange={event => store.edit(privacy ? 'privacy_level' : option.value, privacy ? option.value : event.target.checked)} />
          <span><strong>{option.label}</strong><span>{option.description}</span></span>
        </label>)}
      </fieldset>
      <Button variant="dark" type="submit" disabled={disabled || !dirty}>{state.busy ? 'Đang xử lý…' : 'Lưu cài đặt'}</Button>
    </form>}
  </section>
}
