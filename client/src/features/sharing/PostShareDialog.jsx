import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { createPortal } from 'react-dom'
import Avatar from '../../components/ui/Avatar.jsx'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { trapDialogTab } from '../../components/ui/dialogFocus.js'
import { messagePath } from '../messages/messageService.js'
import { conversationIdentity, matchingConversations } from './postShare.js'
import './sharing.css'

export default function PostShareDialog({ registry, postId, userId, onClose }) {
  const [store] = useState(() => registry.forPost(postId))
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const list = useSyncExternalStore(store.inbox.subscribe, store.inbox.getSnapshot)
  const dialog = useRef(null), closeButton = useRef(null), linkInput = useRef(null), alive = useRef(false), copying = useRef(false), id = useId()
  const [query, setQuery] = useState(''), [copyStatus, setCopyStatus] = useState(null)
  const busy = ['sending', 'checking'].includes(state.phase)
  const locked = busy || Boolean(state.pending || state.receipt)
  const rows = matchingConversations(list.items, query, userId), remaining = store.remaining(state.note)
  useEffect(() => {
    alive.current = true
    const node = dialog.current, previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    node.showModal(); closeButton.current?.focus({ preventScroll: true }); store.start()
    return () => { alive.current = false; store.dispose(); node.close(); document.body.style.overflow = previousOverflow }
  }, [store])
  async function copy() {
    if (copying.current) return
    copying.current = true; setCopyStatus(null)
    try { await navigator.clipboard.writeText(store.url); if (alive.current) setCopyStatus('Đã sao chép liên kết.') }
    catch { if (alive.current) { setCopyStatus('Chưa sao chép được. Bạn có thể chọn và sao chép liên kết bên dưới.'); linkInput.current?.focus(); linkInput.current?.select() } }
    finally { copying.current = false }
  }
  function dismiss() {
    if (busy) return
    // Close the native modal before focusing its trigger; the background is
    // otherwise still inert when PostShareButton attempts to restore focus.
    dialog.current.close(); onClose()
  }
  return createPortal(<dialog ref={dialog} className="post-share-dialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-privacy`} onKeyDown={trapDialogTab} onCancel={event => { event.preventDefault(); dismiss() }}>
    <header className="share-heading"><div><p className="eyebrow">GỬI MỘT CÂU CHUYỆN</p><h2 id={`${id}-title`}>Chia sẻ bài viết</h2></div><button ref={closeButton} type="button" className="icon-button" aria-label="Đóng chia sẻ" disabled={busy} onClick={dismiss}><Icon name="close" /></button></header>
    <p id={`${id}-privacy`} className="share-privacy"><Icon name="lock" size={16} />Người nhận chỉ xem được khi có quyền truy cập bài gốc.</p>
    <section className="share-link-section" aria-label="Sao chép liên kết">
      <label htmlFor={`${id}-link`}>Liên kết bài viết</label>
      <div className="share-link-row"><input ref={linkInput} id={`${id}-link`} value={store.url} readOnly onFocus={event => event.target.select()} /><Button variant="secondary" disabled={state.sourceStatus !== 'ready'} onClick={copy}><Icon name="link" size={17} />Sao chép</Button></div>
      {copyStatus && <p role="status">{copyStatus}</p>}
    </section>
    {['idle', 'loading'].includes(state.sourceStatus) && <p role="status">Đang kiểm tra bài viết…</p>}
    {state.sourceError && <div className="feed-error" role="alert"><p>{[403, 404].includes(state.sourceError.status) ? 'Bài viết đã bị xóa hoặc bạn không còn quyền xem.' : 'Chưa kiểm tra được bài viết. Hãy thử lại.'}</p><Button variant="secondary" onClick={store.readSource}>Kiểm tra bài viết</Button></div>}
    {state.receipt ? <section className="share-success" role="status"><Icon name="check" size={28} /><h3>{state.receipt.recalled ? 'Tin nhắn đã được thu hồi' : 'Đã gửi bài viết'}</h3><p>{state.receipt.name}</p><Link className="text-link" to={messagePath(state.receipt.conversationId)} onClick={dismiss}>Mở cuộc trò chuyện<Icon name="arrow" size={17} /></Link><Button variant="secondary" onClick={store.reset}>Gửi vào hội thoại khác</Button></section> : <>
      <section className="share-conversations" aria-labelledby={`${id}-conversations`}>
        <h3 id={`${id}-conversations`}>Gửi qua tin nhắn</h3>
        <label className="share-search"><Icon name="search" size={18} /><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Tìm hội thoại theo tên" aria-label="Tìm trong hội thoại đã tải" /></label>
        {list.status === 'loading' && <p role="status">Đang tải hội thoại…</p>}
        {list.error && <div role="alert"><p>Chưa tải được hội thoại.</p><Button variant="secondary" onClick={store.inbox.refresh}>Thử tải lại</Button></div>}
        {list.status === 'ready' && !rows.length && <p>{list.items.length ? 'Không có tên phù hợp trong danh sách đã tải.' : 'Bạn chưa có hội thoại. Hãy bắt đầu trò chuyện trong mục Tin nhắn.'}</p>}
        <ul className="share-conversation-list">{rows.map(row => {
          const { name, url } = conversationIdentity(row, userId), selected = state.selected?.id === row.conversation_id
          return <li key={row.conversation_id}><button type="button" disabled={locked} aria-pressed={selected} onClick={() => store.select(row)}><Avatar name={name} url={url} /><span><strong>{name}</strong><small>{row.type === 'GROUP' ? 'Nhóm trò chuyện' : 'Hội thoại cá nhân'}</small></span>{selected && <Icon name="check" size={20} />}</button></li>
        })}</ul>
        {list.moreError && <p role="alert">Chưa tải thêm được hội thoại. Vui lòng thử lại.</p>}
        {list.next !== null && <Button variant="secondary" disabled={list.loadingMore} onClick={store.inbox.more}>{list.loadingMore ? 'Đang tải…' : 'Tải thêm hội thoại'}</Button>}
      </section>
      <form className="share-send-form" onSubmit={event => { event.preventDefault(); void store.send() }}>
        {state.selected && <p className="share-destination">Gửi đến: <strong>{state.selected.name}</strong></p>}
        <label htmlFor={`${id}-note`}>Lời nhắn <span>(không bắt buộc)</span></label>
        <textarea id={`${id}-note`} rows={3} value={state.note} readOnly={locked} onChange={event => store.setNote(event.target.value)} placeholder="Mình nghĩ bạn sẽ thích bài này…" aria-describedby={`${id}-remaining`} aria-invalid={remaining < 0} />
        <p id={`${id}-remaining`} className={remaining < 0 ? 'field-error' : 'share-remaining'}>Còn {remaining.toLocaleString('vi-VN')} ký tự, đã tính liên kết.</p>
        {state.error && <p role="alert" className="field-error">{state.error}</p>}
        {state.pending && <p className="share-pending" role="status">Giữ nguyên hội thoại và lời nhắn cho tới khi xác nhận lần gửi này.</p>}
        <footer className="share-footer"><Button variant="secondary" disabled={busy} onClick={dismiss}>Đóng</Button>
          {state.phase === 'uncertain' ? <Button disabled={busy} onClick={store.check}>Kiểm tra lần gửi</Button>
            : <Button type="submit" disabled={busy || !state.selected || state.sourceStatus !== 'ready' || remaining < 0}><Icon name="send" size={17} />{busy ? 'Đang xử lý…' : state.phase === 'retryable' ? 'Gửi lại cùng tin' : 'Gửi bài viết'}</Button>}
        </footer>
      </form>
    </>}
  </dialog>, document.body)
}
