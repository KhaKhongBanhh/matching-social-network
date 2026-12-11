import GroupManagement from './GroupManagement.jsx'
import MessageActions from './MessageActions.jsx'
import { clearEditsFor } from './editRuntime.js'
import { managementDraftFor } from './groupManagementRuntime.js'
import TypingIndicator from './TypingIndicator.jsx'
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Avatar from '../../components/ui/Avatar.jsx'
import Icon from '../../components/ui/Icon.jsx'
import Button from '../../components/ui/Button.jsx'
import MessageAttachment from './MessageAttachment.jsx'
import MessageText from './MessageText.jsx'
import { useAuth } from '../auth/useAuth.js'
import { createInboxReader } from './inboxReader.js'
import { createMessageService, messagePath } from './messageService.js'
import MessageComposer from './MessageComposer.jsx'
import AiIcebreakerBar from './AiIcebreakerBar.jsx'
import { messageDrafts } from './messageRuntime.js'
import { createThreadReader } from './threadReader.js'
import { createReadStatusReader } from './readStatusReader.js'
import { createVisibleReads } from './visibleReads.js'
import { createThreadViewport } from './threadViewport.js'
import { MessageRealtimeContext } from './messageRealtimeContext.js'
import { useCall } from '../call/useCall.js'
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
function inboxTime(value) {
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return ''
  const days = Math.floor((Date.now() - date.getTime()) / 86400000)
  return days < 1 ? new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(date)
    : days < 7 ? `${days} ngày` : new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(date)
}
function Inbox({ service, viewerId, user, selectedId }) {
  const reader = useMemo(() => createInboxReader((page, signal) => service.inbox(page ?? 1, signal), row => row.conversation_id), [service])
  const state = useReader(reader), realtime = useContext(MessageRealtimeContext)
  const [query, setQuery] = useState(''), [unreadOnly, setUnreadOnly] = useState(false)
  useEffect(() => realtime?.listen(event => event.kind !== 'receipts' && reader.synchronize()), [realtime, reader])
  const rows = state.items.filter(row => (!unreadOnly || row.unread_count > 0)
    && identity(row, viewerId).name.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi')))
  return <section className="inbox-panel" aria-label="Hộp thư">
    <header className="inbox-heading"><Link className="inbox-account" to="/profile"><Avatar name={user.full_name} url={user.avatar_url} /><span>{user.full_name || 'Hộp thư của bạn'}</span></Link>
      <Link className="message-icon-button" to="/friends?tab=search" aria-label="Soạn tin nhắn mới" title="Soạn tin nhắn mới"><Icon name="compose" /></Link></header>
    <div className="inbox-title"><h1>Tin nhắn<span className="inbox-title-dot" /></h1><Link className="inbox-group-link" to="/messages/new"><Icon name="people" size={17} />Tạo nhóm</Link></div>
    <label className="inbox-search"><Icon name="search" size={19} /><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Tìm cuộc trò chuyện" aria-label="Tìm trong hội thoại đã tải" /></label>
    <div className="inbox-filters"><div role="group" aria-label="Lọc hội thoại"><button type="button" aria-pressed={!unreadOnly} onClick={() => setUnreadOnly(false)}>Tất cả</button><button type="button" aria-pressed={unreadOnly} onClick={() => setUnreadOnly(true)}>Chưa đọc</button></div><button className="message-icon-button" type="button" onClick={reader.refresh} aria-label="Làm mới hộp thư" title="Làm mới hộp thư"><Icon name="refresh" size={17} /></button></div>
    <ConnectionStatus syncing={state.syncing} error={state.syncError} retry={reader.synchronize} />
    <div className="inbox-scroll"><Status state={state} reader={reader} />
      {state.status === 'ready' && !state.items.length && <div className="inbox-empty"><Icon name="message" size={36} /><h2>Một lời chào, một kết nối</h2><p>Tìm một người bạn và bắt đầu trò chuyện.</p><Link className="button button--primary" to="/friends?tab=search">Nhắn tin cho bạn bè</Link></div>}
      {state.status === 'ready' && state.items.length > 0 && !rows.length && <p className="inbox-no-results">{query ? 'Không tìm thấy hội thoại trong danh sách đã tải.' : 'Bạn đã đọc hết tin nhắn.'}</p>}
      <ul className="inbox-list">{rows.map(row => {
        const { name, url } = identity(row, viewerId), selected = row.conversation_id === selectedId
        return <li key={row.conversation_id}><Link className={`${selected ? 'is-selected ' : ''}${row.unread_count > 0 ? 'is-unread' : ''}`} aria-current={selected ? 'page' : undefined} to={messagePath(row.conversation_id)}><Avatar name={name} url={url} />
          <div className="inbox-copy"><strong>{name}</strong><div className="inbox-preview"><span>{row.last_message?.sender_id === viewerId ? 'Bạn: ' : ''}{preview(row.last_message)}</span><span aria-hidden="true">·</span><time dateTime={row.last_message?.created_at || row.updated_at} title={time(row.last_message?.created_at || row.updated_at)}>{inboxTime(row.last_message?.created_at || row.updated_at)}</time></div></div>
          {row.unread_count > 0 && <span className="inbox-unread-dot" aria-label={`${row.unread_count} tin chưa đọc`} />}
        </Link></li>
      })}</ul>
      {state.moreError && <p role="alert">Chưa tải thêm được hội thoại.</p>}
      {state.next !== null && <Button className="inbox-load-more" variant="secondary" onClick={reader.more} disabled={state.loadingMore || state.syncing}>Tải thêm hội thoại</Button>}
    </div>
    <div className="inbox-footer"><Icon name="lock" size={13} /><span>Những câu chuyện, chỉ giữa chúng ta.</span></div>
  </section>
}
function Bubble({ message, own, service, conversationId, viewerId, receipt, group, readOnly, onRecalled, onEdited }) {
  const [revealed, setRevealed] = useState(false)
  if (message.type === 'SYSTEM') return <li className="message-system" data-message-id={message.message_id}><p>{preview(message)}</p><time dateTime={message.created_at}>{time(message.created_at)}</time></li>

  const isBlocked = !message.is_deleted && (message.moderation_status === 'BLOCKED' || message.moderation_label === 'LABEL_2')
  const isFlagged = !message.is_deleted && !isBlocked && (message.moderation_status === 'FLAGGED' || message.moderation_label === 'LABEL_1')

  return <li className={`message-row${own ? ' mine' : ''}`} data-message-id={message.message_id}>
    {!own && <Avatar name={message.sender?.full_name || 'Thành viên'} url={message.sender?.avatar_url} />}
    {own && !readOnly && ['TEXT', 'IMAGE', 'FILE'].includes(message.type) && <MessageActions message={message} viewerId={viewerId} conversationId={conversationId} service={service} onRecalled={onRecalled} onEdited={onEdited} />}
    <div className="message-stack">{!own && group && <small className="message-sender">{message.sender?.full_name || 'Thành viên'}</small>}
      <div className={`message-bubble${message.is_deleted ? ' is-deleted' : ''}${isBlocked ? ' is-moderated-blocked' : ''}${isFlagged ? ' is-moderated-flagged' : ''}`}>
        {isBlocked && (
          <div className="moderation-header blocked">
            <span className="moderation-tag">⛔ AI Cảnh báo: Ngôn từ căm thù / đe dọa</span>
            {message.moderation_score && <span className="moderation-score">({(message.moderation_score * 100).toFixed(0)}%)</span>}
          </div>
        )}
        {isFlagged && (
          <div className="moderation-header flagged">
            <span className="moderation-tag">⚠️ AI Cảnh báo: Từ ngữ xúc phạm / độc hại</span>
            {message.moderation_score && <span className="moderation-score">({(message.moderation_score * 100).toFixed(0)}%)</span>}
          </div>
        )}

        {message.is_deleted ? (
          <p>{preview(message)}</p>
        ) : isBlocked && !revealed ? (
          <div className="moderation-masked-box">
            <p className="moderation-masked-text">
              Tin nhắn này bị hệ thống AI phát hiện chứa ngôn từ thù ghét hoặc kích động. Đã được ẩn để bảo vệ bạn.
            </p>
            <button type="button" className="moderation-reveal-button" onClick={() => setRevealed(true)}>
              <Icon name="eye" size={14} /> Bấm để xem nội dung
            </button>
          </div>
        ) : (
          <>
            <p className={isBlocked ? 'moderation-revealed-text' : ''}>
              <MessageText content={preview(message)} />
            </p>
            {isBlocked && revealed && (
              <button type="button" className="moderation-hide-button" onClick={() => setRevealed(false)}>
                <Icon name="eyeOff" size={13} /> Ẩn lại
              </button>
            )}
          </>
        )}

        {!message.is_deleted && message.attachments.map(file => <MessageAttachment key={file.attachment_id} file={file} service={service} conversationId={conversationId} />)}
      </div>
      <div className="message-meta"><time dateTime={message.created_at}>{time(message.created_at)}</time>
        {!message.is_deleted && message.edit_version > 0 && <span className="message-edited" title={time(message.edited_at)}>Đã chỉnh sửa</span>}
        {own && !message.is_deleted && <div className="message-read-status">
          {receipt?.count > 0 && (group ? <details><summary>{receipt.count} người đã xem</summary>
            <ul>{receipt.readers.map(user => <li key={user.user_id}>{user.full_name}</li>)}</ul>
            {receipt.count > receipt.readers.length && <small>Và {receipt.count - receipt.readers.length} người khác</small>}
          </details> : <small>Đã xem</small>)}
        </div>}
      </div>
    </div>
  </li>
}
function ConversationEmpty() {
  return <section className="conversation-empty" aria-label="Chưa chọn hội thoại"><div className="conversation-empty-art"><Icon name="send" size={46} /><span className="empty-spark"><Icon name="spark" size={26} /></span></div><p className="empty-eyebrow">GẦN NHAU HƠN, TỪ MỘT LỜI CHÀO</p><h2>Câu chuyện bắt đầu từ bạn</h2><p>Chọn một cuộc trò chuyện hoặc gửi lời chào<br />để bắt đầu một kết nối mới.</p><Link className="button button--primary" to="/friends?tab=search">Soạn tin nhắn<Icon name="arrow" size={17} /></Link></section>
}
function Thread({ service, id, viewerId }) {
  const navigate = useNavigate(), wasGroup = useRef(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const infoButton = useRef(null), closeInfo = useRef(null)
  useEffect(() => { if (infoOpen) closeInfo.current?.focus() }, [infoOpen])
  function hideInfo() { setInfoOpen(false); infoButton.current?.focus() }
  function left() {
    messageDrafts.forThread(viewerId, id).clear()
    managementDraftFor(viewerId, id).clear()
    clearEditsFor(viewerId, id)
    navigate('/messages', { replace: true })
  }
  const reader = useMemo(() => createThreadReader(service, id), [service, id])
  const state = useReader(reader), viewport = useRef(null)
  useEffect(() => {
    if (state.detail?.type === 'GROUP') wasGroup.current = true
    if (wasGroup.current && state.error?.status === 404) {
      messageDrafts.forThread(viewerId, id).clear(); managementDraftFor(viewerId, id).clear(); clearEditsFor(viewerId, id)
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
      messageDrafts.forThread(viewerId, id).clear(); managementDraftFor(viewerId, id).clear(); clearEditsFor(viewerId, id)
      navigate('/messages', { replace: true }); return
    }
    if (event.kind === 'group' && event.conversation_id === id) return Promise.all([reader.refreshMetadata(), reader.sync()])
    if (event.kind === 'dating') {
      if (event.conversation_id === id) return Promise.all([reader.refreshMetadata(), reader.sync()])
      return
    }
    if (event.kind === 'resume') return Promise.all([reader.refreshMetadata(), reader.sync()])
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
        if (byId.get(node.dataset.messageId)?.sender_id === viewerId || byId.get(node.dataset.messageId)?.is_deleted) continue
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
  const person = state.detail ? identity(state.detail, viewerId) : { name: 'Hội thoại' }
  const otherMember = state.detail?.members?.find(m => m.user_id !== viewerId) || state.detail?.other_member
  const readOnly = state.detail?.dating_read_only === true
  const call = useCall()
  return <section className="thread-panel" aria-label={`Trò chuyện với ${person.name}`}>
    <header className="thread-header"><Link className="message-icon-button thread-back" to="/messages" aria-label="Về hộp thư"><Icon name="back" /></Link><Avatar name={person.name} url={person.url} /><div className="thread-identity"><h2>{person.name}</h2><span>{state.detail?.type === 'GROUP' ? `${state.detail.members.length} thành viên` : 'Cuộc trò chuyện của bạn'}</span></div>
      <div className="thread-header-actions">
        {state.detail?.type !== 'GROUP' && otherMember && !readOnly && (
          <button
            className="message-icon-button"
            type="button"
            onClick={() => call?.startCall({
              conversationId: id,
              recipient: {
                user_id: otherMember.user_id,
                full_name: person.name,
                avatar_url: person.url,
              },
              type: 'VIDEO',
            })}
            aria-label="Gọi video"
            title="Gọi video"
          >
            <Icon name="video" size={20} />
          </button>
        )}
        <button className="message-icon-button" type="button" disabled={sending} onClick={reader.refresh} aria-label="Làm mới hội thoại" title="Làm mới hội thoại"><Icon name="refresh" size={20} /></button>
        <button ref={infoButton} className="message-icon-button" type="button" aria-label="Thông tin hội thoại" title="Thông tin hội thoại" aria-expanded={infoOpen} aria-controls="conversation-info" onClick={() => infoOpen ? hideInfo() : setInfoOpen(true)}><Icon name="info" /></button>
      </div></header>
    <div className="thread-workspace"><div className="thread-chat">
      <div className="thread-status"><ConnectionStatus syncing={state.syncing} error={state.syncError} retry={reader.sync} /><Status state={state} reader={reader} /></div>
      {state.status === 'ready' && <>
        <div className="thread-scroll" ref={viewport} role="region" aria-label="Lịch sử tin nhắn" tabIndex={0} onScroll={event => scroll.capture(event.currentTarget)}>
          {state.next !== null && <Button className="thread-load-more" variant="secondary" onClick={reader.more} disabled={sending || state.loadingMore || state.syncing}>{state.loadingMore ? 'Đang tải…' : 'Tải tin cũ hơn'}</Button>}
          {state.moreError && <p role="alert">Chưa tải được tin cũ. Hãy thử lại.</p>}
          {receiptState.error && <div role="alert">Chưa tải được trạng thái đọc. <Button variant="secondary" onClick={receipts.refresh}>Thử tải trạng thái đọc</Button></div>}
          {readState.error && <div role="alert"><p>{readState.error}</p><Button variant="secondary" onClick={reads.retry}>Thử xác nhận đã đọc</Button></div>}
          <div className="thread-intro"><Avatar name={person.name} url={person.url} /><h3>{person.name}</h3><p>{state.detail?.type === 'GROUP' ? 'Một không gian để cùng chia sẻ.' : 'Mỗi kết nối, một câu chuyện.'}</p></div>
          {state.items.length ? <ol className="thread-messages">{state.items.map(message => <Bubble receipt={receiptState.items[message.message_id]} group={state.detail?.type === 'GROUP'} readOnly={readOnly} service={service} conversationId={id} viewerId={viewerId} key={message.message_id} message={message} own={message.sender_id === viewerId}
            onRecalled={ids => { reader.mergeRecalled(ids); void reader.sync(); requestAnimationFrame(() => viewport.current?.focus({ preventScroll: true })) }}
            onEdited={row => { reader.mergeEdited(row); void reader.sync() }} />)}</ol> : <p className="thread-no-messages">{readOnly ? 'Chưa có tin nhắn trong hội thoại này.' : 'Gửi lời chào đầu tiên nhé!'}</p>}
        </div>
        {scrollState.newCount > 0 && <Button className="thread-new-messages" variant="secondary" onClick={() => scroll.latest(viewport.current)}>{scrollState.newCount} tin mới · Xem tin mới</Button>}
        {readOnly ? <p className="thread-dating-closed" role="status"><Icon name="lock" />Hai bạn đã hủy tương hợp. Hội thoại chỉ còn để xem lại.</p> : <>
          <TypingIndicator id={id} viewerId={viewerId} detail={state.detail} />
          {state.detail?.type !== 'GROUP' && otherMember?.user_id && (
            <AiIcebreakerBar
              targetUserId={otherMember.user_id}
              targetName={person.name}
              isEmptyThread={state.items.length === 0}
              onSelectText={sentence => draft.set({
                content: sentence,
                error: null,
                notice: '✨ Đã điền gợi ý từ AI GraphRAG — bấm Enter để gửi!',
              })}
            />
          )}
          <MessageComposer service={service} id={id} viewerId={viewerId} disabled={state.loadingMore} onConfirmed={reader.mergeConfirmed} />
        </>}
      </>}
    </div>
    {infoOpen && <aside id="conversation-info" className="conversation-info" aria-label="Thông tin hội thoại" onKeyDown={event => { if (event.key === 'Escape' && !event.target.closest('dialog')) { event.stopPropagation(); hideInfo() } }}>
      <div className="conversation-info-heading"><h3>Thông tin</h3><button ref={closeInfo} className="message-icon-button" type="button" onClick={hideInfo} aria-label="Đóng thông tin"><Icon name="close" /></button></div>
      <div className="conversation-info-profile"><Avatar name={person.name} url={person.url} /><strong>{person.name}</strong></div>
      {state.detail?.type === 'GROUP' ? <><h4>Thành viên nhóm ({state.detail.members.length})</h4><ul className="group-members">{state.detail.members.map(member => <li key={member.user_id}><Avatar name={member.full_name} url={member.avatar_url} /><div><strong>{member.full_name}</strong><small>{member.role === 'ADMIN' ? 'Quản trị viên' : 'Thành viên'}</small></div></li>)}</ul><GroupManagement detail={state.detail} viewerId={viewerId} service={service} onReload={() => { void reader.refreshMetadata(); void reader.sync() }} onLeft={left} /></> :
        <p className="conversation-info-note">{readOnly
          ? 'Bạn có thể xem lại các tin nhắn, ảnh và tệp đã chia sẻ.'
          : 'Bạn có thể gửi tin nhắn, chia sẻ ảnh và tệp PDF trong cuộc trò chuyện này.'}</p>}
    </aside>}
    </div>
  </section>
}

export default function MessagesPage() {
  const { conversationId } = useParams(), { user, request } = useAuth()
  const service = useMemo(() => createMessageService({ request }), [request])
  if (!user?.user_id || (conversationId && !messagePath(conversationId))) return <section><h1>Hội thoại không khả dụng.</h1><Link to="/messages">Về hộp thư</Link></section>
  return <div className={`messages-layout${conversationId ? ' has-thread' : ''}`}>
    <Inbox key={user.user_id} viewerId={user.user_id} user={user} service={service} selectedId={conversationId} />
    {conversationId ? <Thread key={`${user.user_id}:${conversationId}`} id={conversationId} viewerId={user.user_id} service={service} /> : <ConversationEmpty />}
  </div>
}
