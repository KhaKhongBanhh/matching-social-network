import { useLocation } from 'react-router-dom'
import { useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { SavedContext } from '../saved/savedContext.js'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/useAuth.js'
import { createFeedStore } from './feedStore.js'
import { feedDrafts, postService } from './feedRuntime.js'
import PostComposer from './PostComposer.jsx'
import PostCard from './PostCard.jsx'
import StoriesStrip from '../stories/StoriesStrip.jsx'
import Avatar from '../../components/ui/Avatar.jsx'
import Icon from '../../components/ui/Icon.jsx'
import Button from '../../components/ui/Button.jsx'
import './feed.css'

function FeedLoading() {
  return <div className="feed-loading" role="status">
    <span className="sr-only">Đang tải bảng tin…</span>
    {[1, 2].map(card => <div className="feed-placeholder" aria-hidden="true" key={card}>
      <div className="feed-placeholder-heading"><span /><span /></div>
      <div className="feed-placeholder-line" />
      <div className="feed-placeholder-line" />
      <div className="feed-placeholder-actions" />
    </div>)}
  </div>
}

function FeedWorkspace({ user }) {
  const savedStore = useContext(SavedContext)
  const [draft] = useState(() => feedDrafts.forUser(user.user_id))
  const [store] = useState(() => createFeedStore(postService, 10, { composerDraft: draft, savedStore }))
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const composerInput = useRef(null)
  const { state: navigation } = useLocation()
  useEffect(() => {
    if (navigation?.compose) composerInput.current?.focus()
  }, [navigation])
  const pagination = useRef(null)
  useEffect(() => { void store.start(); return () => store.dispose() }, [store])
  const busy = state.creating || Object.values(state.busyPosts).some(Boolean)
  const loading = state.status === 'idle' || state.status === 'loading'
  const canAutoLoad = typeof IntersectionObserver === 'function'
  const showPagination = state.status === 'ready' && state.hasNext && !state.moreError

  // Observe the new end after each page, even if deduplication leaves it in view.
  useEffect(() => {
    const target = pagination.current
    if (!canAutoLoad || !showPagination || state.loadingMore || !target) return

    let observing = true
    const observer = new IntersectionObserver(entries => {
      if (!observing || !entries.some(entry => entry.isIntersecting)) return
      observing = false
      observer.disconnect()
      void store.loadMore()
    }, { rootMargin: '0px 0px 320px 0px' })
    observer.observe(target)

    return () => {
      observing = false
      observer.disconnect()
    }
  }, [canAutoLoad, showPagination, state.loadingMore, state.cursor, store])

  return <div className="feed-page">
    <header className="feed-header">
      <h1>Bảng tin</h1>
      <Button className="feed-write-button" variant="secondary" onClick={() => composerInput.current?.focus()}>
        <Icon name="compose" size={17} />Viết bài
      </Button>
    </header>
    <div className="feed-layout">
      <div className="feed-timeline">
        <StoriesStrip user={user} />
        <PostComposer user={user} draft={draft} store={store} textarea={composerInput} />
        {state.notice && <p className="feed-notice" role="status"><Icon name="check" size={17} />{state.notice}</p>}
        <div className="feed-list-heading">
          <h2>Bài viết mới nhất</h2>
          <Button className="feed-refresh" variant="secondary" disabled={loading || busy} onClick={store.refresh}>
            <Icon name="refresh" size={16} />Làm mới
          </Button>
        </div>
        {loading && !state.posts.length && <FeedLoading />}
        {state.status === 'error' && <div className="feed-error" role="alert"><h2>Chưa tải được bảng tin</h2><p>{state.error.message}</p><Button variant="secondary" onClick={store.refresh}>Thử tải lại</Button></div>}
        {state.status === 'ready' && !state.hasNext && !state.posts.length && <section className="feed-empty">
          <span className="feed-empty-icon"><Icon name="compose" size={25} /></span>
          <h3>Bảng tin chưa có bài viết</h3>
          <p>Chia sẻ một khoảnh khắc hoặc một điều bạn đang nghĩ tới.</p>
          <Button onClick={() => composerInput.current?.focus()}>Viết bài đầu tiên</Button>
        </section>}
        <div className="post-list" aria-busy={loading}>
          {state.posts.map(post => <PostCard
            key={post.post_id}
            post={post}
            user={user}
            feedStore={store}
            busy={state.busyPosts[post.post_id] || loading}
            error={state.postErrors[post.post_id]}
            uncertain={state.uncertainPosts[post.post_id]}
            onReact={type => store.toggleReaction(post.post_id, type)}
            onReconcile={() => store.reconcilePost(post.post_id)}
          />)}
        </div>
        {state.moreError && <div className="feed-error" role="alert"><p>Chưa tải thêm được bài viết: {state.moreError.message}</p><Button variant="secondary" onClick={store.loadMore}>Thử tải thêm</Button></div>}
        {showPagination && <div className="feed-pagination" ref={pagination}>
          {canAutoLoad ? <p role="status">{state.loadingMore ? 'Đang tải thêm bài viết…' : ''}</p>
            : <Button variant="secondary" disabled={state.loadingMore} onClick={store.loadMore}>{state.loadingMore ? 'Đang tải…' : 'Xem thêm bài viết'}<Icon name="chevron" size={16} /></Button>}
        </div>}
        {!state.hasNext && state.posts.length > 0 && state.status === 'ready' && <p className="feed-end">Bạn đã xem hết bài viết hiện có.</p>}
      </div>
      <aside className="feed-companion" aria-label="Góc của bạn">
      <section className="feed-aside">
        <div className="feed-profile-banner" aria-hidden="true" />
        <div className="feed-profile-summary">
          <Avatar url={user.avatar_url} name={user.full_name} />
          <h2>{user.full_name}</h2>
          <p>Góc nhỏ của bạn trên Gần.</p>
        </div>
        <div className="feed-shortcuts">
          <Link to="/profile"><Icon name="person" size={17} />Trang cá nhân<Icon name="arrow" size={16} /></Link>
          <Link to="/friends"><Icon name="people" size={17} />Bạn bè<Icon name="arrow" size={16} /></Link>
          <Link to="/saved"><Icon name="bookmark" size={17} />Bài viết đã lưu<Icon name="arrow" size={16} /></Link>
        </div>
      </section>
      <section className="feed-connection-note">
        <span className="eyebrow">THÊM MỘT CHÚT ĐỒNG ĐIỆU</span>
        <Icon name="heart" size={30} />
        <h2>Biết đâu,<br />là một người đặc biệt.</h2>
        <p>Dành chỗ cho những cuộc gặp gỡ có ý nghĩa, theo nhịp của riêng bạn.</p>
        <Link to="/dating">Khám phá Hẹn hò<Icon name="arrow" size={16} /></Link>
      </section>
      <p className="feed-companion-footnote">MỘT CHÚT GẦN HƠN, MỖI NGÀY.</p>
      </aside>
    </div>
  </div>
}

export default function FeedPage() {
  const { user } = useAuth()
  if (!user?.user_id) return <section className="empty-state"><h1>Bảng tin</h1><p>Tài khoản này chưa có hồ sơ người dùng để sử dụng bảng tin.</p></section>
  return <FeedWorkspace key={user.user_id} user={user} />
}
