import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { useAuth } from '../auth/useAuth.js'
import { createFeedStore } from '../feed/feedStore.js'
import { createProfilePostsService } from '../feed/profilePostsService.js'
import PostPhotoTrigger from '../photos/PostPhotoTrigger.jsx'
import { collectProfilePhotos } from './profilePhotos.js'

function GalleryImage({ src }) {
  const [failed, setFailed] = useState(false)
  return src && !failed ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    : <span className="profile-gallery-missing"><Icon name="image" size={23} /><span>Không tải được ảnh</span></span>
}

export default function ProfileGallery({ userId }) {
  const { request } = useAuth()
  const { pathname } = useLocation()
  const store = useMemo(() => createFeedStore(createProfilePostsService({ request }, userId), 10, { clearOnRefresh: true }), [request, userId])
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  useEffect(() => { void store.start(); return () => store.dispose() }, [store])
  const photos = collectProfilePhotos(state.posts, import.meta.env.VITE_API_BASE_URL || '/api')
  const loading = state.status === 'idle' || state.status === 'loading'
  const from = `${pathname.replace(/\/+$/, '')}?tab=photos`

  return <section className="profile-gallery my-profile-card" aria-label="Ảnh đã đăng">
    <div className="profile-gallery-header">
      <h2>Ảnh đã đăng</h2>
      <Button variant="secondary" onClick={store.refresh} disabled={loading || state.loadingMore}><Icon name="refresh" size={16} />Làm mới ảnh</Button>
    </div>
    {loading && <p className="profile-gallery-message" role="status">Đang tải ảnh…</p>}
    {state.error && <p className="profile-gallery-message" role="alert">{state.error.status === 404 ? 'Hồ sơ này hiện không khả dụng.' : 'Chưa tải được ảnh. Hãy thử làm mới.'}</p>}
    {state.status === 'ready' && !photos.length && <p className="profile-gallery-message" role="status">
      {state.hasNext ? 'Chưa thấy ảnh trong các bài đã tải. Bạn có thể xem thêm các bài cũ.' : 'Chưa có ảnh để hiển thị.'}
    </p>}
    {!!photos.length && <div className="profile-gallery-grid">
      {photos.map(({ key, src, postId, mediaId, mediaIndex }, index) => <PostPhotoTrigger
        key={`${key}:${src ?? ''}`}
        postId={postId} mediaId={mediaId} mediaIndex={mediaIndex} from={from}
        title={`Ảnh ${index + 1} đã đăng`}
        className="profile-photo-trigger profile-photo-trigger--gallery"
      >
        <GalleryImage src={src} />
      </PostPhotoTrigger>)}
    </div>}
    {state.moreError && <p className="profile-gallery-message" role="alert">Chưa tải được các bài cũ. Vui lòng thử lại.</p>}
    {state.hasNext && <div className="profile-gallery-more">
      <Button variant="secondary" onClick={store.loadMore} disabled={loading || state.loadingMore}>
        {state.loadingMore ? 'Đang tải…' : state.moreError ? 'Thử tải thêm' : 'Xem thêm'}
      </Button>
    </div>}
  </section>
}
