import { useEffect, useMemo, useSyncExternalStore } from 'react'
import Button from '../../components/ui/Button.jsx'
import { createFeedStore } from './feedStore.js'
import PostCard from './PostCard.jsx'
import './feed.css'

export default function PostCollection({ service, user, single = false, emptyMessage = 'Chưa có bài viết hiển thị.' }) {
  const store = useMemo(() => createFeedStore(service, 10, { clearOnRefresh: true }), [service])
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  useEffect(() => { void store.start(); return () => store.dispose() }, [store])
  const busy = state.status === 'loading' || state.loadingMore || Object.values(state.busyPosts).some(Boolean)
  return <section className="profile-posts" aria-label="Bài viết">
    <div className="feed-section-heading"><h2>Bài viết</h2><Button variant="secondary" disabled={busy} onClick={store.refresh}>Làm mới bài viết</Button></div>
    {state.notice && <p role="status">{state.notice}</p>}
    {state.status === 'loading' && <p role="status">Đang tải bài viết…</p>}
    {state.error && <div className="feed-error" role="alert"><p>{state.error.status === 404 ? 'Nội dung này không còn khả dụng.' : 'Chưa tải được bài viết.'}</p><Button onClick={store.refresh}>Thử tải lại</Button></div>}
    {state.status === 'ready' && !state.posts.length && <p className="feed-empty">{single ? 'Bài viết không còn khả dụng.' : emptyMessage}</p>}
    <div className="post-list">{state.posts.map(post => <PostCard key={post.post_id} post={post} user={user} feedStore={store} busy={state.busyPosts[post.post_id] || state.status === 'loading'} error={state.postErrors[post.post_id]} uncertain={state.uncertainPosts[post.post_id]} onLike={() => store.toggleLike(post.post_id)} onReconcile={() => store.reconcilePost(post.post_id)} />)}</div>
    {state.moreError && <p role="alert">Chưa tải thêm được bài viết. Vui lòng thử lại.</p>}
    {state.hasNext && <Button variant="secondary" disabled={busy} onClick={store.loadMore}>{state.loadingMore ? 'Đang tải…' : state.moreError ? 'Thử tải thêm' : 'Xem thêm bài viết'}</Button>}
  </section>
}
