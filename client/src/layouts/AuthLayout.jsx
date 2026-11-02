import { Link, Outlet } from 'react-router-dom'
import Brand from '../components/ui/Brand.jsx'
import Icon from '../components/ui/Icon.jsx'

export default function AuthLayout() {
  return <div className="auth-layout">
    <header className="auth-header"><Brand /><Link className="text-link" to="/">Về trang chủ <Icon name="arrow" size={18} /></Link></header>
    <main id="main-content" tabIndex={-1} className="auth-main"><Outlet /></main>
    <footer className="auth-footer">Không gian cho những kết nối có ý nghĩa.</footer>
  </div>
}
