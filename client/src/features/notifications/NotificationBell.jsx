import { useRef, useSyncExternalStore } from 'react'
import { Link, useLocation } from 'react-router-dom'
import Icon from '../../components/ui/Icon.jsx'
import { useTopbarPopover } from '../../components/ui/useTopbarPopover.js'
import { useAuth } from '../auth/useAuth.js'
import NotificationPreview from './NotificationPreview.jsx'
import { useNotifications } from './notificationContext.js'
import './notifications.css'

function CountBell({ store, userId }) {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const trigger = useRef(null)
  const { open, setOpen, panelId, container } = useTopbarPopover(trigger)

  function toggle() {
    if (!open && state.countError) void store.refreshCount()
    setOpen(!open)
  }

  return <div className="notification-anchor" ref={container}>
    <button ref={trigger} type="button" className="icon-button notification-bell"
      aria-label={state.unreadCount === null ? 'Thông báo' : `Thông báo, ${state.unreadCount} chưa đọc`}
      aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={toggle}>
      <Icon name="bell" />
      {state.unreadCount > 0 && <span className="notification-badge" aria-hidden="true">{state.unreadCount > 99 ? '99+' : state.unreadCount}</span>}
    </button>
    {open && <NotificationPreview id={panelId} store={store} userId={userId} revision={state.previewRevision} unreadCount={state.unreadCount} />}
  </div>
}
export default function NotificationBell() {
  const store = useNotifications()
  const { user } = useAuth()
  const { key } = useLocation()
  return store ? <CountBell key={key} store={store} userId={user?.user_id} /> : <Link to="/notifications" className="icon-button" aria-label="Thông báo"><Icon name="bell" /></Link>
}
