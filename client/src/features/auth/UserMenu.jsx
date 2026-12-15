import { useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Avatar from '../../components/ui/Avatar.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { useAuth } from './useAuth.js'

export default function UserMenu() {
  const { status, user, account, logout } = useAuth()
  const navigate = useNavigate()
  const details = useRef(null)
  if (['checking', 'signing-out', 'authenticating'].includes(status)) {
    return <span className="header-session-status" role="status">{status === 'signing-out' ? 'Đang đăng xuất…' : 'Đang kiểm tra…'}</span>
  }
  if (status !== 'authenticated') return <Link className="button button--small button--primary" to="/login">{status === 'error' ? 'Kiểm tra phiên' : 'Đăng nhập'}<Icon name="arrow" size={17} /></Link>
  const name = user?.full_name || account.username

  async function handleLogout() {
    if (details.current) details.current.open = false
    await logout()
    navigate('/login', { replace: true })
  }

  return <details className="user-menu" ref={details}>
    <summary aria-label={`Tài khoản ${name}`}><Avatar url={user?.avatar_url} name={name} /><span className="user-menu-name">{name}</span><Icon name="chevron" size={16} /></summary>
    <div className="user-menu-panel">
      <p className="user-menu-title">{name}</p><p className="user-menu-email">{account.email}</p>
      <Link to="/profile" onClick={() => { if (details.current) details.current.open = false }}><Icon name="person" size={18} />Trang cá nhân</Link>
      <Link to="/settings" onClick={() => { if (details.current) details.current.open = false }}><Icon name="settings" size={18} />Cài đặt tài khoản</Link>
      <Link to="/saved" onClick={() => { if (details.current) details.current.open = false }}><Icon name="bookmark" size={18} />Bài viết đã lưu</Link>
      <Link to="/safety" onClick={() => { if (details.current) details.current.open = false }}><Icon name="info" size={18} />Báo cáo và khiếu nại</Link>
      <button type="button" onClick={handleLogout}><Icon name="logout" size={18} />Đăng xuất</button>
    </div>
  </details>
}
