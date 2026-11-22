import { Link } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import { useAuth } from './useAuth.js'

export default function SessionStatus() {
  const { status, error, retry } = useAuth()
  const failed = status === 'error'
  return <section className="session-status" role={failed ? 'alert' : 'status'} aria-live="polite">
    {!failed && <span className="auth-spinner" aria-hidden="true" />}
    <h1>{failed ? 'Chưa kiểm tra được phiên đăng nhập' : status === 'signing-out' ? 'Đang đăng xuất…' : 'Đang kiểm tra phiên…'}</h1>
    <p>{failed ? error?.message || 'Vui lòng kiểm tra kết nối và thử lại.' : 'Vui lòng đợi một chút.'}</p>
    {failed && <div className="session-actions"><Button onClick={retry}>Thử lại</Button><Link to="/" className="text-link">Về trang tổng quan</Link></div>}
  </section>
}
