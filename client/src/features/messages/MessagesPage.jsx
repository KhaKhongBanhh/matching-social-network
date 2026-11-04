import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useParams } from 'react-router-dom'
import Avatar from '../../components/ui/Avatar.jsx'
import Button from '../../components/ui/Button.jsx'
import { resolveMediaUrl } from '../../services/mediaUrl.js'
import { useAuth } from '../auth/useAuth.js'
import { createInboxReader } from './inboxReader.js'
import { createMessageService, messagePath } from './messageService.js'
import MessageComposer from './MessageComposer.jsx'
import { messageDrafts } from './messageRuntime.js'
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
function Inbox({ service, viewerId }) {
  const reader = useMemo(() => createInboxReader((page, signal) => service.inbox(page ?? 1, signal), row => row.conversation_id), [service])
  const state = useReader(reader)
  return <section className="messages-page"><p className="eyebrow">HỘP THƯ</p><header><h1>Tin nhắn</h1><Button variant="secondary" onClick={reader.refresh}>Làm mới</Button></header>
    <Status state={state} reader={reader} />
    {state.status === 'ready' && !state.items.length && <p>Bạn chưa có hội thoại nào.</p>}
    <ul className="inbox-list">{state.items.map(row => {
      const { name, url } = identity(row, viewerId)
      return <li key={row.conversation_id}><Link to={messagePath(row.conversation_id)}><Avatar name={name} url={url} />
        <div className="inbox-copy"><strong>{name}</strong><span>{preview(row.last_message)}</span></div>
        <div className="inbox-meta"><time>{time(row.last_message?.created_at || row.updated_at)}</time>{row.unread_count > 0 && <span>{row.unread_count} chưa đọc</span>}</div>
      </Link></li>
    })}</ul>
    {state.moreError && <p role="alert">Chưa tải thêm được hội thoại.</p>}
    {state.next !== null && <Button variant="secondary" onClick={reader.more} disabled={state.loadingMore}>Tải thêm hội thoại</Button>}
  </section>
}
function Bubble({ message, own }) {
  return <li className={own ? 'mine' : ''} data-message-id={message.message_id}>
    <small>{own ? 'Bạn' : message.sender?.full_name || 'Thành viên'}</small><p>{preview(message)}</p>
    {!message.is_deleted && message.attachments.map(file => {
      const url = resolveMediaUrl(file.url, import.meta.env.VITE_API_BASE_URL || '/api')
      return url && <a key={file.attachment_id} href={url} target="_blank" rel="noopener noreferrer">{file.file_name || 'Mở tệp đính kèm'}</a>
    })}<time dateTime={message.created_at}>{time(message.created_at)}</time>
  </li>
}
function Thread({ service, id, viewerId }) {
  const reader = useMemo(() => createInboxReader(async (cursor, signal) => {
    const [page, detail] = await Promise.all([service.history(id, cursor, signal), cursor ? null : service.detail(id, signal)])
    return { ...page, detail }
  }, message => message.message_id, true), [service, id])
  const state = useReader(reader), viewport = useRef(null), previous = useRef(null), sent = useRef(false)
  const draft = useMemo(() => messageDrafts.forThread(viewerId, id), [viewerId, id])
  const composer = useSyncExternalStore(draft.subscribe, draft.getSnapshot)
  const sending = ['sending', 'checking'].includes(composer.phase)
  const [receipt, setReceipt] = useState(null)
  const batch = state.batch
  useEffect(() => {
    if (!batch?.length) return
    const ids = batch.filter(item => item.sender_id !== viewerId).map(item => item.message_id)
    const controller = new AbortController()
    async function confirmRead() {
      try {
        if (ids.length) await service.acknowledge(id, ids, controller.signal)
        if (!controller.signal.aborted) setReceipt({ batch, failed: false })
      } catch { if (!controller.signal.aborted) setReceipt({ batch, failed: true }) }
    }
    void confirmRead()
    return () => controller.abort()
  }, [batch, service, id, viewerId])
  useLayoutEffect(() => {
    const box = viewport.current
    if (!box || !batch) return
    const before = previous.current
    box.scrollTop = sent.current ? box.scrollHeight : before ? before.top + box.scrollHeight - before.height : box.scrollHeight
    sent.current = false
    previous.current = null
  }, [batch, state.items])
  function older() {
    const box = viewport.current
    previous.current = { height: box.scrollHeight, top: box.scrollTop }
    void reader.more()
  }
  const pendingRead = batch?.length > 0 && receipt?.batch !== batch
  const failedRead = receipt?.batch === batch && receipt?.failed
  return <section className="messages-page"><Link className="text-link" to="/messages">← Về hộp thư</Link>
    <header><h1>{state.detail ? identity(state.detail, viewerId).name : 'Hội thoại'}</h1><Button variant="secondary" disabled={sending} onClick={() => { previous.current = null; void reader.refresh() }}>Làm mới</Button></header>
    <Status state={state} reader={reader} />
    {state.status === 'ready' && <>
      {state.next !== null && <Button variant="secondary" onClick={older} disabled={sending || state.loadingMore || pendingRead || failedRead}>{state.loadingMore ? 'Đang tải…' : 'Tải tin cũ hơn'}</Button>}
      {state.moreError && <p role="alert">Chưa tải được tin cũ. Hãy thử lại.</p>}
      {failedRead && <p role="alert">Chưa xác nhận trạng thái đã đọc. Hãy làm mới để kiểm tra lại.</p>}
      <div className="thread-scroll" ref={viewport} role="region" aria-label="Lịch sử tin nhắn" tabIndex={0}
        onScroll={event => { if (previous.current) previous.current.top = event.currentTarget.scrollTop }}>
        {state.items.length ? <ol className="thread-messages">{state.items.map(message => <Bubble key={message.message_id} message={message} own={message.sender_id === viewerId} />)}</ol> : <p>Hội thoại chưa có tin nhắn.</p>}
      </div>
      <MessageComposer service={service} id={id} viewerId={viewerId} disabled={state.loadingMore}
        onConfirmed={message => { sent.current = true; previous.current = null; reader.mergeConfirmed(message) }} />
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
