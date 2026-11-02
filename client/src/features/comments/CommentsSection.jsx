import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import Avatar from '../../components/ui/Avatar.jsx'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { commentDrafts, commentService } from '../feed/feedRuntime.js'
import { createCommentStore, displayedComments } from './commentStore.js'
import { commentLength, validateComment } from './commentValidation.js'
import './comments.css'

function CommentItem({ comment, onReply, disabled }) {
  const name = comment.author?.full_name || 'Người dùng'
  const date = new Date(comment.created_at)
  const valid = Number.isFinite(date.getTime())
  return <article className="comment-item" aria-label={`Bình luận của ${name}`}>
    <Avatar name={name} url={comment.author?.avatar_url} />
    <div className="comment-body">
      <div className="comment-bubble"><h4>{name}</h4><p>{comment.content}</p></div>
      <div className="comment-meta"><time dateTime={valid ? date.toISOString() : undefined}>{valid ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(date) : 'Không rõ thời gian'}</time><button type="button" disabled={disabled} onClick={() => onReply(comment)}>Trả lời<span className="sr-only"> {name}</span></button></div>
    </div>
  </article>
}

function ListState({ list, onRetry, onMore, disabled, replies = false }) {
  const label = replies ? 'trả lời' : 'bình luận'
  return <>
    {list.status === 'loading' && <p className="comments-message" role="status">Đang tải {label}…</p>}
    {list.status === 'ready' && displayedComments(list).length === 0 && <p className="comments-message">{replies ? 'Chưa có trả lời hiển thị.' : 'Chưa có bình luận hiển thị. Hãy mở đầu câu chuyện nhé.'}</p>}
    {(list.error || list.moreError) && <div className="feed-error" role="alert"><p>{(list.moreError || list.error).message}</p><Button variant="secondary" disabled={disabled} onClick={list.moreError ? onMore : onRetry}>Thử tải lại {label}</Button></div>}
    {list.hasNext && !list.moreError && <button type="button" className="comments-more" disabled={disabled || list.loadingMore || list.status === 'loading'} onClick={onMore}>{list.loadingMore ? 'Đang tải…' : `Xem thêm ${label}`}</button>}
  </>
}

function CommentForm({ draft, store, state, user, input }) {
  const values = useSyncExternalStore(draft.subscribe, draft.getSnapshot)
  const [error, setError] = useState(null)
  const lock = useRef(false)
  const id = useId()
  async function submit(event) {
    event.preventDefault()
    if (lock.current || state.sending) return
    const validation = validateComment(values.content)
    setError(validation)
    if (validation) { input.current?.focus(); return }
    lock.current = true
    try {
      await store.send({ content: values.content, parentId: values.replyTo?.parentId || null })
      draft.clear()
    } catch { /* Store exposes the server error; retain the complete draft. */ }
    finally { lock.current = false }
  }
  return <form className="comment-form" onSubmit={submit} noValidate aria-busy={state.sending}>
    <Avatar name={user.full_name} url={user.avatar_url} />
    <div className="comment-form-fields">
      {values.replyTo && <div className="comment-reply-target"><span>Đang trả lời <strong>{values.replyTo.name}</strong></span><button type="button" disabled={state.sending} onClick={() => draft.set({ replyTo: null })}>Hủy trả lời</button></div>}
      <label className="sr-only" htmlFor={`${id}-content`}>Nội dung bình luận</label>
      <textarea ref={input} id={`${id}-content`} placeholder={values.replyTo ? 'Viết một lời trả lời…' : 'Thêm một lời chia sẻ…'} value={values.content} readOnly={state.sending || state.unavailable} onChange={event => draft.set({ content: event.target.value })} aria-invalid={Boolean(error) || commentLength(values.content) > 2000} aria-describedby={`${id}-count${error || state.sendError ? ` ${id}-error` : ''}`} />
      {(error || state.sendError) && <div id={`${id}-error`} className="feed-error" role="alert"><p>{error || state.sendError.message}</p>{state.uncertain && <><p>Máy chủ có thể đã lưu nội dung. Hãy kiểm tra bình luận và trả lời trước khi tự gửi lại để tránh trùng.</p><Button variant="secondary" disabled={state.sending} onClick={store.refresh}>Kiểm tra bình luận</Button></>}</div>}
      <div className="comment-form-actions"><span id={`${id}-count`} className={commentLength(values.content) > 2000 ? 'over-limit' : ''}>{commentLength(values.content).toLocaleString('vi-VN')} / 2.000</span><Button type="submit" variant="dark" disabled={state.sending || state.unavailable}>{state.sending ? 'Đang gửi…' : values.replyTo ? 'Gửi trả lời' : 'Gửi bình luận'}<Icon name="arrow" size={15} /></Button></div>
    </div>
  </form>
}

export default function CommentsSection({ postId, count, user, feedStore, children, actionError }) {
  const [store] = useState(() => createCommentStore(commentService, postId, {
    onCount: feedStore.setCommentCount, onUnavailable: feedStore.removeUnavailablePost,
  }))
  const [draft] = useState(() => commentDrafts.forPost(user.user_id, postId))
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const input = useRef(null)
  const id = useId()
  useEffect(() => { store.activate(); return () => store.dispose() }, [store])
  function reply(comment) {
    draft.set({ replyTo: { parentId: comment.parent_comment_id || comment.comment_id, name: comment.author?.full_name || 'Người dùng' } })
    input.current?.focus()
  }
  return <>
    <div className="post-actions">
      {children}
      <button type="button" className="comments-toggle" aria-expanded={state.open} aria-controls={id} title={state.open ? 'Thu gọn bình luận' : 'Xem bình luận'} disabled={state.sending} onClick={store.toggle}><Icon name="message" size={18} />Bình luận<span>{count}</span></button>
    </div>
    {actionError}
    <div className="comments-section">
    <section id={id} hidden={!state.open} className="comments-panel" aria-label="Bình luận bài viết">
      <div className="comments-heading"><h3>Cùng trò chuyện</h3><button type="button" disabled={state.sending || state.roots.status === 'loading'} onClick={store.refresh}>Làm mới bình luận</button></div>
      <p className="comments-order">Bình luận mới nhất trước · Trả lời theo thứ tự hội thoại</p>
      {state.notice && <p className="comments-notice" role="status">{state.notice}</p>}
      {displayedComments(state.roots).map(comment => {
        const replies = state.replies[comment.comment_id]
        return <div className="comment-thread" key={comment.comment_id}>
          <CommentItem comment={comment} onReply={reply} disabled={state.sending} />
          {(comment.replies_count > 0 || replies) && <button type="button" className="replies-toggle" aria-expanded={Boolean(replies?.open)} aria-controls={`${id}-${comment.comment_id}`} onClick={() => store.toggleReplies(comment.comment_id)}>{replies?.open ? 'Ẩn trả lời' : `Xem trả lời (${comment.replies_count})`}</button>}
          {replies && <div className="comment-replies" id={`${id}-${comment.comment_id}`} hidden={!replies.open}>
            {replies.items.map(item => <CommentItem key={item.comment_id} comment={item} onReply={reply} disabled={state.sending} />)}
            <ListState list={replies} replies disabled={state.sending} onRetry={() => store.retry(comment.comment_id)} onMore={() => store.loadMore(comment.comment_id)} />
            {replies.confirmed.length > 0 && <div className="comment-recent"><p>Trả lời vừa gửi{replies.hasNext ? ' · còn trả lời trước đó trong các trang chưa tải' : ''}</p>{replies.confirmed.map(item => <CommentItem key={item.comment_id} comment={item} onReply={reply} disabled={state.sending} />)}</div>}
          </div>}
        </div>
      })}
      <ListState list={state.roots} disabled={state.sending} onRetry={() => store.retry()} onMore={() => store.loadMore()} />
      {state.countError && <div className="comments-count-error" role="status"><p>Chưa đồng bộ được tổng số bình luận. Bạn có thể thử cập nhật lại số đếm.</p><button type="button" disabled={state.syncingCount || state.sending} onClick={store.syncCount}>Cập nhật số bình luận</button></div>}
      <CommentForm draft={draft} store={store} state={state} user={user} input={input} />
    </section>
    </div>
  </>
}
