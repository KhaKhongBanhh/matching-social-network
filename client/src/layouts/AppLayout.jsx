import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import Brand from '../components/ui/Brand.jsx'
import Icon from '../components/ui/Icon.jsx'
import { navigation } from '../app/navigation.js'
import UserMenu from '../features/auth/UserMenu.jsx'
import NotificationProvider from '../features/notifications/NotificationProvider.jsx'
import NotificationBell from '../features/notifications/NotificationBell.jsx'
import MessageRealtimeProvider from '../features/messages/MessageRealtimeProvider.jsx'

export default function AppLayout() {
  const { pathname } = useLocation()
  const route = pathname.replace(/\/+$/, '')
  const messages = route === '/messages' || route.startsWith('/messages/')
  const thread = messages && route !== '/messages' && route !== '/messages/new'
  return <MessageRealtimeProvider><NotificationProvider><div className={`app-shell${messages ? ' app-shell--messages' : ''}${thread ? ' app-shell--thread' : ''}`}>
    <a href="#main-content" className="skip-link">Đến nội dung chính</a>
    <aside className="sidebar">
      <Brand />
      <nav className="primary-nav" aria-label="Điều hướng chính">
        {navigation.map(item => <NavLink key={item.to} to={item.to} aria-label={item.label} end={item.to === '/'} className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`}>
          <Icon name={item.icon} /><span className="nav-label" aria-hidden="true">{item.label}</span>
        </NavLink>)}
        <NavLink to="/profile" className={({ isActive }) => `nav-item mobile-profile${isActive ? ' is-active' : ''}`} aria-label="Cá nhân"><Icon name="person" /><span className="nav-label" aria-hidden="true">Cá nhân</span></NavLink>
      </nav>
      <div className="sidebar-bottom">
        <NavLink to="/profile" className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`} aria-label="Trang cá nhân"><Icon name="person" /><span className="nav-label" aria-hidden="true">Trang cá nhân</span></NavLink>
        {import.meta.env.DEV && <Link className="nav-item" to="/dev/connection" aria-label="Kiểm tra kết nối API"><Icon name="refresh" /><span className="nav-label" aria-hidden="true">Kiểm tra kết nối API</span></Link>}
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
