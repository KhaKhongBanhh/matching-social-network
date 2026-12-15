import { useEffect, useId, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { useAuth } from './useAuth.js'
import { safeReturnTo } from './returnTo.js'
import { loginFieldErrors, validateLogin } from './loginValidation.js'
import SessionStatus from './SessionStatus.jsx'

export default function LoginPage({ admin = false }) {
  const auth = useAuth()
  const location = useLocation()
  const id = useId()
  const [values, setValues] = useState({ email: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [formError, setFormError] = useState('')
  const submitLock = useRef(false)
  const mounted = useRef(false)
  const emailRef = useRef(null)
  const passwordRef = useRef(null)
  const errorRef = useRef(null)
  const busy = auth.status === 'authenticating'

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  useEffect(() => { if (formError) errorRef.current?.focus() }, [formError])

  async function handleSubmit(event) {
    event.preventDefault()
    if (submitLock.current || busy) return
    setFormError('')
    const errors = validateLogin(values)
    setFieldErrors(errors)
    if (Object.keys(errors).length) {
      if (errors.email) emailRef.current?.focus()
      else passwordRef.current?.focus()
      return
    }
    submitLock.current = true
    try {
      await (admin ? auth.loginAdmin : auth.login)({ email: values.email.trim(), password: values.password })
      if (mounted.current) setValues(current => ({ ...current, password: '' }))
    } catch (error) {
      if (mounted.current && error.name !== 'AbortError') {
        setFieldErrors(loginFieldErrors(error))
        setFormError(error.message || 'Chưa thể đăng nhập. Vui lòng thử lại.')
      }
    } finally {
      submitLock.current = false
    }
  }

  if (auth.status === 'authenticated') return <Navigate to={auth.account?.role === 'ADMIN' ? '/admin' : safeReturnTo(location.state?.from)} replace />
  if (['checking', 'error', 'signing-out'].includes(auth.status)) return <SessionStatus />

  return <section className={admin ? 'login-view admin-login' : 'login-view'}>
    {!admin && <div className="login-story" aria-hidden="true">
      <span className="login-story-label">MỘT CHÚT GẦN HƠN, MỖI NGÀY</span>
      <h2>Những kết nối thật<br />bắt đầu từ <em>bạn.</em></h2>
      <p>Một câu chuyện mới. Một người bạn mới.<br />Hay đơn giản, một lời chào quen thuộc.</p>
      <div className="login-illustration"><span className="login-orbit" /><span className="login-hello">Chào bạn,<br /><em>mừng bạn trở lại.</em></span><span className="login-heart"><Icon name="heart" size={48} /></span><span className="login-spark"><Icon name="spark" size={34} /></span></div>
      <span className="login-story-bottom">LÀ CHÍNH MÌNH. KẾT NỐI THEO CÁCH CỦA BẠN.</span>
    </div>}
    <div className="login-form-panel">
      <h1>{admin ? 'Đăng nhập quản trị' : 'Chào mừng trở lại.'}</h1>
      <p className="login-description">{admin ? 'Dùng tài khoản quản trị được cấp riêng cho bạn.' : 'Đăng nhập để tiếp tục câu chuyện của bạn.'}</p>
      {location.state?.securityNotice && <p className="auth-notice" role="status">{location.state.securityNotice}</p>}
      {auth.notice && <div className="auth-notice" role="status"><p>{auth.notice}</p><button type="button" className="text-link" onClick={auth.dismissNotice}>Đã hiểu</button></div>}
      {!admin && location.state?.from && !auth.notice && <p className="login-return-note">Vui lòng đăng nhập để mở trang bạn vừa chọn.</p>}
      <form onSubmit={handleSubmit} noValidate aria-busy={busy}>
        {formError && <div className="form-error" role="alert" tabIndex={-1} ref={errorRef}>{formError}</div>}
        <div className="form-field">
          <label htmlFor={`${id}-email`}>Email</label>
          <input ref={emailRef} id={`${id}-email`} type="email" name="email" autoComplete="username" inputMode="email" autoCapitalize="none" spellCheck={false} required placeholder="ban@example.com" value={values.email} readOnly={busy} aria-invalid={Boolean(fieldErrors.email)} aria-describedby={fieldErrors.email ? `${id}-email-error` : undefined} onChange={event => { setValues({ ...values, email: event.target.value }); setFieldErrors(current => ({ ...current, email: undefined })) }} />
          {fieldErrors.email && <p id={`${id}-email-error`} className="field-error">{fieldErrors.email}</p>}
        </div>
        <div className="form-field">
          <div className="auth-password-label">
            <label htmlFor={`${id}-password`}>Mật khẩu</label>
            {!admin && <Link to="/forgot-password" className="text-link">Quên mật khẩu?</Link>}
          </div>
          <div className="password-input">
            <input ref={passwordRef} id={`${id}-password`} type={showPassword ? 'text' : 'password'} name="password" autoComplete="current-password" required placeholder="Nhập mật khẩu của bạn" value={values.password} readOnly={busy} aria-invalid={Boolean(fieldErrors.password)} aria-describedby={fieldErrors.password ? `${id}-password-error` : undefined} onChange={event => { setValues({ ...values, password: event.target.value }); setFieldErrors(current => ({ ...current, password: undefined })) }} />
            <button type="button" className="password-toggle" aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}><Icon name={showPassword ? 'eyeOff' : 'eye'} size={20} /></button>
          </div>
          {fieldErrors.password && <p id={`${id}-password-error`} className="field-error">{fieldErrors.password}</p>}
        </div>
        <Button type="submit" variant="dark" className="login-submit" disabled={busy}>{busy ? <><span className="auth-spinner" aria-hidden="true" />Đang đăng nhập…</> : <>Đăng nhập <Icon name="arrow" size={18} /></>}</Button>
      </form>
      {!admin && <>
      <p className="login-register-note"><Link to="/locked-appeal" className="text-link">Khiếu nại tài khoản bị khóa</Link></p>
      <p className="login-register-note">Bạn mới đến Gần? <Link to="/register" className="text-link">Tạo tài khoản</Link></p>
      </>}
    </div>
  </section>
}
