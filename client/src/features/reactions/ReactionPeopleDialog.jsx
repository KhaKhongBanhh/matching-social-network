import { useCallback, useEffect, useId, useMemo, useRef, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { useAuth } from '../auth/useAuth.js'
import { REACTIONS, reactionFor } from '../feed/reactions.js'
import Avatar from '../../components/ui/Avatar.jsx'
import Icon from '../../components/ui/Icon.jsx'
import UserProfileLink from '../../components/ui/UserProfileLink.jsx'
import { useAnimatedDialog } from '../../components/ui/useAnimatedDialog.js'
import { createReactionPeopleService } from './reactionPeopleService.js'
import { createReactionPeopleStore } from './reactionPeopleStore.js'
import { usePostReactionUpdates } from './usePostReactionUpdates.js'
import './reaction-people.css'

const number = new Intl.NumberFormat('vi-VN')
const tabs = [{ type: null, label: 'Tất cả', emoji: null }, ...REACTIONS]

function People({ postId, commentId, viewerId, request, id, triggerRef, onClose }) {
  const comment = Boolean(commentId), targetId = commentId ?? postId
  const service = useMemo(() => createReactionPeopleService({ request }, { comment }), [request, comment])
  const store = useMemo(() => createReactionPeopleStore(service, targetId), [service, targetId])
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const receive = useCallback(event => {
    if (comment && event.kind === 'reactions') return
    return store.synchronize({ ...event, post_id: targetId })
  }, [comment, store, targetId])
  usePostReactionUpdates(postId, receive, null, state.status !== 'unavailable')
  const dialog = useRef(null), closeButton = useRef(null), panel = useRef(null)
  const { dismiss, closeNow, modalEvents } = useAnimatedDialog({ dialog, closeButton, triggerRef, onClose })
  const tabId = useId()
  const loading = state.status === 'idle' || state.status === 'loading'
  const selectedIndex = tabs.findIndex(tab => tab.type === state.type)
  useEffect(() => {
    void store.start()
    const resume = () => { if (document.visibilityState === 'visible') void store.synchronize() }
    window.addEventListener('focus', resume); document.addEventListener('visibilitychange', resume)
    return () => {
      window.removeEventListener('focus', resume); document.removeEventListener('visibilitychange', resume)
      store.dispose()
    }
  }, [store])
  useEffect(() => { panel.current?.scrollTo({ top: 0, behavior: 'instant' }) }, [state.type])
  function choose(event, index) {
    event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    void store.selectType(tabs[index].type)
  }
  function tabKeys(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1
      : event.key === 'ArrowRight' ? (selectedIndex + 1) % tabs.length
        : event.key === 'ArrowLeft' ? (selectedIndex + tabs.length - 1) % tabs.length : null
    if (next === null) return
    event.preventDefault()
    const button = event.currentTarget.querySelectorAll('[role="tab"]')[next]
    button.focus({ preventScroll: true }); button.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    void store.selectType(tabs[next].type)
  }
  function trapTab(event) {
    if (event.key !== 'Tab') return
    const node = event.currentTarget
    const controls = [...node.querySelectorAll('button:not(:disabled), a[href], [tabindex]')]
      .filter(control => control.tabIndex >= 0 && control.getClientRects().length > 0)
    const first = controls[0], last = controls.at(-1)
    if (!first) { event.preventDefault(); return }
    if (event.shiftKey && (document.activeElement === first || !node.contains(document.activeElement))) {
      event.preventDefault(); last.focus({ preventScroll: true })
    } else if (!event.shiftKey && (document.activeElement === last || !node.contains(document.activeElement))) {
      event.preventDefault(); first.focus({ preventScroll: true })
    }
  }
  return <dialog id={id} ref={dialog} className={`animated-dialog reaction-people-dialog${comment ? ' reaction-people-dialog--comment' : ''}`}
    aria-labelledby={`${tabId}-title`} {...modalEvents} onKeyDown={trapTab}>
    <div className="reaction-people-shell">
      <header className="reaction-people-header"><div>{!comment && <p>CẢM XÚC BÀI VIẾT</p>}<h2 id={`${tabId}-title`}>{comment ? 'Người đã thích bình luận' : 'Người đã bày tỏ cảm xúc'}</h2></div>
        <button type="button" ref={closeButton} className="reaction-people-close" aria-label={comment ? 'Đóng danh sách lượt thích' : 'Đóng danh sách cảm xúc'} onClick={dismiss}><Icon name="close" size={21} /></button>
      </header>
      {!comment && <div className="reaction-people-tabs" role="tablist" aria-label="Lọc theo cảm xúc" onKeyDown={tabKeys}>
        {tabs.map((tab, index) => <button key={tab.type || 'ALL'} id={`${tabId}-tab-${index}`} type="button" role="tab"
          aria-selected={tab.type === state.type} aria-controls={`${tabId}-panel`} tabIndex={tab.type === state.type ? 0 : -1}
          aria-label={`${tab.label}${state.counts ? ': ' + number.format(state.counts[tab.type || 'total']) : ''}`}
          onClick={event => choose(event, index)}>
          {tab.emoji ? <span className="reaction-people-emoji" aria-hidden="true">{tab.emoji}</span> : <span>Tất cả</span>}
          <span className="reaction-people-tab-count" aria-hidden="true">{state.counts ? number.format(state.counts[tab.type || 'total']) : '—'}</span>
        </button>)}
      </div>}
      <div ref={panel} id={`${tabId}-panel`} className="reaction-people-panel" role={comment ? 'region' : 'tabpanel'} aria-labelledby={comment ? `${tabId}-title` : `${tabId}-tab-${selectedIndex}`}
        tabIndex={0} aria-busy={loading || state.loadingMore || state.synchronizing}>
        {loading && <div className="reaction-people-message" role="status"><span className="reaction-people-loading" /><p>{comment ? 'Đang tải lượt thích…' : 'Đang tải danh sách cảm xúc…'}</p></div>}
        {state.error && <div className="reaction-people-message" role="alert"><Icon name={state.status === 'unavailable' ? 'lock' : 'refresh'} size={28} />
          <h3>{state.error.status === 401 ? 'Bạn cần đăng nhập lại' : state.status === 'unavailable' ? (comment ? 'Bình luận không còn khả dụng' : 'Bài viết không còn khả dụng') : 'Chưa tải được danh sách'}</h3>
          <p>{state.status === 'unavailable' ? (comment ? 'Bình luận có thể đã bị xóa hoặc quyền xem đã thay đổi.' : 'Danh sách hiện không thể xem. Bài viết có thể đã bị xóa hoặc quyền xem đã thay đổi.') : 'Vui lòng kiểm tra kết nối rồi thử lại.'}</p>
          <button type="button" className="reaction-people-retry" onClick={store.refresh}>Thử tải lại</button></div>}
        {state.status === 'ready' && !state.reactions.length && <div className="reaction-people-message" role="status">
          {!comment && <span className="reaction-people-empty" aria-hidden="true">{reactionFor(state.type)?.emoji || '♡'}</span>}
          <h3>{comment ? 'Không có lượt thích nào hiển thị' : state.type ? 'Chưa có cảm xúc ' + reactionFor(state.type).label : 'Chưa có cảm xúc nào'}</h3>
          {!comment && <p>Danh sách tự cập nhật khi có cảm xúc mới.</p>}</div>}
        {state.reactions.length > 0 && <ul className="reaction-people-list">{state.reactions.map(row => {
          const reaction = reactionFor(row.type)
          const name = row.user.full_name.trim() || 'Người dùng'
          return <li key={row.user.user_id}><UserProfileLink userId={row.user.user_id} viewerId={viewerId} onClick={closeNow}
            aria-label={`Xem hồ sơ ${name}`} className="reaction-person-link"><Avatar url={row.user.avatar_url} name={name} />
            <span className="reaction-person-name">{name}{row.user.user_id === viewerId && <small>Bạn</small>}</span>
            {!comment && <span className="reaction-person-type" aria-label={reaction.label} title={reaction.label}><span aria-hidden="true">{reaction.emoji}</span></span>}
          </UserProfileLink></li>
        })}</ul>}
        {state.moreError && <p className="reaction-people-more-error" role="alert">Chưa tải thêm được danh sách. Các mục đã tải vẫn được giữ.</p>}
        {state.syncError && <p className="reaction-people-more-error" role="status">Chưa cập nhật được danh sách. Bạn có thể bấm Làm mới để thử lại.</p>}
        {state.hasNext && <button type="button" className="reaction-people-more" disabled={state.loadingMore || state.synchronizing} onClick={store.loadMore}>
          {state.loadingMore ? 'Đang tải thêm…' : state.moreError ? 'Thử tải thêm' : 'Xem thêm'}</button>}
      </div>
      <footer className="reaction-people-footer"><p role="status">{state.status === 'ready' ? `Đã tải ${number.format(state.reactions.length)} / ${number.format(state.total)} ${comment ? 'lượt thích' : 'cảm xúc'}` : 'Danh sách theo quyền xem hiện tại'}</p>
        <button type="button" disabled={loading || state.synchronizing} onClick={store.refresh}><Icon name="refresh" size={15} />Làm mới</button></footer>
    </div>
  </dialog>
}

export default function ReactionPeopleDialog(props) {
  const { user, status, request } = useAuth()
  return status === 'authenticated' && user?.user_id === props.viewerId
    ? createPortal(<People key={`${user.user_id}:${props.postId}:${props.commentId ?? ''}`} {...props} request={request} />, document.body) : null
}
