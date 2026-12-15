import { useState } from 'react'
import { Link, Navigate, NavLink, useLocation } from 'react-router-dom'
import { LayoutDashboard, Flag, MessagesSquare, Users, Newspaper, MessageSquare, Heart, History, LogOut, Menu, X, RefreshCw } from 'lucide-react'
import Brand from '../../components/ui/Brand.jsx'
import Avatar from '../../components/ui/Avatar.jsx'
import { useAuth } from '../auth/useAuth.js'
import { useResource } from '../safety/useResource.js'
import { Panel, Result } from '../safety/controls.jsx'
import { sections } from './config.js'
import Dashboard from './Dashboard.jsx'
import Records from './Records.jsx'
import Review from './Review.jsx'
import './admin.css'

const icons = { dashboard: LayoutDashboard, users: Users, posts: Newspaper, comments: MessageSquare,
  'dating-profiles': Heart, reports: Flag, appeals: MessagesSquare, 'audit-logs': History }

export default function AdminPage() {
  const { account, logout } = useAuth()
  const { pathname } = useLocation()
  const [reload, refresh] = useState(0)
  const [drawer, toggle] = useState(false)
  const [item, select] = useState(null)
  const [revision, revise] = useState(0)
  const [notice, notify] = useState('')
  const admin = account?.role === 'ADMIN'
  const me = useResource(admin ? 'admin/me' : null, {}, reload)
  if (!admin) return <Navigate to="/feed" replace />
  const permissions = me.data?.permissions || []
  const can = p => permissions.includes(p)
  const available = Object.keys(sections).filter(key => can(sections[key][1]))
  const section = pathname.split('/')[2] || available[0]
  const allowed = available.includes(section)
  const open = (type, record) => { notify(''); select({ type, record }) }
  const done = (message, keepOpen = false) => {
    if (!keepOpen) select(null)
    notify(message)
    revise(n => n + 1)
  }
  const nav = <nav aria-label="Quản trị">{available.map(key => {
    const Icon = icons[key]
    return <NavLink className={section === key ? 'selected' : ''} key={key} to={'/admin/' + key}
      onClick={() => { toggle(false); notify(''); select(null) }}><Icon size={19} />{sections[key][0]}</NavLink>
  })}</nav>
  const identity = <div className="gan-admin-person"><Avatar name={account.username} /><div><strong>{account.username}</strong><small>{me.data?.department || 'Quản trị viên'}</small></div>
    <button className="case-btn" aria-label="Đăng xuất" title="Đăng xuất" onClick={() => logout()}><LogOut size={18} /></button></div>
  const props = { can, open, revision }
  return <div className="gan-admin-shell">
    <a href="#main-content" className="skip-link">Đến nội dung</a>
    <aside className="gan-admin-rail"><Brand />{nav}{identity}</aside>
    <main id="main-content" tabIndex={-1} className="gan-admin-main">
      <header className="gan-admin-bar"><button className="case-btn gan-admin-mobile" aria-label="Mở điều hướng" onClick={() => toggle(true)}><Menu size={20} /></button>
        <span>Quản trị</span><span aria-hidden="true">/</span><strong>{allowed ? sections[section][0] : 'Quyền truy cập'}</strong>
        <button className="case-btn" aria-label="Làm mới dữ liệu và quyền" title="Làm mới dữ liệu và quyền" onClick={() => { refresh(n => n + 1); notify('') }}><RefreshCw size={16} /></button>
      </header>
      <div className="gan-admin-work">
        {notice && <div className="gan-admin-success" role="status">{notice}<button className="case-btn" aria-label="Đóng thông báo" onClick={() => notify('')}><X size={16} /></button></div>}
        <Result state={me}>{!allowed ? <section><h1>Bạn chưa có quyền mở mục này</h1>{available.length > 0 && <Link to="/admin" className="text-link">Về trang quản trị</Link>}</section>
          : section === 'dashboard' ? <Dashboard {...props} /> : <Records key={section} section={section} {...props} />}</Result>
      </div>
    </main>
    {drawer && <Panel title="Quản trị Gần" close={() => toggle(false)}>{nav}{identity}</Panel>}
    {item && available.includes(item.type) && <Review key={item.type + item.record[sections[item.type][2]]}
      {...props} {...item} close={() => select(null)} done={done} />}
  </div>
}
