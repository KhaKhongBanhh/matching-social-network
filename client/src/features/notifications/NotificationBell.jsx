import { useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../../components/ui/Icon.jsx'
import { useNotifications } from './notificationContext.js'
import './notifications.css'

function CountBell({ store }) {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  return <Link to="/notifications" className="icon-button notification-bell" aria-label={state.unreadCount === null ? 'Thông báo' : `Thông báo, ${state.unreadCount} chưa đọc`} title={state.countError ? 'Mở Thông báo để thử tải lại số chưa đọc' : 'Thông báo'}>
    <Icon name="bell" />{state.unreadCount > 0 && <span className="notification-badge" aria-hidden="true">{state.unreadCount > 99 ? '99+' : state.unreadCount}</span>}
  </Link>
}
export default function NotificationBell() {
  const store = useNotifications()
  return store ? <CountBell store={store} /> : <Link to="/notifications" className="icon-button" aria-label="Thông báo"><Icon name="bell" /></Link>
}
