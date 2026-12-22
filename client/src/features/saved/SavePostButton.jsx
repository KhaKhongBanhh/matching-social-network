import { useContext, useSyncExternalStore } from 'react'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { SavedContext } from './savedContext.js'

function Control({ store, post }) {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const entry = state.entries[post.post_id], saved = entry?.saved ?? post.is_saved === true
  const label = entry?.uncertain ? 'Kiểm tra trạng thái lưu' : saved ? 'Bỏ lưu bài viết' : 'Lưu bài viết'
  return <>
    <Button variant="secondary" className="post-save-button" aria-pressed={saved} aria-busy={Boolean(entry?.busy)} aria-label={entry?.busy ? 'Đang lưu…' : label} title={label} disabled={entry?.busy}
      onClick={() => { void (entry?.uncertain ? store.check(post.post_id) : store.set(post.post_id, !saved)) }}>
      <Icon name={entry?.uncertain ? 'refresh' : 'bookmark'} size={21} />
    </Button>
    {entry?.error && <p role="alert" className="post-save-error field-error">{entry.uncertain ? 'Chưa rõ kết quả. Hãy kiểm tra trạng thái trước khi lưu tiếp.' : entry.error.message}</p>}
  </>
}
export default function SavePostButton({ post }) {
  const store = useContext(SavedContext)
  return store ? <Control store={store} post={post} /> : null
}
