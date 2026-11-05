import GroupManagement from './GroupManagement.jsx'
import { managementDraftFor } from './groupManagementRuntime.js'
import TypingIndicator from './TypingIndicator.jsx'
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Avatar from '../../components/ui/Avatar.jsx'
import Button from '../../components/ui/Button.jsx'
import MessageAttachment from './MessageAttachment.jsx'
import { useAuth } from '../auth/useAuth.js'
import { createInboxReader } from './inboxReader.js'
import { createMessageService, messagePath } from './messageService.js'
import MessageComposer from './MessageComposer.jsx'
import { messageDrafts } from './messageRuntime.js'
import { createThreadReader } from './threadReader.js'
import { createReadStatusReader } from './readStatusReader.js'
import { createVisibleReads } from './visibleReads.js'
import { createThreadViewport } from './threadViewport.js'
import { MessageRealtimeContext } from './messageRealtimeContext.js'
import './messages.css'

const formatter = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' })
const time = value => Number.isFinite(Date.parse(value)) ? formatter.format(new Date(value)) : ''
const typeLabels = { IMAGE: 'Hình ảnh', VIDEO: 'Video', FILE: 'Tệp đính kèm', AUDIO: 'Âm thanh', SYSTEM: 'Thông báo hệ thống' }
function preview(message) {
  if (!message) return 'Chưa có tin nhắn'
  return message.is_deleted ? 'Tin nhắn đã được thu hồi' : message.content || typeLabels[message.type] || 'Tin nhắn'
}
function identity(conv, viewerId) {
  if (conv.type === 'GROUP') return { name: conv.name || 'Nhóm trò chuyện', url: conv.avatar_url }
  const other = conv.other_member || conv.members?.find(member => member && member.user_id !== viewerId)
  return { name: other?.full_name || 'Hội thoại cá nhân', url: other?.avatar_url }
}
function useReader(reader) {
  const state = useSyncExternalStore(reader.subscribe, reader.getSnapshot)
  useEffect(() => { void reader.start(); return () => reader.dispose() }, [reader])
  return state
}
function Status({ state, reader }) {
  if (state.status === 'idle' || state.status === 'loading') return <p role="status">Đang tải…</p>
  if (!state.error) return null
  return <div role="alert" className="feed-error"><p>{[403,404].includes(state.error.status) ? 'Hội thoại không khả dụng.' : 'Chưa tải được dữ liệu.'}</p><Button onClick={reader.refresh}>Thử lại</Button></div>
}
const offline = { status: 'offline' }
const noSubscription = () => () => {}
function ConnectionStatus({ syncing, error, retry }) {
  const realtime = useContext(MessageRealtimeContext)
  const connection = useSyncExternalStore(realtime?.subscribe || noSubscription, realtime?.getSnapshot || (() => offline))
  const labels = { offline: 'Mất kết nối trực tiếp', connecting: 'Đang kết nối…', syncing: 'Đang đồng bộ…', connected: 'Đã kết nối trực tiếp' }
  return <div className="message-connection"><span role="status">{syncing ? labels.syncing : labels[connection.status]}</span>
    {connection.status === 'offline' && <Button variant="secondary" onClick={() => realtime?.reconnect()}>Kết nối lại</Button>}
    {error && <div role="alert"><p>Chưa đồng bộ được dữ liệu mới.</p><Button variant="secondary" onClick={retry}>Đồng bộ lại</Button></div>}
  </div>
}
function Inbox({ service, viewerId }) {
  const reader = useMemo(() => createInboxReader((page, signal) => service.inbox(page ?? 1, signal), row => row.conversation_id), [service])
  const state = useReader(reader), realtime = useContext(MessageRealtimeContext)
  useEffect(() => realtime?.listen(event => event.kind !== 'receipts' && reader.synchronize()), [realtime, reader])
  return <section className="messages-page"><p className="eyebrow">HỘP THƯ</p><header><h1>Tin nhắn</h1><Link className="button button--secondary" to="/messages/new">Tạo nhóm</Link><Button variant="secondary" onClick={reader.refresh}>Làm mới</Button></header>
    <ConnectionStatus syncing={state.syncing} error={state.syncError} retry={reader.synchronize} />
    <Status state={state} reader={reader} />
    {state.status === 'ready' && !state.items.length && <div className="inbox-empty"><p>Bạn chưa có hội thoại nào.</p><Link className="button button--secondary" to="/friends?tab=search">Tìm người để nhắn tin</Link></div>}
    <ul className="inbox-list">{state.items.map(row => {
      const { name, url } = identity(row, viewerId)
      return <li key={row.conversation_id}><Link to={messagePath(row.conversation_id)}><Avatar name={name} url={url} />
        <div className="inbox-copy"><strong>{name}</strong><span>{preview(row.last_message)}</span></div>
        <div className="inbox-meta"><time>{time(row.last_message?.created_at || row.updated_at)}</time>{row.unread_count > 0 && <span>{row.unread_count} chưa đọc</span>}</div>
      </Link></li>
    })}</ul>
    {state.moreError && <p role="alert">Chưa tải thêm được hội thoại.</p>}
    {state.next !== null && <Button variant="secondary" onClick={reader.more} disabled={state.loadingMore || state.syncing}>Tải thêm hội thoại</Button>}
  </section>
}
function Bubble({ message, own, service, conversationId, receipt, group }) {
  return <li className={own ? 'mine' : ''} data-message-id={message.message_id}>
    <small>{own ? 'Bạn' : message.sender?.full_name || 'Thành viên'}</small><p>{preview(message)}</p>
    {!message.is_deleted && message.attachments.map(file => <MessageAttachment key={file.attachment_id}
      file={file} service={service} conversationId={conversationId} />)}<time dateTime={message.created_at}>{time(message.created_at)}</time>
    {own && !message.is_deleted && <div className="message-read-status">
      {receipt?.count > 0 && (group ? <details><summary>{receipt.count} người đã xem</summary>
        <ul>{receipt.readers.map(user => <li key={user.user_id}>{user.full_name}</li>)}</ul>
        {receipt.count > receipt.readers.length && <small>Và {receipt.count - receipt.readers.length} người khác</small>}
      </details> : <small>Đã xem</small>)}
    </div>}
  </li>
}
function Thread({ service, id, viewerId }) {
  const navigate = useNavigate(), wasGroup = useRef(false)
  function left() {
    messageDrafts.forThread(viewerId, id).clear()
    managementDraftFor(viewerId, id).clear()
    navigate('/messages', { replace: true })
  }
  const reader = useMemo(() => createThreadReader(service, id), [service, id])
  const state = useReader(reader), viewport = useRef(null)
  useEffect(() => {
    if (state.detail?.type === 'GROUP') wasGroup.current = true
    if (wasGroup.current && state.error?.status === 404) {
      messageDrafts.forThread(viewerId, id).clear(); managementDraftFor(viewerId, id).clear()
      navigate('/messages', { replace: true })
    }
  }, [state.detail, state.error, navigate, viewerId, id])

  const receipts = useMemo(() => createReadStatusReader(service, id), [service, id])
  const receiptState = useSyncExternalStore(receipts.subscribe, receipts.getSnapshot)
  const ownIds = JSON.stringify(state.status === 'ready' ? state.items.filter(row => row.sender_id === viewerId && !row.is_deleted).map(row => row.message_id) : [])
  useEffect(() => { receipts.activate(); return () => receipts.dispose() }, [receipts])
  useEffect(() => { receipts.setIds(JSON.parse(ownIds)) }, [receipts, ownIds])

  const scroll = useMemo(() => createThreadViewport(), [])
  const scrollState = useSyncExternalStore(scroll.subscribe, scroll.getSnapshot)
  const realtime = useContext(MessageRealtimeContext)
  const reads = useMemo(() => createVisibleReads(service, id), [service, id])
  const readState = useSyncExternalStore(reads.subscribe, reads.getSnapshot)
  const draft = useMemo(() => messageDrafts.forThread(viewerId, id), [viewerId, id])
  const composer = useSyncExternalStore(draft.subscribe, draft.getSnapshot)
  const sending = ['sending', 'checking'].includes(composer.phase)
  const { version, kind, incomingTotal, status } = state
  useEffect(() => { reads.activate(); return () => reads.dispose() }, [reads])
  useEffect(() => realtime?.listen(event => {
    if (!event.conversation_id || event.conversation_id === id) void receipts.refresh()
  }), [realtime, receipts, id])
  useEffect(() => realtime?.listen(event => {
    if (event.kind === 'left' && event.conversation_id === id) {
      messageDrafts.forThread(viewerId, id).clear(); managementDraftFor(viewerId, id).clear()
      navigate('/messages', { replace: true }); return
    }
    if (event.kind === 'group' && event.conversation_id === id) return Promise.all([reader.refreshMetadata(), reader.sync()])
    if (event.kind === 'receipts') return
    if (event.kind === 'read' || (event.conversation_id && event.conversation_id !== id)) return
    if (event.kind === 'reset') return reader.refresh()
    return reader.sync()
  }), [realtime, reader, id, viewerId, navigate])
  useLayoutEffect(() => {
    if (viewport.current && status === 'ready') scroll.apply(viewport.current, { kind, incomingTotal })
  }, [version, status, kind, incomingTotal, scroll])
  useEffect(() => {
    const box = viewport.current
    if (!box || state.status !== 'ready') return
    let frame = null
    const byId = new Map(state.items.map(row => [row.message_id, row]))
    function scan() {
      frame = null
      if (document.visibilityState !== 'visible' || !document.hasFocus()) return
      const root = box.getBoundingClientRect(), ids = []
      for (const node of box.querySelectorAll('[data-message-id]')) {
        if (byId.get(node.dataset.messageId)?.sender_id === viewerId) continue
        const rect = node.getBoundingClientRect()
        if (rect.bottom > Math.max(root.top, 0) && rect.top < Math.min(root.bottom, innerHeight)) ids.push(node.dataset.messageId)
      }
      void reads.visible(ids)
    }
    function schedule() { if (frame === null) frame = requestAnimationFrame(scan) }
    schedule(); box.addEventListener('scroll', schedule); window.addEventListener('scroll', schedule)
    window.addEventListener('resize', schedule); window.addEventListener('focus', schedule); document.addEventListener('visibilitychange', schedule)
    return () => { if (frame !== null) cancelAnimationFrame(frame); box.removeEventListener('scroll', schedule); window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule); window.removeEventListener('focus', schedule); document.removeEventListener('visibilitychange', schedule) }
  }, [state.items, state.status, viewerId, reads])
  return <section className="messages-page"><Link className="text-link" to="/messages">← Về hộp thư</Link>
    <header><h1>{state.detail ? identity(state.detail, viewerId).name : 'Hội thoại'}</h1><Button variant="secondary" disabled={sending} onClick={reader.refresh}>Làm mới</Button></header>
    <ConnectionStatus syncing={state.syncing} error={state.syncError} retry={reader.sync} />
    <Status state={state} reader={reader} />
    {state.detail?.type === 'GROUP' && <details className="group-members"><summary>Thành viên nhóm ({state.detail.members.length})</summary>
      <ul>{state.detail.members.map(member => <li key={member.user_id}>{member.full_name}{member.role === 'ADMIN' ? ' · Quản trị viên' : ''}</li>)}</ul>
      <GroupManagement detail={state.detail} viewerId={viewerId} service={service} onReload={() => { void reader.refreshMetadata(); void reader.sync() }} onLeft={left} />
    </details>}
    {state.status === 'ready' && <>
      {state.next !== null && <Button variant="secondary" onClick={reader.more} disabled={sending || state.loadingMore || state.syncing}>{state.loadingMore ? 'Đang tải…' : 'Tải tin cũ hơn'}</Button>}
      {state.moreError && <p role="alert">Chưa tải được tin cũ. Hãy thử lại.</p>}
      {receiptState.error && <div role="alert">Chưa tải được trạng thái đọc. <Button variant="secondary" onClick={receipts.refresh}>Thử tải trạng thái đọc</Button></div>}
      {readState.error && <div role="alert"><p>{readState.error}</p><Button variant="secondary" onClick={reads.retry}>Thử xác nhận đã đọc</Button></div>}
      <div className="thread-scroll" ref={viewport} role="region" aria-label="Lịch sử tin nhắn" tabIndex={0}
        onScroll={event => scroll.capture(event.currentTarget)}>
        {state.items.length ? <ol className="thread-messages">{state.items.map(message => <Bubble receipt={receiptState.items[message.message_id]} group={state.detail?.type === 'GROUP'} service={service} conversationId={id} key={message.message_id} message={message} own={message.sender_id === viewerId} />)}</ol> : <p>Hội thoại chưa có tin nhắn.</p>}
      </div>
      {scrollState.newCount > 0 && <Button variant="secondary" onClick={() => scroll.latest(viewport.current)}>{scrollState.newCount} tin mới · Xem tin mới</Button>}
      <TypingIndicator id={id} viewerId={viewerId} detail={state.detail} />
      <MessageComposer service={service} id={id} viewerId={viewerId} disabled={state.loadingMore}
        onConfirmed={reader.mergeConfirmed} />
    </>}
  </section>
}
export default function MessagesPage() {
  const { conversationId } = useParams(), { user, request } = useAuth()
  const service = useMemo(() => createMessageService({ request }), [request])
  if (!user?.user_id || (conversationId && !messagePath(conversationId))) return <section><h1>Hội thoại không khả dụng.</h1><Link to="/messages">Về hộp thư</Link></section>
  return conversationId ? <Thread key={`${user.user_id}:${conversationId}`} id={conversationId} viewerId={user.user_id} service={service} />
    : <Inbox key={user.user_id} viewerId={user.user_id} service={service} />
}
