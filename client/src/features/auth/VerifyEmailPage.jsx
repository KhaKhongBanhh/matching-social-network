import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import { useAuth } from './useAuth.js'
import { createRegistrationService } from './registrationService.js'

export default function VerifyEmailPage() {
  const { request } = useAuth(), [params, setParams] = useSearchParams()
  const [token] = useState(() => params.get('token') || '')
  const [status, setStatus] = useState('idle'), [error, setError] = useState('')
  const job = useRef(null)
  useEffect(() => {
    if (params.has('token')) { const clean = new URLSearchParams(params); clean.delete('token'); setParams(clean, { replace: true }) }
  }, [params, setParams])
  useEffect(() => () => job.current?.abort(), [])
  async function verify() {
    if (job.current) return
    const controller = new AbortController(); job.current = controller; setStatus('loading'); setError('')
    try {
      await createRegistrationService({ request }).verify(token, controller.signal)
      if (!controller.signal.aborted) setStatus('done')
    } catch (problem) {
      if (!controller.signal.aborted) { setStatus('error'); setError(problem.message) }
    } finally { if (!controller.signal.aborted) job.current = null }
  }
  return <section className="auth-card register-result">
    <h1>Xác thực email</h1>
    {status === 'done' ? <p role="status">Email đã được xác thực. Bạn có thể đăng nhập ngay.</p>
      : !token ? <p role="alert">Liên kết thiếu mã xác thực. Hãy mở lại liên kết trong email.</p>
        : <><p>Nhấn xác thực để hoàn tất việc tạo tài khoản.</p>
          {error && <p role="alert" className="form-error">{error}</p>}
          <Button variant="dark" disabled={status === 'loading'} onClick={verify}>{status === 'loading' ? 'Đang xác thực…' : 'Xác thực email'}</Button></>}
    <Link to="/login" className="text-link">Đến trang đăng nhập</Link>
  </section>
}
