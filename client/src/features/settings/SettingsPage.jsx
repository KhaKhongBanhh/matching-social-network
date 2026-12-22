import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { useAuth } from '../auth/useAuth.js'
import { createSettingsService, passwordChangeErrors } from './settingsService.js'
import './settings.css'
import AppearancePanel from './AppearancePanel.jsx'
import MatchingInterestsPanel from './MatchingInterestsPanel.jsx'
import MatchingPrivacyPanel from './MatchingPrivacyPanel.jsx'
import PreferencesPanel from './PreferencesPanel.jsx'

const blankPasswords = { current_password: '', new_password: '', confirm_password: '' }
const uncertain = error => !error.status || error.status >= 500 || error.code === 'INVALID_RESPONSE'
const tabIcons = { password: 'lock', sessions: 'globe', privacy: 'shield', notifications: 'bell', appearance: 'settings' }
const settingsTabs = [
  ['password', 'Đổi mật khẩu'],
  ['sessions', 'Thiết bị đăng nhập'],
  ['privacy', 'Quyền riêng tư'],
  ['notifications', 'Thông báo'],
  ['appearance', 'Giao diện'],
]

function PasswordForm({ service, logout }) {
  const id = useId(), form = useRef(null), job = useRef(null)
  const navigate = useNavigate()
  const [values, setValues] = useState(blankPasswords), [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false), [message, setMessage] = useState(''), [unknown, setUnknown] = useState(false)
  const [visible, setVisible] = useState(false)
  useEffect(() => () => job.current?.abort(), [])
  async function exit() {
    await logout()
    navigate('/login', { replace: true, state: { securityNotice: unknown
      ? 'Hãy thử đăng nhập bằng mật khẩu mới. Nếu cần, bạn có thể dùng Quên mật khẩu.'
      : 'Đã đổi mật khẩu và thu hồi các phiên cũ. Hãy đăng nhập lại.' } })
  }
  async function submit(event) {
    event.preventDefault()
    if (job.current || unknown) return
    const problems = passwordChangeErrors(values)
    setErrors(problems); setMessage('')
    const first = ['current_password', 'new_password', 'confirm_password'].find(key => problems[key])
    if (first) { form.current.elements.namedItem(first).focus(); return }
    const controller = new AbortController(); job.current = controller; setBusy(true)
    try {
      await service.changePassword(values, controller.signal)
      if (controller.signal.aborted) return
      setValues(blankPasswords)
      await exit()
    } catch (error) {
      if (controller.signal.aborted) return
      if (uncertain(error)) {
        setValues(blankPasswords); setUnknown(true)
        setMessage('Kết quả đổi mật khẩu chưa được xác nhận. Hãy đăng xuất rồi thử đăng nhập bằng mật khẩu mới.')
      } else {
        setMessage(error.message)
        const fields = {}
        for (const entry of Array.isArray(error.errors) ? error.errors : []) {
          if (Object.hasOwn(blankPasswords, entry.field)) fields[entry.field] = entry.message
        }
        if (error.message === 'Mật khẩu hiện tại không đúng') fields.current_password = error.message
        if (error.message === 'Mật khẩu mới phải khác mật khẩu hiện tại') fields.new_password = error.message
        setErrors(fields)
      }
    } finally {
      if (!controller.signal.aborted) { job.current = null; setBusy(false) }
    }
  }
  return <section className="settings-card" aria-labelledby={id}>
    <h2 id={id}>Đổi mật khẩu</h2>
    <p className="settings-muted">Sau khi đổi mật khẩu, bạn cần đăng nhập lại trên các thiết bị.</p>
    {message && <p className="form-error" role="alert">{message}</p>}
    {unknown ? <Button disabled={busy} onClick={exit}>Đăng xuất để kiểm tra</Button> : <form ref={form} noValidate onSubmit={submit} aria-busy={busy}>
      {[['current_password', 'Mật khẩu hiện tại'], ['new_password', 'Mật khẩu mới'], ['confirm_password', 'Nhập lại mật khẩu mới']].map(([key, label]) => <div className="form-field" key={key}>
        <label htmlFor={id + key}>{label}</label>
        <input id={id + key} name={key} value={values[key]} type={visible ? 'text' : 'password'} required readOnly={busy}
          autoComplete={key === 'current_password' ? 'current-password' : 'new-password'}
          aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? id + key + '-error' : undefined}
          onChange={event => { setValues(current => ({ ...current, [key]: event.target.value })); setErrors(current => ({ ...current, [key]: undefined })) }} />
        {errors[key] && <p className="field-error" id={id + key + '-error'}>{errors[key]}</p>}
      </div>)}
      <p className="settings-muted">Ít nhất 8 ký tự, có chữ hoa, chữ thường và số.</p>
      <label className="register-show-password"><input type="checkbox" checked={visible} onChange={event => setVisible(event.target.checked)} />Hiện mật khẩu</label>
      <Button variant="dark" type="submit" disabled={busy}>{busy ? 'Đang xử lý…' : 'Lưu mật khẩu mới'}</Button>
    </form>}
  </section>
}

function RevokeDialog({ target, busy, error, unknown, onCancel, onConfirm, onCheck }) {
  const dialog = useRef(null), cancel = useRef(null), id = useId()
  useEffect(() => { const node = dialog.current; node.showModal(); cancel.current?.focus(); return () => node.close() }, [])
  return <dialog className="settings-dialog" ref={dialog} aria-labelledby={id}
    onCancel={event => { event.preventDefault(); if (!busy) onCancel() }}>
    <h2 id={id}>{target === 'others' ? 'Đăng xuất tất cả phiên khác?' : 'Đăng xuất phiên này?'}</h2>
    <p>{target === 'others' ? 'Các thiết bị khác sẽ cần đăng nhập lại.' : target.device_info.browser + ' · ' + target.device_info.os}</p>
    {error && <p className="form-error" role="alert">{error}</p>}
    <footer><Button variant="secondary" disabled={busy} ref={cancel} onClick={onCancel}>Hủy</Button>
      <Button variant="dark" disabled={busy} onClick={unknown ? onCheck : onConfirm}>{busy ? 'Đang xử lý…' : unknown ? 'Kiểm tra lại danh sách' : 'Đăng xuất phiên'}</Button></footer>
  </dialog>
}

function Sessions({ service }) {
  const [view, setView] = useState({ rows: [], loading: true, error: '' })
  const [target, setTarget] = useState(null), [busy, setBusy] = useState(false)
  const [error, setError] = useState(''), [unknown, setUnknown] = useState(false), [notice, setNotice] = useState('')
  const read = useRef(null), write = useRef(null), opener = useRef(null), title = useRef(null)
  const wasOpen = useRef(false)
  useEffect(() => {
    if (!target && wasOpen.current) (opener.current?.isConnected ? opener.current : title.current)?.focus()
    wasOpen.current = Boolean(target)
  }, [target])
  const load = useCallback(() => {
    read.current?.abort()
    const controller = new AbortController(); read.current = controller
    return service.sessions(controller.signal).then(rows => {
      if (!controller.signal.aborted) setView({ rows, loading: false, error: '' })
    }).catch(problem => {
      if (!controller.signal.aborted) setView({ rows: [], loading: false, error: problem.message })
    }).finally(() => { if (read.current === controller) read.current = null })
  }, [service])
  useEffect(() => {
    void load()
    return () => { read.current?.abort(); write.current?.abort() }
  }, [load])
  function refresh() {
    setView({ rows: [], loading: true, error: '' })
    return load()
  }
  async function revoke() {
    if (write.current) return
    const controller = new AbortController(); write.current = controller; setBusy(true); setError('')
    try {
      await service.revoke(target, controller.signal)
      if (controller.signal.aborted) return
      setTarget(null); setNotice('Đã thu hồi phiên đăng nhập đã chọn.')
      await refresh()
    } catch (problem) {
      if (!controller.signal.aborted) {
        setUnknown(true)
        setView({ rows: [], loading: false, error: 'Hãy làm mới danh sách để kiểm tra các phiên hiện tại.' })
        setError(uncertain(problem) ? 'Chưa xác nhận được kết quả. Hãy tải lại danh sách trước khi thao tác tiếp.' : problem.message)
      }
    } finally { if (!controller.signal.aborted) { write.current = null; setBusy(false) } }
  }
  function confirm(value, event) {
    opener.current = event.currentTarget; setError(''); setUnknown(false); setNotice(''); setTarget(value)
  }
  const hasCurrent = view.rows.some(row => row.is_current)
  return <section className="settings-card" aria-labelledby="settings-sessions-title">
    <div className="settings-card-heading">
      <h2 id="settings-sessions-title" ref={title} tabIndex={-1}>Thiết bị đăng nhập</h2>
      <Button variant="secondary" disabled={busy || view.loading} onClick={refresh}><Icon name="refresh" size={17} />Làm mới</Button>
    </div>
    <p className="settings-muted">Thu hồi phiên sẽ ngăn thiết bị đó tiếp tục làm mới đăng nhập. Quyền truy cập đã cấp có thể còn hiệu lực đến khi hết hạn.</p>
    {notice && <p className="auth-notice" role="status">{notice}</p>}
    {view.loading && <p role="status">Đang tải các phiên…</p>}
    {view.error && <p className="form-error" role="alert">{view.error}</p>}
    {!view.loading && !view.error && !hasCurrent && <p className="auth-notice" role="status">Chưa xác định được phiên hiện tại. Hãy đăng nhập lại để quản lý các thiết bị.</p>}
    <ul className="settings-sessions">{view.rows.map(row => <li key={row.token_id}>
      <div><strong>{row.device_info.browser} · {row.device_info.os}</strong>
        <p className="settings-muted">{row.device_info.device} · Đăng nhập {new Date(row.created_at).toLocaleString('vi-VN')}</p>
        {row.is_current && <span className="settings-current">Phiên hiện tại</span>}
      </div>
      {!row.is_current && <Button variant="secondary" disabled={busy || !hasCurrent} onClick={event => confirm(row, event)}
        aria-label={`Đăng xuất ${row.device_info.browser} trên ${row.device_info.os}`}>Đăng xuất phiên</Button>}
    </li>)}</ul>
    {hasCurrent && view.rows.length > 1 && <Button variant="dark" disabled={busy || view.loading} onClick={event => confirm('others', event)}>Đăng xuất tất cả phiên khác</Button>}
    {target && <RevokeDialog target={target} busy={busy} error={error} unknown={unknown} onCancel={() => setTarget(null)} onConfirm={revoke}
      onCheck={() => { setTarget(null); setUnknown(false); void refresh() }} />}
  </section>
}

export default function SettingsPage() {
  const auth = useAuth(), [params, setParams] = useSearchParams()
  const service = useMemo(() => createSettingsService({ request: auth.request }), [auth.request])
  const requestedTab = params.get('tab')
  const tab = settingsTabs.some(([key]) => key === requestedTab) ? requestedTab : 'password'
  return <section className="settings-page">
    <h1>Cài đặt tài khoản</h1>
    <div className="settings-layout">
      <div className="settings-menu">
        <div className="settings-account">
          <strong>{auth.account.username}</strong><p>{auth.account.email}</p>
          <span><Icon name={auth.account.is_email_verified ? 'check' : 'info'} size={15} />{auth.account.is_email_verified ? 'Email đã xác thực' : 'Email chưa xác thực'}</span>
        </div>
        <nav className="settings-tabs" aria-label="Mục cài đặt">
          {settingsTabs.map(([key, label]) => <Button key={key} variant="secondary"
            aria-current={tab === key ? 'page' : undefined} onClick={() => setParams({ tab: key })}><Icon name={tabIcons[key]} size={18} />{label}</Button>)}
        </nav>
      </div>
      <div className="settings-content">
        {tab === 'password' ? <PasswordForm key={auth.account.account_id} service={service} logout={auth.logout} />
          : tab === 'sessions' ? <Sessions key={auth.account.account_id} service={service} />
            : tab === 'appearance' ? <AppearancePanel />
              : <>
                <PreferencesPanel key={auth.account.account_id + ':' + tab} kind={tab} request={auth.request}
                  reloadProfile={auth.reloadProfile} updatePrivacy={auth.updatePrivacy} />
                {tab === 'privacy' && <>
                  <MatchingPrivacyPanel key={auth.account.account_id + ':matching-privacy'} request={auth.request} />
                  <MatchingInterestsPanel key={auth.account.account_id + ':matching-interests'} request={auth.request} />
                </>}
              </>}
      </div>
    </div>
  </section>
}
