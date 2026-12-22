import { useMutedChats } from './chatMute.js'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { useTopbarPopover } from '../../components/ui/useTopbarPopover.js'
import { useAuth } from '../auth/useAuth.js'
import { InboxConversationContent, MessageLoadStatus, MessageThread } from './MessagesPage.jsx'
import { createMessageService, messagePath } from './messageService.js'
import { useMessageInbox } from './useMessageReader.js'
import './quick-messages.css'

const desktopQuery = '(min-width: 761px)'

function RecentConversations({ id, service, viewerId, onSelect }) {
  const muted = useMutedChats(viewerId)
  const { state, reader } = useMessageInbox(service)
  const heading = useRef(null)

  function retry(load) {
    heading.current?.focus({ preventScroll: true })
    void load()
  }

  return <section id={id} className="quick-inbox" aria-labelledby={`${id}-title`}>
    <header className="quick-inbox-heading"><h2 id={`${id}-title`} ref={heading} tabIndex={-1}>Tin nhắn</h2></header>
    <div className="quick-inbox-body">
      <MessageLoadStatus state={state} onRetry={() => retry(reader.refresh)} />
      {state.syncError && <div className="quick-inbox-status" role="alert">
        <p>Chưa cập nhật được danh sách.</p><Button variant="secondary" onClick={() => retry(reader.synchronize)}>Thử lại</Button>
      </div>}
      {state.status === 'ready' && !state.items.length && <p className="quick-inbox-status">Bạn chưa có cuộc trò chuyện nào.</p>}
      {state.items.length > 0 && <ul className="inbox-list quick-inbox-list">
        {state.items.slice(0, 8).map(row => <li key={row.conversation_id}>
          <Link className={row.unread_count > 0 && !muted.has(row.conversation_id) ? 'is-unread' : undefined} to={messagePath(row.conversation_id)}
            onClick={event => onSelect(event, row)}><InboxConversationContent row={row} viewerId={viewerId} /></Link>
        </li>)}
      </ul>}
    </div>
    <Link className="quick-inbox-all" to="/messages" aria-label="Xem tất cả tin nhắn">Xem tất cả<Icon name="arrow" size={17} /></Link>
  </section>
}

function QuickInboxButton({ trigger, service, viewerId, onOpenThread }) {
  const { open, setOpen, panelId, container } = useTopbarPopover(trigger)

  function select(event, row) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (window.matchMedia(desktopQuery).matches) {
      event.preventDefault()
      onOpenThread(row)
    }
    setOpen(false)
  }

  return <div className="quick-inbox-anchor" ref={container}>
    <button className="icon-button quick-inbox-trigger" ref={trigger} type="button" aria-label="Tin nhắn"
      aria-expanded={open} aria-controls={open ? panelId : undefined} onClick={() => setOpen(value => !value)}>
      <Icon name="message" />
    </button>
    {open && <RecentConversations id={panelId} service={service} viewerId={viewerId} onSelect={select} />}
  </div>
}

function SessionQuickMessages({ viewerId, request }) {
  const { key } = useLocation()
  const navigate = useNavigate()
  const service = useMemo(() => createMessageService({ request }), [request])
  const [conversation, setConversation] = useState(null)
  const [collapsed, setCollapsed] = useState(false)
  const trigger = useRef(null), dock = useRef(null), toggle = useRef(null)
  const conversationId = conversation?.conversation_id

  useLayoutEffect(() => { if (conversation) toggle.current?.focus({ preventScroll: true }) }, [conversation])
  useEffect(() => {
    if (!conversationId) return
    const viewport = window.matchMedia(desktopQuery)
    function moveToFullThread() {
      if (!viewport.matches) navigate(messagePath(conversationId))
    }
    viewport.addEventListener('change', moveToFullThread)
    moveToFullThread()
    return () => viewport.removeEventListener('change', moveToFullThread)
  }, [conversationId, navigate])

  const closeThread = useCallback(() => {
    if (dock.current?.contains(document.activeElement)) trigger.current?.focus({ preventScroll: true })
    setConversation(null)
  }, [])

  return <>
    <QuickInboxButton key={key} trigger={trigger} service={service} viewerId={viewerId} onOpenThread={row => {
      setCollapsed(false)
      setConversation(row)
    }} />
    {conversation && <div className="floating-chat" data-collapsed={collapsed} ref={dock} onKeyDown={event => {
      if (event.key !== 'Escape' || event.defaultPrevented || event.target.closest('dialog')) return
      event.preventDefault()
      closeThread()
    }}>
      <MessageThread key={conversationId} service={service} id={conversationId} viewerId={viewerId} toggleRef={toggle}
        floating={{ summary: conversation, collapsed, onToggle: () => setCollapsed(value => !value), onClose: closeThread }} />
    </div>}
  </>
}

export default function QuickMessages() {
  const { status, user, request } = useAuth()
  if (status !== 'authenticated' || !user?.user_id) return null
  return <SessionQuickMessages key={user.user_id} viewerId={user.user_id} request={request} />
}
