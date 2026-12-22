import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import NotificationRows from './NotificationContent.jsx'

export default function NotificationPreview({ id, store, userId, revision, unreadCount }) {
  const [result, setResult] = useState(null)
  const [retry, setRetry] = useState(0)
  const heading = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    store.listRecent(controller.signal).then(
      ({ items }) => { if (!controller.signal.aborted) setResult({ items }) },
      () => { if (!controller.signal.aborted) setResult({ failed: true }) },
    )
    return () => controller.abort()
  }, [store, revision, retry])

  function retryLoad() {
    heading.current?.focus()
    setResult(null)
    setRetry(attempt => attempt + 1)
  }

  return <section id={id} className="notification-preview" aria-labelledby={`${id}-title`}>
    <header className="notification-preview-heading"><h2 id={`${id}-title`} ref={heading} tabIndex={-1}>Thông báo</h2>{unreadCount > 0 && <small>{unreadCount} chưa đọc</small>}</header>
    <div className="notification-preview-body">
      {!result && <p className="notification-preview-status" role="status">Đang tải thông báo…</p>}
      {result?.failed && <div className="notification-preview-status">
        <p role="alert">Chưa tải được thông báo.</p>
        <Button variant="secondary" onClick={retryLoad}>Thử tải lại</Button>
      </div>}
      {result?.items?.length === 0 && <p className="notification-preview-status">Bạn chưa có thông báo.</p>}
      {result?.items?.length > 0 && <ul className="notification-preview-list">
        <NotificationRows items={result.items} userId={userId} store={store} preview />
      </ul>}
    </div>
    <Link className="notification-preview-all" to="/notifications">Xem tất cả<Icon name="arrow" size={17} /></Link>
  </section>
}
