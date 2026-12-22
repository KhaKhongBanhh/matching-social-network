import { useMutedChats, visibleUnread } from '../features/messages/chatMute.js'
import { useContext, useEffect, useMemo, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { navigation } from '../app/navigation.js'
import Icon from '../components/ui/Icon.jsx'
import { useAuth } from '../features/auth/useAuth.js'
import { dating } from '../features/dating/datingService.js'
import { MessageRealtimeContext } from '../features/messages/messageRealtimeContext.js'
import { createMessageService } from '../features/messages/messageService.js'

const inboxChanges = ['messages', 'read', 'reset', 'group', 'left', 'recall', 'access', 'resume']
const matchChanges = ['dating', 'access', 'resume']

function useSidebarCount(load, kinds) {
  const realtime = useContext(MessageRealtimeContext)
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!realtime) return
    const controller = new AbortController()
    const { signal } = controller
    let running = false, queued = false

    async function refresh() {
      if (running) {
        queued = true
        return
      }
      running = true
      do {
        queued = false
        try {
          const next = await load(signal)
          if (!signal.aborted) setCount(next)
        } catch { /* Retry on the next relevant event or reconnect. */ }
      } while (queued && !signal.aborted)
      running = false
    }

    const stop = realtime.listen(event => { if (kinds.includes(event.kind)) return refresh() })
    void refresh()
    return () => { stop(); controller.abort() }
  }, [realtime, load, kinds])

  return count
}

export default function PrimaryNavigation() {
  const { request, user } = useAuth()
  const service = useMemo(() => createMessageService({ request }), [request])
  const muted = useMutedChats(user?.user_id)
  const countMessages = useMemo(() => signal => visibleUnread(service, muted, signal), [service, muted])
  const unread = useSidebarCount(countMessages, inboxChanges)
  const matches = useSidebarCount(dating.matchCount, matchChanges)

  return <nav className="primary-nav" aria-label="Điều hướng chính">
    {navigation.map(({ to, label, icon }) => {
      const count = to === '/messages' ? unread : to === '/dating' ? matches : 0
      const description = to === '/messages' ? 'tin nhắn chưa đọc' : 'người đã tương hợp'
      return <NavLink key={to} to={to} aria-label={count ? `${label}, ${count} ${description}` : label}
        end={to === '/'} className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`}>
        <Icon name={icon} /><span className="nav-label" aria-hidden="true">{label}</span>
        {count > 0 && <span className="nav-count" aria-hidden="true">{count > 99 ? '99+' : count}</span>}
      </NavLink>
    })}
    <NavLink to="/profile" className={({ isActive }) => `nav-item mobile-profile${isActive ? ' is-active' : ''}`} aria-label="Cá nhân"><Icon name="person" /><span className="nav-label" aria-hidden="true">Cá nhân</span></NavLink>
  </nav>
}
