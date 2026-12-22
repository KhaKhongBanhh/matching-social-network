import { Fragment, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bell, Heart, MessageCircle, Send, Share2, ThumbsUp, UserCheck, UserPlus } from 'lucide-react'
import Avatar from '../../components/ui/Avatar.jsx'
import { notificationDestination } from './notificationService.js'

const types = new Map([
  ['POST_COMMENT', [MessageCircle, '#236c68']],
  ['FRIEND_REQUEST', [UserPlus, '#6850ab']],
  ['DATING_MATCH', [Heart, '#bf3768']],
  ['POST_LIKE', [ThumbsUp, '#326ab2']],
  ['COMMENT_LIKE', [ThumbsUp, '#326ab2']],
  ['POST_SHARE', [Share2, '#236c68']],
  ['MESSAGE', [Send, '#886034']],
  ['FRIEND_ACCEPT', [UserCheck, '#347451']],
])
const fullDate = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' })
const dayFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'long' })
const clock = new Intl.DateTimeFormat('vi-VN', { timeStyle: 'short' })

function previewTime(date, now, yesterday) {
  const minutes = Math.floor((now - date) / 60000)
  if (minutes < 0) return fullDate.format(date)
  if (minutes < 1) return 'Vừa xong'
  if (minutes < 60) return `${minutes} phút trước`
  if (minutes < 1440) return `${Math.floor(minutes / 60)} giờ trước`
  return date.toDateString() === yesterday ? `Hôm qua, ${clock.format(date)}` : fullDate.format(date)
}

export default function NotificationRows({ items, userId, store, preview = false, children }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000)
    return () => clearInterval(timer)
  }, [])
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).toDateString()
  return items.map((item, index) => {
    const date = new Date(item.created_at)
    const day = date.toDateString()
    const startsDay = !index || day !== new Date(items[index - 1].created_at).toDateString()
    const label = day === now.toDateString() ? 'Hôm nay' : day === yesterday ? 'Hôm qua' : dayFormat.format(date)
    const destination = notificationDestination(item, userId)
    const [Glyph, color] = types.get(item.type) || [Bell, 'var(--accent)']
    const content = <>
      <Avatar url={item.sender?.avatar_url} name={item.sender?.full_name || 'Gần'} />
      <span className="notification-copy">
        <strong>{item.title}</strong>
        {item.body && <span>{item.body}</span>}
        <time dateTime={item.created_at} title={fullDate.format(date)}>{preview ? previewTime(date, now, yesterday) : fullDate.format(date)}</time>
        {preview && !item.is_read && <span className="sr-only">Chưa đọc</span>}
      </span>
      <span className="notification-type" style={{ backgroundColor: color }} aria-hidden="true"><Glyph size={preview ? 13 : 14} /></span>
    </>
    return <Fragment key={item.notification_id}>
      {startsDay && <li className="notification-day" role="presentation"><span role="heading" aria-level={preview ? 3 : 2}>{label}</span></li>}
      <li className={item.is_read ? '' : 'is-unread'}>
        {destination ? <Link className="notification-content" to={destination} onClick={() => {
          if (!item.is_read) void store.mark(item.notification_id)
        }}>{content}</Link> : <div className="notification-content">{content}</div>}
        {children?.(item)}
      </li>
    </Fragment>
  })
}
