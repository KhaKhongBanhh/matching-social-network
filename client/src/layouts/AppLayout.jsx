import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import Brand from '../components/ui/Brand.jsx'
import Icon from '../components/ui/Icon.jsx'
import { navigation } from '../app/navigation.js'
import UserMenu from '../features/auth/UserMenu.jsx'
import NotificationProvider from '../features/notifications/NotificationProvider.jsx'
import NotificationBell from '../features/notifications/NotificationBell.jsx'
import MessageRealtimeProvider from '../features/messages/MessageRealtimeProvider.jsx'
import CallProvider from '../features/call/CallProvider.jsx'
import SavedProvider from '../features/saved/SavedProvider.jsx'
import ShareProvider from '../features/sharing/ShareProvider.jsx'
import TopbarSearch from '../components/ui/TopbarSearch.jsx'

export default function AppLayout() {
  const { pathname } = useLocation()
  const route = pathname.replace(/\/+$/, '') || '/'
  const messages = route === '/messages' || route.startsWith('/messages/')
  const thread = messages && route !== '/messages' && route !== '/messages/new'
  const pageLabel = navigation.find(item => item.to !== '/' && (route === item.to || route.startsWith(`${item.to}/`)))?.label
    || ({ '/': 'Tổng quan', '/profile': 'Trang cá nhân', '/saved': 'Đã lưu', '/settings': 'Cài đặt', '/notifications': 'Thông báo', '/search': 'Tìm kiếm' }[route])
    || (route.startsWith('/users/') ? 'Hồ sơ thành viên' : route.startsWith('/posts/') ? 'Câu chuyện' : 'Gần')
  return <MessageRealtimeProvider><CallProvider><NotificationProvider><SavedProvider><ShareProvider><div className={`app-shell${messages ? ' app-shell--messages' : ''}${thread ? ' app-shell--thread' : ''}`}>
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
        <NavLink to="/saved" className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`} aria-label="Bài viết đã lưu"><Icon name="bookmark" /><span className="nav-label" aria-hidden="true">Bài viết đã lưu</span></NavLink>
        <NavLink to="/profile" className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`} aria-label="Trang cá nhân"><Icon name="person" /><span className="nav-label" aria-hidden="true">Trang cá nhân</span></NavLink>
        <NavLink to="/settings" className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`} aria-label="Cài đặt"><Icon name="settings" /><span className="nav-label" aria-hidden="true">Cài đặt</span></NavLink>
        {import.meta.env.DEV && <Link className="nav-item" to="/dev/connection" aria-label="Kiểm tra kết nối API"><Icon name="refresh" /><span className="nav-label" aria-hidden="true">Kiểm tra kết nối API</span></Link>}
      </div>
    </aside>
    <div className="app-body">
      <header className="topbar">
        <div className="topbar-location"><span>Không gian của bạn</span><span aria-hidden="true">/</span><strong>{pageLabel}</strong></div>
        <div className="topbar-brand"><Brand /></div>
        <div className="topbar-actions">
          <TopbarSearch />
          <Link to="/search" className="icon-button topbar-mobile-search" aria-label="Tìm kiếm"><Icon name="search" /></Link>
          <NotificationBell />
          <span className="topbar-divider" />
          <UserMenu />
        </div>
      </header>
      <main id="main-content" className="main-content" tabIndex={-1}><Outlet /></main>
      <footer className="app-footer"><span><strong>gần.</strong> Một chút gần hơn, mỗi ngày.</span><span>Chia sẻ. Kết nối. Thuộc về.</span></footer>
    </div>
  </div></ShareProvider></SavedProvider></NotificationProvider></CallProvider></MessageRealtimeProvider>
}
