import { Link, NavLink, Outlet } from 'react-router-dom'
import Brand from '../components/ui/Brand.jsx'
import Icon from '../components/ui/Icon.jsx'
import { navigation } from '../app/navigation.js'
import UserMenu from '../features/auth/UserMenu.jsx'
import NotificationProvider from '../features/notifications/NotificationProvider.jsx'
import NotificationBell from '../features/notifications/NotificationBell.jsx'
import MessageRealtimeProvider from '../features/messages/MessageRealtimeProvider.jsx'

export default function AppLayout() {
  return <MessageRealtimeProvider><NotificationProvider><div className="app-shell">
    <a href="#main-content" className="skip-link">Đến nội dung chính</a>
    <aside className="sidebar">
      <Brand />
      <p className="sidebar-label">KHÔNG GIAN CỦA BẠN</p>
      <nav className="primary-nav" aria-label="Điều hướng chính">
        {navigation.map(item => <NavLink key={item.to} to={item.to} end={item.to === '/'} className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`}>
          <Icon name={item.icon} /><span>{item.label}</span>
        </NavLink>)}
        <NavLink to="/profile" className="nav-item mobile-profile"><Icon name="person" /><span>Cá nhân</span></NavLink>
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-note"><Icon name="spark" /><p>Kết nối thật.<br /><strong>Từ những điều giản dị.</strong></p></div>
        <Link to="/profile" className="nav-item"><Icon name="person" /><span>Trang cá nhân</span></Link>
        <span className="sidebar-caption">Matching Social Network</span>
        {import.meta.env.DEV && <Link className="dev-link" to="/dev/connection">Kiểm tra kết nối API</Link>}
      </div>
    </aside>
    <div className="app-body">
      <header className="topbar">
        <span className="topbar-caption">MỖI KẾT NỐI, MỘT CÂU CHUYỆN</span>
        <div className="topbar-actions">
          <Link to="/search" className="icon-button" aria-label="Tìm kiếm"><Icon name="search" /></Link>
          <NotificationBell />
          <span className="topbar-divider" />
          <UserMenu />
        </div>
      </header>
      <main id="main-content" className="main-content" tabIndex={-1}><Outlet /></main>
      <footer className="app-footer"><span>gần. — Một chút gần hơn, mỗi ngày.</span><span>Bản giao diện đang phát triển</span></footer>
    </div>
  </div></NotificationProvider></MessageRealtimeProvider>
}
