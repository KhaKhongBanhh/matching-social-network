import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { createPortal } from 'react-dom'
import Icon from '../../components/ui/Icon.jsx'
import { trapDialogTab } from '../../components/ui/dialogFocus.js'
import { useAuth } from '../auth/useAuth.js'
import { createPostService } from '../feed/postService.js'
import { postPath } from '../../services/postPath.js'
import { createPostPhotoStore, photoKeyDirection, photoSwipe } from './postPhotoStore.js'
import './photos.css'

function ViewerImage({ image, alt, onRetry }) {
  const [status, setStatus] = useState(image.src ? 'loading' : 'error')
  return <>
    {status === 'loading' && <p className="post-photo-message" role="status">Đang tải ảnh…</p>}
    {status === 'error' ? <div className="post-photo-message" role="alert"><Icon name="image" size={30} /><p>Không tải được ảnh này.</p><button type="button" onClick={onRetry}><Icon name="refresh" size={17} />Thử tải lại ảnh</button></div>
      : <img src={image.src} alt={alt} draggable="false" referrerPolicy="no-referrer" className={status === 'loading' ? 'is-loading' : undefined} onLoad={() => setStatus('ready')} onError={() => setStatus('error')} />}
  </>
}
function Thumbnail({ image, index, selected, onSelect }) {
  const [failed, setFailed] = useState(false), ref = useRef(null)
  useEffect(() => {
    if (!selected || !ref.current) return
    const node = ref.current, rail = node.parentElement
    const itemRect = node.getBoundingClientRect(), railRect = rail.getBoundingClientRect()
    if (itemRect.left < railRect.left + 8) rail.scrollBy({ left: itemRect.left - railRect.left - 8, behavior: 'instant' })
    else if (itemRect.right > railRect.right - 8) rail.scrollBy({ left: itemRect.right - railRect.right + 8, behavior: 'instant' })
  }, [selected])
  return <button ref={ref} type="button" className="post-photo-thumbnail" aria-label={`Xem ảnh ${index + 1}`} aria-pressed={selected} onClick={onSelect}>
    {image.src && !failed ? <img src={image.src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} /> : <Icon name="image" size={20} />}
    <span>{index + 1}</span>
  </button>
}

function Viewer({ request, postId, mediaId, mediaIndex, from, onClose }) {
  const store = useMemo(() => createPostPhotoStore(createPostService({ request }), { postId, mediaId, mediaIndex, apiBase: import.meta.env.VITE_API_BASE_URL || '/api' }), [request, postId, mediaId, mediaIndex])
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const dialog = useRef(null), closeButton = useRef(null), swipe = useRef(null), id = useId()
  const image = state.images[state.index], loading = ['idle', 'loading'].includes(state.status)
  useEffect(() => {
    const node = dialog.current, previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'; node.showModal(); closeButton.current?.focus({ preventScroll: true })
    void store.start()
    const resume = () => { if (document.visibilityState === 'visible') void store.reload() }
    window.addEventListener('focus', resume); document.addEventListener('visibilitychange', resume)
    return () => {
      window.removeEventListener('focus', resume); document.removeEventListener('visibilitychange', resume)
      store.dispose(); node.close(); document.body.style.overflow = previousOverflow
    }
  }, [store])
  function dismiss() { dialog.current.close(); onClose() }
  function pointerDown(event) {
    if (event.pointerType !== 'touch' || !event.isPrimary || event.target.closest('button, a')) { swipe.current = null; return }
    swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  return <dialog ref={dialog} className="post-photo-viewer" aria-labelledby={`${id}-title`} aria-describedby={`${id}-help`}
    onCancel={event => { event.preventDefault(); dismiss() }} onClick={event => { if (event.target === event.currentTarget) dismiss() }}
    onKeyDown={event => { trapDialogTab(event); const direction = photoKeyDirection(event); if (direction && state.images.length > 1) { event.preventDefault(); store.move(direction) } }}>
    <div className="post-photo-shell">
      <header className="post-photo-header"><div><h2 id={`${id}-title`}>Ảnh bài viết</h2>{state.author && <p>{state.author}</p>}</div>
        <p className="post-photo-counter" aria-live="polite">{image && !state.selectionMissing ? `Ảnh ${state.index + 1}/${state.images.length}` : ''}</p>
        <button ref={closeButton} type="button" className="post-photo-icon" aria-label="Đóng ảnh" onClick={dismiss}><Icon name="close" size={23} /></button>
      </header>
      <div className="post-photo-stage" onPointerDown={pointerDown} onPointerCancel={() => { swipe.current = null }}
        onPointerUp={event => { const direction = photoSwipe(swipe.current, { id: event.pointerId, x: event.clientX, y: event.clientY }); swipe.current = null; if (direction) store.move(direction) }}>
        {loading && <p className="post-photo-message" role="status">Đang kiểm tra và tải danh sách ảnh…</p>}
        {state.error && <div className="post-photo-message" role="alert"><Icon name="lock" size={28} /><p>{[403, 404].includes(state.error.status) ? 'Bài viết đã bị xóa hoặc bạn không còn quyền xem.' : 'Chưa tải được ảnh bài viết.'}</p><button type="button" onClick={store.reload}><Icon name="refresh" size={17} />Thử lại</button></div>}
        {state.status === 'ready' && !state.images.length && <p className="post-photo-message" role="status">Bài viết hiện không còn ảnh.</p>}
        {state.selectionMissing && <p className="post-photo-message" role="status">Ảnh bạn chọn không còn trong bài viết. Chọn ảnh khác bên dưới để xem.</p>}
        {!state.selectionMissing && image && <ViewerImage key={`${image.key}:${image.src}`} image={image} alt={`Ảnh ${state.index + 1}/${state.images.length} trong bài viết của ${state.author}`} onRetry={store.reload} />}
        {state.images.length > 1 && <><button type="button" className="post-photo-icon post-photo-prev" aria-label="Ảnh trước" onClick={() => store.move(-1)}><Icon name="back" size={24} /></button><button type="button" className="post-photo-icon post-photo-next" aria-label="Ảnh tiếp theo" onClick={() => store.move(1)}><Icon name="arrow" size={24} /></button></>}
      </div>
      {state.images.length > 0 && <div className="post-photo-thumbnails" role="group" aria-label="Chọn ảnh trong bài viết">{state.images.map((item, index) => <Thumbnail key={`${item.key}:${item.src}`} image={item} index={index} selected={!state.selectionMissing && index === state.index} onSelect={() => store.choose(index)} />)}</div>}
      <footer className="post-photo-footer"><p id={`${id}-help`}>{state.images.length > 1 ? 'Dùng phím ← → hoặc vuốt để chuyển ảnh. ' : ''}Nhấn Esc để đóng.</p>{from && state.status === 'ready' && <Link to={postPath(postId)} state={{ from }} onClick={dismiss}>Xem bài gốc<Icon name="arrow" size={16} /></Link>}</footer>
    </div>
  </dialog>
}

export default function PostPhotoViewer(props) {
  const { user, status, request } = useAuth()
  return status === 'authenticated' && user?.user_id ? createPortal(<Viewer key={`${user.user_id}:${props.postId}`} {...props} request={request} />, document.body) : null
}
