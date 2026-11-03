import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { commentDrafts, postEditDrafts } from './feedRuntime.js'
import PostEditDialog from './PostEditDialog.jsx'
import { savePostEdit } from './postEditDrafts.js'
import './post-actions.css'

function DeleteDialog({ busy, uncertain, error, onCancel, onConfirm, onCheck }) {
  const dialog = useRef(null)
  const id = useId()
  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])
  return <dialog ref={dialog} className="post-delete-dialog" aria-labelledby={id} onCancel={event => { event.preventDefault(); if (!busy) onCancel() }}>
    <h2 id={id}>Xóa bài viết?</h2><p>Bài viết cùng các bình luận sẽ không còn hiển thị. Bạn chưa thể khôi phục bài từ giao diện.</p>
    {error && <div className="feed-error" role="alert">{error.message}</div>}
    {uncertain && <div className="feed-error" role="alert"><p>Chưa rõ kết quả xóa. Hãy kiểm tra bài viết trước khi thử tiếp.</p><Button variant="secondary" disabled={busy} onClick={onCheck}>Kiểm tra bài viết</Button></div>}
    <div className="post-dialog-footer"><Button variant="secondary" autoFocus disabled={busy} onClick={onCancel}>Giữ lại</Button><Button variant="dark" disabled={busy || uncertain} onClick={onConfirm}>{busy ? 'Đang xử lý…' : 'Xóa bài viết'}</Button></div>
  </dialog>
}

export default function PostActions({ post, user, store, busy }) {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const [draft, setDraft] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const menu = useRef(null)
  const id = post.post_id
  const error = state.postActionErrors[id]
  const uncertain = Boolean(state.postActionUncertain[id])
  const discard = () => postEditDrafts.discard(user.user_id, id)
  function clearDeleted() {
    discard()
    commentDrafts.discardPost(user.user_id, id)
  }
  async function save() {
    try { await savePostEdit(draft, values => store.editPost(id, values)); discard(); setDraft(null) }
    catch (error) { if (error.status === 404) clearDeleted() }
  }
  async function remove() {
    try { await store.deletePost(id); clearDeleted(); setConfirming(false) }
    catch (error) { if (error.status === 404) clearDeleted() }
  }
  async function check() {
    try {
      const saved = await store.checkPost(id)
      postEditDrafts.reloadIfPresent(user.user_id, saved)
      return true
    } catch (error) { if (error.status === 404) clearDeleted(); return false }
  }
  return <div className="post-owner-actions">
    <details ref={menu} className="post-owner-menu"><summary className="post-menu-toggle" aria-label={`Thao tác bài viết của ${post.author?.full_name || 'bạn'}`} onClick={event => { if (busy) event.preventDefault() }} aria-disabled={busy}><Icon name="more" size={21} /></summary><div className="post-menu-items"><button type="button" disabled={busy} onClick={() => { menu.current.open = false; setDraft(postEditDrafts.forPost(user.user_id, post)) }}>Chỉnh sửa bài viết</button><button type="button" disabled={busy || uncertain} onClick={() => { menu.current.open = false; setConfirming(true) }}>Xóa bài viết</button></div></details>
    {draft && <PostEditDialog draft={draft} busy={busy} error={error} uncertain={uncertain} onSave={save} onReload={check} onCancel={() => { discard(); setDraft(null) }} />}
    {confirming && <DeleteDialog busy={busy} error={error} uncertain={uncertain} onConfirm={remove} onCheck={check} onCancel={() => setConfirming(false)} />}
    {!draft && !confirming && error && <div className="post-owner-error feed-error" role="alert"><p>{error.message}</p>{uncertain && <Button variant="secondary" disabled={busy} onClick={check}>Kiểm tra bài viết</Button>}</div>}
  </div>
}
