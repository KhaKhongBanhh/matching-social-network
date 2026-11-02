import { useEffect, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.js'
import { createFeedStore } from './feedStore.js'
import { feedDrafts, postService } from './feedRuntime.js'
import PostComposer from './PostComposer.jsx'
import PostCard from './PostCard.jsx'
import Avatar from '../../components/ui/Avatar.jsx'
import Icon from '../../components/ui/Icon.jsx'
import Button from '../../components/ui/Button.jsx'
import './feed.css'

function FeedWorkspace({ user }) {
  const [store] = useState(() => createFeedStore(postService))
  const [draft] = useState(() => feedDrafts.forUser(user.user_id))
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  useEffect(() => { void store.start(); return () => store.dispose() }, [store])
  const busy = state.creating || Object.values(state.busyPosts).some(Boolean)

  return <div className="feed-page">
    <div className="page-intro feed-intro"><div><p className="eyebrow">NHỮNG CÂU CHUYỆN QUANH BẠN</p><h1>Bảng tin</h1><p className="feed-subtitle">Một chút sẻ chia, một ngày gần nhau hơn.</p></div><Button variant="secondary" disabled={state.status === 'loading' || busy} onClick={store.refresh}><Icon name="refresh" size={17} />Làm mới</Button></div>
    <div className="feed-layout"><div className="feed-timeline">
      <PostComposer user={user} draft={draft} store={store} creating={state.creating} />
      {state.notice && <p className="feed-notice" role="status"><Icon name="check" size={17} />{state.notice}</p>}
      <div className="feed-list-heading"><h2>Câu chuyện mới nhất</h2><span>Theo thời gian</span></div>
      {state.status === 'loading' && state.posts.length === 0 && <div className="feed-loading" role="status"><span className="auth-spinner" aria-hidden="true" /><p>Đang tải những câu chuyện mới…</p></div>}
      {state.status === 'error' && <div className="feed-error" role="alert"><h2>Chưa tải được bảng tin</h2><p>{state.error.message}</p><Button variant="secondary" onClick={store.refresh}>Thử tải lại</Button></div>}
      {state.status === 'ready' && state.posts.length === 0 && <section className="feed-empty"><span className="empty-icon"><Icon name="feed" size={35} /></span><h2>Một câu chuyện đang chờ được kể.</h2><p>Bảng tin của bạn chưa có bài viết. Hãy bắt đầu bằng một điều bạn muốn chia sẻ hôm nay.</p></section>}
      <div className="post-list" aria-busy={state.status === 'loading'}>{state.posts.map(post => <PostCard key={post.post_id} post={post} user={user} feedStore={store} busy={state.busyPosts[post.post_id] || state.status === 'loading'} error={state.postErrors[post.post_id]} uncertain={state.uncertainPosts[post.post_id]} onLike={() => store.toggleLike(post.post_id)} onReconcile={() => store.reconcilePost(post.post_id)} />)}</div>
      {state.moreError && <div className="feed-error" role="alert"><p>Chưa tải thêm được bài viết: {state.moreError.message}</p><Button variant="secondary" onClick={store.loadMore}>Thử tải thêm</Button></div>}
      {state.hasNext && !state.moreError && <div className="feed-pagination"><Button variant="secondary" disabled={state.loadingMore || state.status === 'loading'} onClick={store.loadMore}>{state.loadingMore ? 'Đang tải…' : 'Xem thêm bài viết'}<Icon name="chevron" size={16} /></Button></div>}
      {!state.hasNext && state.posts.length > 0 && state.status === 'ready' && <p className="feed-end">Bạn đã xem hết những câu chuyện hiện có.</p>}
    </div><aside className="feed-aside" aria-label="Góc của bạn">
      <section className="feed-profile-note"><Avatar url={user.avatar_url} name={user.full_name} /><h2>{user.full_name}</h2><p>Mỗi câu chuyện đều có một người muốn lắng nghe.</p><Link to="/profile" className="text-link">Ghé trang cá nhân<Icon name="arrow" size={16} /></Link></section>
      <section className="feed-kindness"><Icon name="spark" size={26} /><h2>Giữ cho nơi này<br />thật dễ thương.</h2><p>Chia sẻ chân thành, tôn trọng khác biệt và đừng quên một lời tử tế.</p><span>GẦN NHAU TỪ NHỮNG ĐIỀU NHỎ.</span></section>
    </aside></div>
  </div>
}

export default function FeedPage() {
  const { user } = useAuth()
  if (!user?.user_id) return <section className="empty-state"><h1>Bảng tin</h1><p>Tài khoản này chưa có hồ sơ người dùng để sử dụng bảng tin.</p></section>
  return <FeedWorkspace key={user.user_id} user={user} />
}
