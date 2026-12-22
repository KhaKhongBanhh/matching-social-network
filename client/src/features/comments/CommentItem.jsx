import { lazy, Suspense, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import Avatar from '../../components/ui/Avatar.jsx'
import UserProfileLink from '../../components/ui/UserProfileLink.jsx'
import Button from '../../components/ui/Button.jsx'
import ReportButton from '../safety/ReportButton.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { commentLength, validateComment } from './commentValidation.js'
import { currentAuthor } from '../../services/currentAuthor.js'

const ReactionPeopleDialog = lazy(() => import('../reactions/ReactionPeopleDialog.jsx'))
const number = new Intl.NumberFormat('vi-VN')

export default function CommentItem({ comment, onReply, user, store, state, draft }) {
  const author = currentAuthor(comment.author, comment.user_id, user)
  const name = author.full_name || 'Người dùng'
  const date = new Date(comment.created_at)
  const validDate = Number.isFinite(date.getTime())
  const own = comment.user_id === user.user_id
  const values = useSyncExternalStore(draft.subscribe, draft.getSnapshot)
  const [editing, setEditing] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [likesOpen, setLikesOpen] = useState(false)
  const [validation, setValidation] = useState(null)
  const menu = useRef(null)
  const dialog = useRef(null)
  const editor = useRef(null)
  const likesButton = useRef(null)
  const id = useId()
  const busy = state.sending || Boolean(state.action)
  const pending = state.action?.id === comment.comment_id
  const uncertain = Boolean(state.uncertainItems[comment.comment_id])
  const error = state.itemErrors[comment.comment_id]
  const text = values.edits[comment.comment_id] ?? comment.content
  const likesLabel = number.format(comment.likes_count || 0) + ' lượt thích'

  useEffect(() => {
    const element = dialog.current
    if (confirming && !element.open) element.showModal()
    if (!confirming && element.open) element.close()
    return () => { if (element.open) element.close() }
  }, [confirming])
  useEffect(() => { if (editing) editor.current?.focus() }, [editing])

  function startEdit() {
    menu.current.open = false
    draft.startEdit(comment)
    setValidation(null)
    setEditing(true)
  }
  async function save(event) {
    event.preventDefault()
    if (busy || uncertain) return
    const problem = validateComment(text)
    setValidation(problem)
    if (problem) return
    try {
      await store.update(comment, text)
      draft.discardEdit(comment.comment_id)
      setEditing(false)
    } catch { /* Store reports the error; keep editor and its draft. */ }
  }
  async function remove() {
    if (busy || uncertain) return
    try {
      await store.remove(comment)
      draft.discardEdit(comment.comment_id)
      if (draft.getSnapshot().replyTo?.parentId === comment.comment_id) draft.set({ replyTo: null })
      setConfirming(false)
    } catch { setConfirming(false) }
  }
  const run = work => { void work().catch(() => {}) }

  return <article className="comment-item" aria-label={`Bình luận của ${name}`}>
    <UserProfileLink userId={comment.user_id} viewerId={user.user_id} className="user-profile-avatar-link" aria-label={`Xem hồ sơ ${name}`}><Avatar name={name} url={author.avatar_url} /></UserProfileLink>
    <div className="comment-body">
      <div className="comment-bubble">
        <div className="comment-author-row"><h4><UserProfileLink userId={comment.user_id} viewerId={user.user_id}>{name}</UserProfileLink></h4>{own && <details ref={menu} className="comment-menu">
          <summary aria-label={`Thao tác bình luận của ${name}`}><Icon name="more" size={18} /></summary>
          <div><button type="button" disabled={busy || uncertain} onClick={startEdit}>Sửa bình luận</button><button type="button" disabled={busy || uncertain} onClick={() => { menu.current.open = false; setConfirming(true) }}>Xóa bình luận</button></div>
        </details>}</div>
        {editing ? <form className="comment-editor" onSubmit={save} noValidate aria-busy={pending && state.action.type === 'edit'}>
          <label className="sr-only" htmlFor={`${id}-edit`}>Chỉnh sửa bình luận</label>
          <textarea ref={editor} id={`${id}-edit`} value={text} readOnly={busy} onChange={event => { draft.edit(comment.comment_id, event.target.value); setValidation(null) }} aria-invalid={Boolean(validation)} aria-describedby={validation ? `${id}-validation` : undefined} />
          {validation && <p id={`${id}-validation`} role="alert">{validation}</p>}
          <div><span>{commentLength(text).toLocaleString('vi-VN')} / 2.000</span><Button variant="secondary" disabled={busy} onClick={() => { draft.discardEdit(comment.comment_id); setEditing(false) }}>Hủy</Button><Button type="submit" variant="dark" disabled={busy || uncertain}>{pending && state.action.type === 'edit' ? 'Đang lưu…' : 'Lưu'}</Button></div>
        </form> : <p>{comment.content}</p>}
      </div>
      <div className="comment-meta">
        <time dateTime={validDate ? date.toISOString() : undefined}>{validDate ? new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(date) : 'Không rõ thời gian'}</time>
        <button type="button" className={`comment-like${comment.is_liked ? ' is-liked' : ''}`} aria-pressed={Boolean(comment.is_liked)} disabled={busy || uncertain} onClick={() => run(() => store.toggleLike(comment))}>{pending && state.action.type === 'like' ? 'Đang cập nhật…' : comment.is_liked ? 'Đã thích' : 'Thích'}</button>
        <button type="button" disabled={busy} onClick={() => onReply(comment)}>Trả lời<span className="sr-only"> {name}</span></button>
        {!own && <ReportButton targetType="COMMENT" targetId={comment.comment_id} title="Báo cáo bình luận" compact />}
        {(comment.likes_count > 0 || likesOpen) && <button ref={likesButton} type="button" className="comment-like-count"
          aria-label={`Xem người đã thích bình luận: ${likesLabel}`} aria-haspopup="dialog" aria-expanded={likesOpen}
          aria-controls={likesOpen ? id + '-likes' : undefined} onClick={() => setLikesOpen(true)}>
          <Icon name="thumb" size={13} />{likesLabel}
        </button>}
      </div>
      {error && <div className="feed-error comment-action-error" role="alert"><p>{error.message}</p>{uncertain && <><p>Chưa xác nhận được kết quả. Hãy đọc lại trạng thái trước khi sửa, xóa hoặc thích tiếp.</p><Button variant="secondary" disabled={busy} onClick={() => run(() => store.recover(comment))}>Kiểm tra bình luận</Button></>}</div>}
    </div>
    {likesOpen && <Suspense fallback={<span className="sr-only" role="status">Đang mở danh sách lượt thích…</span>}>
      <ReactionPeopleDialog id={id + '-likes'} postId={comment.post_id} commentId={comment.comment_id}
        viewerId={user.user_id} triggerRef={likesButton} onClose={() => setLikesOpen(false)} />
    </Suspense>}
    <dialog ref={dialog} className="comment-delete-dialog" aria-labelledby={`${id}-delete-title`} aria-describedby={`${id}-delete-description`} onCancel={event => { if (busy) event.preventDefault(); else setConfirming(false) }}>
      <h3 id={`${id}-delete-title`}>Xóa bình luận?</h3><p id={`${id}-delete-description`}>{comment.parent_comment_id ? 'Trả lời này sẽ được xóa khỏi bài viết.' : 'Bình luận này và tất cả trả lời bên dưới sẽ được xóa khỏi bài viết.'}</p>
      <div><Button variant="secondary" disabled={busy} onClick={() => setConfirming(false)}>Giữ lại</Button><Button variant="dark" disabled={busy || uncertain} onClick={remove}>{pending && state.action.type === 'delete' ? 'Đang xóa…' : 'Xóa bình luận'}</Button></div>
    </dialog>
  </article>
}
