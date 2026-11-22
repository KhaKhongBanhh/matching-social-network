import { useEffect, useId, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { useAuth } from './useAuth.js'
import SessionStatus from './SessionStatus.jsx'
import { createRegistrationService, registrationFieldErrors, validateRegistration } from './registrationService.js'

const fields = [
  ['full_name', 'Họ và tên', 'name', 'text'],
  ['username', 'Tên tài khoản', 'username', 'text'],
  ['email', 'Email', 'email', 'email'],
  ['password', 'Mật khẩu', 'new-password', 'password'],
  ['confirm_password', 'Nhập lại mật khẩu', 'new-password', 'password'],
]
const empty = { full_name: '', username: '', email: '', password: '', confirm_password: '' }

export default function RegisterPage() {
  const auth = useAuth(), id = useId()
  const [values, setValues] = useState(empty), [errors, setErrors] = useState({})
  const [message, setMessage] = useState(''), [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false), [visible, setVisible] = useState(false)
  const [resent, setResent] = useState(false)
  const job = useRef(null), form = useRef(null), feedback = useRef(null)
  useEffect(() => () => job.current?.abort(), [])
  useEffect(() => { if (message || result) feedback.current?.focus() }, [message, result])

  async function submit(event) {
    event.preventDefault()
    if (job.current) return
    const problems = validateRegistration(values)
    setErrors(problems); setMessage('')
    const first = fields.find(([key]) => problems[key])
    if (first) { form.current.elements.namedItem(first[0])?.focus(); return }
    const controller = new AbortController(); job.current = controller; setBusy(true)
    try {
      const created = await createRegistrationService(auth).register(values, controller.signal)
      if (!controller.signal.aborted) { setValues(empty); setResult({ ...created, confirmed: true }) }
    } catch (error) {
      if (controller.signal.aborted) return
      setErrors(registrationFieldErrors(error))
      if (!error.status || error.status >= 500) {
        setResult({ email: values.email.trim(), confirmed: false })
        setValues(current => ({ ...current, password: '', confirm_password: '' }))
      } else setMessage(error.status === 400 ? 'Vui lòng kiểm tra lại các thông tin bên dưới.' : error.message)
    } finally {
      if (!controller.signal.aborted) { job.current = null; setBusy(false) }
    }
  }

  async function resend() {
    if (job.current || resent) return
    const controller = new AbortController(); job.current = controller; setBusy(true); setMessage('')
    try {
      await createRegistrationService(auth).resend(result.email, controller.signal)
      if (!controller.signal.aborted) { setResent(true); setMessage('Nếu email đã được đăng ký, hệ thống sẽ gửi lại hướng dẫn xác thực. Bạn hãy kiểm tra cả thư rác.') }
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error.message)
    } finally {
      if (!controller.signal.aborted) { job.current = null; setBusy(false) }
    }
  }

  if (auth.status === 'authenticated') return <Navigate to="/profile" replace />
  if (['checking', 'error', 'signing-out', 'authenticating'].includes(auth.status)) return <SessionStatus />
  return <section className="login-view register-view">
    <div className="login-story" aria-hidden="true">
      <span className="login-story-label">MỘT CHÚT GẦN HƠN, MỖI NGÀY</span>
      <h2>Một lời chào.<br />Một khởi đầu <em>mới.</em></h2>
      <p>Tạo hồ sơ của bạn, chia sẻ câu chuyện<br />và tìm những kết nối phù hợp.</p>
      <div className="login-illustration"><span className="login-orbit" /><span className="login-hello">Chào bạn,<br /><em>rất vui được làm quen.</em></span><span className="login-heart"><Icon name="heart" size={48} /></span></div>
      <span className="login-story-bottom">LÀ CHÍNH MÌNH. KẾT NỐI THEO CÁCH CỦA BẠN.</span>
    </div>
    <div className="login-form-panel">
      <p className="eyebrow">CHÀO MỪNG ĐẾN VỚI GẦN</p>
      <h1>{result ? result.confirmed ? 'Tài khoản đã được tạo.' : 'Kiểm tra kết quả đăng ký.' : 'Tạo tài khoản'}</h1>
      {result ? <div ref={feedback} tabIndex={-1} className="register-result">
        <p>{result.confirmed ? 'Hãy mở email xác thực được gửi tới' : 'Yêu cầu có thể đã được xử lý. Hãy kiểm tra hộp thư của'} <strong>{result.email}</strong>.</p>
        <p>Sau khi xác thực email, bạn có thể đăng nhập. Hãy kiểm tra cả thư rác.</p>
        {message && <p role="status">{message}</p>}
        <Button variant="secondary" disabled={busy || resent} onClick={resend}>{busy ? 'Đang gửi…' : resent ? 'Đã yêu cầu gửi lại' : 'Gửi lại email xác thực'}</Button>
        <Link to="/login" className="button button--dark">Đến trang đăng nhập</Link>
        {!result.confirmed && <Button variant="secondary" disabled={busy} onClick={() => { setResult(null); setMessage(''); setResent(false) }}>Quay lại đăng ký</Button>}
      </div> : <>
        <p className="login-description">Bắt đầu câu chuyện của bạn cùng Gần.</p>
        <form ref={form} noValidate aria-busy={busy} onSubmit={submit}>
          {message && <div className="form-error" role="alert" ref={feedback} tabIndex={-1}>{message}</div>}
          {fields.map(([key, label, autoComplete, type]) => <div className="form-field" key={key}>
            <label htmlFor={`${id}-${key}`}>{label}</label>
            <input id={`${id}-${key}`} name={key} type={type === 'password' && visible ? 'text' : type}
              autoComplete={autoComplete} autoCapitalize={key === 'full_name' ? 'words' : 'none'} spellCheck={false}
              required readOnly={busy} value={values[key]} aria-invalid={Boolean(errors[key])}
              aria-describedby={errors[key] ? `${id}-${key}-error` : key === 'password' ? `${id}-password-hint` : undefined}
              onChange={event => { setValues(current => ({ ...current, [key]: event.target.value })); setErrors(current => ({ ...current, [key]: undefined })) }} />
            {key === 'password' && <p className="register-hint" id={`${id}-password-hint`}>Ít nhất 8 ký tự, có chữ hoa, chữ thường và số.</p>}
            {errors[key] && <p className="field-error" id={`${id}-${key}-error`}>{errors[key]}</p>}
          </div>)}
          <label className="register-show-password"><input type="checkbox" checked={visible} onChange={event => setVisible(event.target.checked)} />Hiện mật khẩu</label>
          <Button className="login-submit" type="submit" variant="dark" disabled={busy}>{busy ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'}</Button>
        </form>
      </>}
      <p className="login-register-note">Đã có tài khoản? <Link to="/login" className="text-link">Đăng nhập</Link></p>
    </div>
  </section>
}
