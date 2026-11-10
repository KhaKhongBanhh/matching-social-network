import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import { useAuth } from './useAuth.js'
import { createRecoveryService, recoveryErrors } from './recoveryService.js'

const empty = { email: '', otp: '', new_password: '', confirm_password: '' }
const titles = { email: 'Quên mật khẩu?', otp: 'Kiểm tra email của bạn', reset: 'Đặt mật khẩu mới', done: 'Mật khẩu đã được cập nhật', uncertain: 'Kiểm tra kết quả đặt lại' }

export default function ForgotPasswordPage() {
  const { request } = useAuth(), id = useId()
  const [step, setStep] = useState('email'), [values, setValues] = useState(empty)
  const [token, setToken] = useState(''), [errors, setErrors] = useState({})
  const [message, setMessage] = useState(''), [busy, setBusy] = useState(false)
  const [visible, setVisible] = useState(false), [needsCode, setNeedsCode] = useState(false)
  const [until, setUntil] = useState(0), [clock, setClock] = useState(Date.now())
  const job = useRef(null), form = useRef(null), heading = useRef(null), feedback = useRef(null)
  const wait = Math.max(0, Math.ceil((until - clock) / 1000))
  useEffect(() => () => job.current?.abort(), [])
  useEffect(() => { heading.current?.focus() }, [step])
  useEffect(() => { if (message) feedback.current?.focus() }, [message])
  useEffect(() => {
    if (!until) return
    const timer = setInterval(() => setClock(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [until])

  async function run(action) {
    if (job.current || (action === 'send' && wait) || (action === 'verify' && needsCode)) return
    const problems = recoveryErrors(action === 'send' ? 'email' : step, values)
    setErrors(problems); setMessage('')
    const first = Object.keys(problems)[0]
    if (first) { form.current?.elements.namedItem(first)?.focus(); return }
    const controller = new AbortController(); job.current = controller; setBusy(true)
    const service = createRecoveryService({ request })
    try {
      if (action === 'send') {
        setUntil(Date.now() + 60000); setClock(Date.now())
        await service.send(values.email, controller.signal)
        if (controller.signal.aborted) return
        setValues(current => ({ ...current, otp: '', new_password: '', confirm_password: '' }))
        setToken(''); setNeedsCode(false); setStep('otp')
        setMessage('Nếu email có tài khoản đang hoạt động, hệ thống sẽ gửi mã. Hãy kiểm tra cả thư rác. Mã có hiệu lực 15 phút.')
      } else if (action === 'verify') {
        const value = await service.verify(values.email, values.otp, controller.signal)
        if (controller.signal.aborted) return
        setToken(value); setValues(current => ({ ...current, otp: '' })); setStep('reset')
      } else {
        await service.reset(token, values, controller.signal)
        if (controller.signal.aborted) return
        setToken(''); setValues(empty); setStep('done')
      }
    } catch (error) {
      if (controller.signal.aborted) return
      const unknown = !error.status || error.status >= 500
      if (action === 'reset' && unknown) {
        setToken(''); setValues(current => ({ ...current, new_password: '', confirm_password: '' })); setStep('uncertain')
        setMessage('Yêu cầu có thể đã hoàn tất. Hãy thử đăng nhập bằng mật khẩu mới. Bạn có thể yêu cầu mã mới nếu cần.')
      } else {
        if (action === 'verify' && unknown) setNeedsCode(true)
        setMessage(action === 'verify' && unknown ? 'Chưa nhận được kết quả xác thực. Hãy yêu cầu mã mới trước khi tiếp tục.' : error.message)
      }
    } finally { if (!controller.signal.aborted) { job.current = null; setBusy(false) } }
  }

  function restart() {
    setToken(''); setValues(current => ({ ...empty, email: current.email })); setErrors({}); setMessage(''); setNeedsCode(false); setStep('email')
  }

  function input(key, label, type = 'text', autoComplete = 'off') {
    return <div className="form-field">
      <label htmlFor={`${id}-${key}`}>{label}</label>
      <input id={`${id}-${key}`} name={key} type={type} autoComplete={autoComplete} required readOnly={busy}
        value={values[key]} autoCapitalize="none" spellCheck={false}
        inputMode={key === 'otp' ? 'numeric' : key === 'email' ? 'email' : undefined} maxLength={key === 'otp' ? 6 : undefined}
        aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `${id}-${key}-error` : undefined}
        onChange={event => { setValues(current => ({ ...current, [key]: event.target.value })); setErrors(current => ({ ...current, [key]: undefined })) }} />
      {errors[key] && <p className="field-error" id={`${id}-${key}-error`}>{errors[key]}</p>}
    </div>
  }

  return <section className="login-view recovery-view">
    <div className="login-form-panel">
      <p className="eyebrow">LẤY LẠI KẾT NỐI CỦA BẠN</p>
      <h1 ref={heading} tabIndex={-1}>{titles[step]}</h1>
      <p className="login-description">{step === 'email' ? 'Nhập email đã đăng ký để nhận mã đặt lại mật khẩu.' : step === 'otp' ? values.email : step === 'reset' ? 'Dùng ít nhất 8 ký tự, có chữ hoa, chữ thường và số.' : step === 'done' ? 'Các phiên đăng nhập cũ đã được thu hồi. Hãy đăng nhập lại.' : 'Kết quả chưa được xác nhận.'}</p>
      {message && <div className="auth-notice" ref={feedback} tabIndex={-1} role="status">{message}</div>}
      {['email', 'otp', 'reset'].includes(step) && <form ref={form} noValidate aria-busy={busy} onSubmit={event => { event.preventDefault(); void run(step === 'email' ? 'send' : step === 'otp' ? 'verify' : 'reset') }}>
        {step === 'email' && input('email', 'Email', 'email', 'email')}
        {step === 'otp' && input('otp', 'Mã OTP', 'text', 'one-time-code')}
        {step === 'reset' && <>{input('new_password', 'Mật khẩu mới', visible ? 'text' : 'password', 'new-password')}
          {input('confirm_password', 'Nhập lại mật khẩu mới', visible ? 'text' : 'password', 'new-password')}
          <label className="register-show-password"><input type="checkbox" checked={visible} onChange={event => setVisible(event.target.checked)} />Hiện mật khẩu</label></>}
        <Button className="login-submit" type="submit" variant="dark" disabled={busy || (step === 'email' && wait > 0) || (step === 'otp' && needsCode)}>
          {busy ? 'Đang xử lý…' : step === 'email' ? wait ? `Chờ ${wait}s để gửi mã` : 'Gửi mã OTP' : step === 'otp' ? 'Xác nhận mã' : 'Lưu mật khẩu mới'}
        </Button>
      </form>}
      {step === 'otp' && <div className="recovery-actions">
        <Button variant="secondary" disabled={busy || wait > 0} onClick={() => { void run('send') }}>{wait ? `Gửi lại sau ${wait}s` : 'Gửi lại mã'}</Button>
        <Button variant="secondary" disabled={busy} onClick={restart}>Đổi email</Button>
      </div>}
      {['reset', 'uncertain'].includes(step) && <Button variant="secondary" disabled={busy} onClick={restart}>Yêu cầu mã mới</Button>}
      <p className="login-register-note"><Link to="/login" className="text-link">Về trang đăng nhập</Link></p>
    </div>
  </section>
}
