import Icon from '../../components/ui/Icon.jsx'
import { useContext, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { SavedContext } from '../saved/savedContext.js'
import Button from '../../components/ui/Button.jsx'
import { createFeedStore } from './feedStore.js'
import PostCard from './PostCard.jsx'
import PostComposer from './PostComposer.jsx'
import './feed.css'

export default function PostCollection({ service, user, composerDraft, single = false, detailTitle, savedOnly = false, heading = 'Bài viết', emptyMessage = 'Chưa có bài viết hiển thị.' }) {
  const savedStore = useContext(SavedContext)
  const store = useMemo(() => createFeedStore(service, 10, { clearOnRefresh: true, composerDraft, savedStore, savedOnly }), [service, composerDraft, savedStore, savedOnly])
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const composerInput = useRef(null)
  useEffect(() => { void store.start(); return () => store.dispose() }, [store])
  const busy = state.status === 'loading' || state.loadingMore || state.creating || Object.values(state.busyPosts).some(Boolean)
  return <section className="profile-posts" aria-label={heading}>
    {composerDraft && <div className="profile-post-composer">
      <PostComposer user={user} draft={composerDraft} store={store} textarea={composerInput} />
    </div>}
    {detailTitle ? <header className="detail-toolbar">
      {detailTitle}
      <Button variant="secondary" disabled={busy} onClick={store.refresh} aria-label="Làm mới bài viết" title="Làm mới bài viết"><Icon name="refresh" size={17} />Làm mới</Button>
    </header> : <div className="feed-section-heading"><h2>{heading}</h2><Button variant="secondary" disabled={busy} onClick={store.refresh}>Làm mới bài viết</Button></div>}
    {state.savedChanged && <p className="feed-notice" role="status">Danh sách đã thay đổi. Hãy làm mới bài viết để xem danh sách cập nhật.</p>}
    {state.notice && <p className={composerDraft ? 'profile-post-notice' : undefined} role="status">{state.notice}</p>}
    {state.status === 'loading' && <p role="status">Đang tải bài viết…</p>}
    {state.error && <div className="feed-error" role="alert"><p>{state.error.status === 404 ? 'Nội dung này không còn khả dụng.' : 'Chưa tải được bài viết.'}</p><Button onClick={store.refresh}>Thử tải lại</Button></div>}
    {state.status === 'ready' && !state.posts.length && <p className="feed-empty">{single ? 'Bài viết không còn khả dụng.' : emptyMessage}</p>}
    <div className="post-list">{state.posts.map(post => <PostCard key={post.post_id} post={post} user={user} feedStore={store} busy={state.busyPosts[post.post_id] || state.status === 'loading'} error={state.postErrors[post.post_id]} uncertain={state.uncertainPosts[post.post_id]} onReact={type => store.toggleReaction(post.post_id, type)} onReconcile={() => store.reconcilePost(post.post_id)} />)}</div>
    {state.moreError && <p role="alert">Chưa tải thêm được bài viết. Vui lòng thử lại.</p>}
    {state.hasNext && !state.savedChanged && <Button variant="secondary" disabled={busy} onClick={store.loadMore}>{state.loadingMore ? 'Đang tải…' : state.moreError ? 'Thử tải thêm' : 'Xem thêm bài viết'}</Button>}
  </section>
}
