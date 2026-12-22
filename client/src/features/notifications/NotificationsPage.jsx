import { Bell, Check, CheckCheck, Mail, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import { useAuth } from '../auth/useAuth.js'
import NotificationRows from './NotificationContent.jsx'
import { useNotifications } from './notificationContext.js'
import './notifications.css'

function NotificationList({ store, userId }) {
  const [params] = useSearchParams(), tab = params.get('tab') === 'unread' ? 'unread' : 'all'
  const list = useRef(null), anchor = useRef(null)
  const subscribe = useCallback(listener => store.subscribe(() => {
    // Capture before React changes the banner/rows. A loaded visible row keeps
    // its screen position when an update arrives while the user is reading.
    if (!anchor.current) {
      const row = [...(list.current?.children || [])].find(node => {
        if (node.classList.contains('notification-day')) return false
        const rect = node.getBoundingClientRect()
        return rect.bottom > 0 && rect.top < window.innerHeight
      })
      if (row) anchor.current = { row, top: row.getBoundingClientRect().top }
    }
    listener()
  }), [store])
  const state = useSyncExternalStore(subscribe, store.getSnapshot)
  useLayoutEffect(() => {
    const previous = anchor.current; anchor.current = null
    if (previous?.row.isConnected) {
      const delta = previous.row.getBoundingClientRect().top - previous.top
      if (Math.abs(delta) > 0.5) window.scrollBy({ top: delta, behavior: 'instant' })
    }
  }, [state])
  useEffect(() => { void store.load(tab) }, [store, tab])
  const matching = state.tab === tab
  const busy = state.busy || state.status === 'loading' || !matching
  return <section className="notifications-page">
    <h1>Thông báo</h1>
    <div className="notification-toolbar"><nav aria-label="Lọc thông báo">
      <Link to="?tab=all" aria-current={tab === 'all' ? 'page' : undefined}><Bell size={17} aria-hidden="true" />Tất cả</Link>
      <Link to="?tab=unread" aria-current={tab === 'unread' ? 'page' : undefined}><Mail size={17} aria-hidden="true" />Chưa đọc{state.unreadCount > 0 && <b>{state.unreadCount}</b>}</Link>
    </nav><Button variant="secondary" disabled={state.busy} onClick={() => store.load(tab)}><RefreshCw size={17} aria-hidden="true" />Làm mới</Button>
      <Button variant="secondary" disabled={busy || state.uncertain || !state.unreadCount} onClick={() => store.mark()}><CheckCheck size={17} aria-hidden="true" />Đánh dấu tất cả đã đọc</Button></div>
    <div className="notification-results">
      {state.mutationError && <div className="feed-error" role="alert"><p>{state.uncertain ? 'Chưa xác nhận được thao tác. Hãy làm mới trước khi tiếp tục.' : state.mutationError.message}</p><Button disabled={state.busy} onClick={() => store.load(tab)}>Kiểm tra lại</Button></div>}
      {state.updatesAvailable && <div className="notification-updates" role="status">
        <Button variant="secondary" disabled={busy} onClick={() => store.load(tab)}>{state.newAvailable ? 'Có thông báo mới — tải vào danh sách' : 'Thông báo đã có cập nhật — tải lại danh sách'}</Button>
      </div>}
      {(state.status === 'loading' || !matching) && <p role="status">Đang tải thông báo…</p>}
      {matching && state.error && <div className="feed-error" role="alert"><p>Chưa tải được thông báo.</p><Button onClick={() => store.load(tab)}>Thử tải lại</Button></div>}
      {matching && state.status === 'ready' && !state.updatesAvailable && !state.items.length && <p className="notification-empty">{tab === 'unread' ? 'Bạn đã đọc hết thông báo.' : 'Bạn chưa có thông báo.'}</p>}
      {matching && <ul ref={list} className="notification-list">
        <NotificationRows items={state.items} userId={userId} store={store}>
          {item => !item.is_read ? <Button variant="secondary" disabled={busy || state.uncertain} onClick={() => store.mark(item.notification_id)}><Check size={17} aria-hidden="true" />Đánh dấu đã đọc</Button> : <span className="notification-read">Đã đọc</span>}
        </NotificationRows>
      </ul>}
      {matching && state.moreError && <p role="alert">Chưa tải thêm được thông báo. Bạn có thể thử lại.</p>}
      {matching && state.hasNext && <Button variant="secondary" disabled={busy || state.loadingMore || state.updatesAvailable} title={state.updatesAvailable ? 'Tải bản cập nhật trước khi xem thêm.' : undefined} onClick={store.more}>{state.loadingMore ? 'Đang tải…' : state.moreError ? 'Thử tải thêm' : 'Xem thêm thông báo'}</Button>}
    </div>
  </section>
}
export default function NotificationsPage() {
  const store = useNotifications(), { user } = useAuth()
  return store && user?.user_id ? <NotificationList store={store} userId={user.user_id} /> : <p>Hồ sơ hiện chưa khả dụng.</p>
}
