import { Mail, LockKeyhole, UserRound } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { useAuth } from './useAuth.js'
import SessionStatus from './SessionStatus.jsx'
import AuthPhoto from './AuthPhoto.jsx'
import GoogleSignIn from './GoogleSignIn.jsx'
import { createRegistrationService, registrationFieldErrors, validRegistrationEmail, validateRegistration } from './registrationService.js'

const fields = [
  ['full_name', 'Họ và tên', 'name', 'text'],
  ['username', 'Tên tài khoản', 'username', 'text'],
  ['password', 'Mật khẩu', 'new-password', 'password'],
  ['confirm_password', 'Nhập lại mật khẩu', 'new-password', 'password'],
]
const empty = { full_name: '', username: '', password: '', confirm_password: '' }

export default function RegisterPage() {
  const auth = useAuth(), id = useId()
  const service = createRegistrationService(auth)
  const [step, setStep] = useState('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [ticket, setTicket] = useState('')
  const [expiresAt, setExpiresAt] = useState(0)
  const [clock, setClock] = useState(Date.now)
  const [values, setValues] = useState(empty)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [legacy, setLegacy] = useState(false)
  const [busy, setBusy] = useState(false)
  const [visible, setVisible] = useState(false)
  const authenticating = auth.status === 'authenticating'
  const job = useRef(null), form = useRef(null), heading = useRef(null)
  useEffect(() => () => job.current?.abort(), [])
  useEffect(() => {
    if (!expiresAt || step !== 'code') return
    const timer = setInterval(() => {
      const now = Date.now()
      setClock(now)
      if (now >= expiresAt) clearInterval(timer)
    }, 500)
    return () => clearInterval(timer)
  }, [expiresAt, step])
  useEffect(() => { if (step !== 'email') heading.current?.focus() }, [step])

  const remaining = Math.max(0, Math.ceil((expiresAt - clock) / 1000))

  async function run(action, onError) {
    if (job.current || authenticating) return
    const controller = new AbortController()
    job.current = controller
    setBusy(true)
    setMessage('')
    setErrors({})
    try {
      await action(controller.signal)
    } catch (error) {
      if (!controller.signal.aborted) {
        setMessage(error.message)
        onError?.(error)
      }
    } finally {
      if (!controller.signal.aborted) { job.current = null; setBusy(false) }
    }
  }

  function requestCode() {
    if (!validRegistrationEmail(email)) { setErrors({ email: 'Vui lòng nhập email hợp lệ.' }); return }
    setLegacy(false)
    void run(async signal => {
      const duration = await service.requestCode(email, signal)
      if (signal.aborted) return
      const now = Date.now()
      setClock(now)
      setExpiresAt(now + duration * 1000)
      setCode('')
      setStep('code')
    }, error => {
      if (error.status === 409 && /đã được sử dụng/.test(error.message)) setLegacy(true)
    })
  }

  function submitCode(event) {
    event.preventDefault()
    if (!remaining) return
    if (!/^\d{6}$/.test(code)) { setErrors({ code: 'Nhập mã xác thực gồm 6 chữ số.' }); return }
    void run(async signal => {
      const issued = await service.verifyCode(email, code, signal)
      if (signal.aborted) return
      setTicket(issued)
      setCode('')
      setStep('details')
    })
  }

  function submitDetails(event) {
    event.preventDefault()
    const problems = validateRegistration(values)
    const first = fields.find(([key]) => problems[key])
    if (first) {
      setErrors(problems)
      form.current?.elements.namedItem(first[0])?.focus()
      return
    }
    void run(async signal => {
      await service.register(values, ticket, signal)
      if (signal.aborted) return
      setValues(empty)
      setTicket('')
      setStep('done')
    }, error => {
      setErrors(registrationFieldErrors(error))
      if (error.status === 410) {
        setValues(empty)
        setTicket('')
        setExpiresAt(0)
        setStep('email')
      }
    })
  }

  if (auth.status === 'authenticated') return <Navigate to="/profile" replace />
  if (['checking', 'error', 'signing-out'].includes(auth.status)) return <SessionStatus />
  const currentStep = ['email', 'code', 'details'].indexOf(step)
  const title = { email: 'Tạo tài khoản', code: 'Xác thực email', details: 'Hoàn tất đăng ký', done: 'Tài khoản đã được tạo' }[step]

  return <section className="login-view register-view member-auth" data-step={step}>
    <AuthPhoto />
    <div className="login-form-panel">
      {currentStep >= 0 && <ol className="auth-steps" aria-label="Tiến trình đăng ký">
        {['Email', 'Xác thực', 'Tài khoản'].map((label, index) =>
          <li key={label} aria-current={index === currentStep ? 'step' : undefined} className={index <= currentStep ? 'reached' : ''}>
            <b aria-hidden="true">{index < currentStep ? '✓' : index + 1}</b>{label}
          </li>)}
      </ol>}
      <h1 ref={heading} tabIndex={-1}>{title}</h1>
      {message && <div className="form-error" role="alert">{message}</div>}
      {step === 'email' && <>
        <p className="login-description">Xác thực email trước khi chọn tên tài khoản.</p>
        <form noValidate aria-busy={busy} onSubmit={event => { event.preventDefault(); requestCode() }}>
          <div className="form-field">
            <label htmlFor={id + '-email'}>Email</label>
            <div className="auth-entry">
              <Mail size={18} aria-hidden="true" />
              <input placeholder="ban@example.com" id={id + '-email'} type="email" autoComplete="email" value={email}
              onChange={event => { setEmail(event.target.value); setLegacy(false); setErrors({}); setMessage('') }}
              readOnly={busy} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? id + '-email-error' : undefined} />
            </div>
            {errors.email && <p className="field-error" id={id + '-email-error'}>{errors.email}</p>}
          </div>
          <Button className="login-submit" type="submit" variant="dark" disabled={busy || authenticating}>{busy ? 'Đang gửi mã…' : 'Gửi mã xác thực'}</Button>
        </form>
        {legacy && <Button variant="secondary" disabled={busy} onClick={() => void run(async signal => {
          await service.resend(email.trim(), signal)
          if (!signal.aborted) { setMessage('Hãy kiểm tra hộp thư và thư rác để tìm liên kết xác thực.'); setLegacy(false) }
        })}>Gửi lại liên kết xác thực cho tài khoản cũ</Button>}
        <GoogleSignIn disabled={busy || authenticating} />
      </>}
      {step === 'code' && <div className="register-result">
        <p>Nhập mã 6 chữ số gửi tới <strong>{email.trim()}</strong>. Bạn hãy kiểm tra cả thư rác.</p>
        <p>{remaining ? `Mã còn hiệu lực ${remaining} giây.` : 'Mã đã hết hạn. Bạn có thể yêu cầu mã mới.'}</p>
        <form noValidate aria-busy={busy} onSubmit={submitCode}>
          <div className="form-field">
            <label htmlFor={id + '-code'}>Mã xác thực</label>
            <div className="auth-code">
              <input id={id + '-code'} autoComplete="one-time-code" inputMode="numeric"
              value={code} readOnly={busy} aria-invalid={Boolean(errors.code)} aria-describedby={errors.code ? id + '-code-error' : undefined}
              onChange={event => { setCode(event.target.value.replace(/\D/g, '').slice(0, 6)); setErrors({}) }} />
              {Array.from({ length: 6 }, (_, i) => <span aria-hidden="true" className={i === code.length ? 'current' : ''} key={i} />)}
            </div>
            {errors.code && <p className="field-error" id={id + '-code-error'}>{errors.code}</p>}
          </div>
          <Button className="login-submit" type="submit" variant="dark" disabled={busy || !remaining}>{busy ? 'Đang xử lý…' : 'Xác thực email'}</Button>
        </form>
        <Button variant="secondary" disabled={busy || remaining > 0} onClick={requestCode}>Gửi mã mới</Button>
        <Button variant="secondary" disabled={busy} onClick={() => { setStep('email'); setCode(''); setErrors({}); setMessage('') }}>Đổi email</Button>
      </div>}
      {step === 'details' && <>
        <p className="login-description">Email <strong>{email.trim()}</strong> đã được xác thực.</p>
        <form ref={form} noValidate aria-busy={busy} onSubmit={submitDetails}>
          <div className="register-fields">
            {fields.map(([key, label, autoComplete, type]) => <div className={`form-field register-field--${key}`} key={key}>
              <label htmlFor={`${id}-${key}`}>{label}</label>
              <div className="auth-entry">
                {type === 'password' ? <LockKeyhole size={18} aria-hidden="true" /> : <UserRound size={18} aria-hidden="true" />}
                <input id={`${id}-${key}`} name={key} type={type === 'password' && visible ? 'text' : type}
                autoComplete={autoComplete} autoCapitalize={key === 'full_name' ? 'words' : 'none'} spellCheck={false}
                required readOnly={busy} value={values[key]} aria-invalid={Boolean(errors[key])}
                aria-describedby={errors[key] ? `${id}-${key}-error` : key === 'password' ? `${id}-password-hint` : undefined}
                onChange={event => { setValues(current => ({ ...current, [key]: event.target.value })); setErrors(current => ({ ...current, [key]: undefined })) }} />
              </div>
              {key === 'password' && <p className="register-hint" id={`${id}-password-hint`}>Ít nhất 8 ký tự, có chữ hoa, chữ thường và số.</p>}
              {errors[key] && <p className="field-error" id={`${id}-${key}-error`}>{errors[key]}</p>}
            </div>)}
          </div>
          <label className="register-show-password"><input type="checkbox" checked={visible} onChange={event => setVisible(event.target.checked)} />Hiện mật khẩu</label>
          <Button className="login-submit" type="submit" variant="dark" disabled={busy}>{busy ? 'Đang tạo tài khoản…' : <>Tạo tài khoản <Icon name="arrow" size={18} /></>}</Button>
        </form>
      </>}
      {step === 'done'
        ? <p className="register-result"><Link to="/login" className="button button--dark">Đến trang đăng nhập</Link></p>
        : <p className="login-register-note">Đã có tài khoản? <Link to="/login" className="text-link">Đăng nhập</Link></p>}
    </div>
  </section>
}
