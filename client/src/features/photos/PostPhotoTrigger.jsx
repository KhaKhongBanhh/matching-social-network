import { lazy, Suspense, useRef, useState } from 'react'
const PostPhotoViewer = lazy(() => import('./PostPhotoViewer.jsx'))

export default function PostPhotoTrigger({ postId, mediaId, mediaIndex, title, className, children, from }) {
  const [open, setOpen] = useState(false), trigger = useRef(null)
  return <>
    <button ref={trigger} type="button" className={className} aria-label={title} aria-haspopup="dialog" onClick={() => setOpen(true)}>{children}</button>
    {open && <Suspense fallback={<span className="sr-only" role="status">Đang mở khung xem ảnh…</span>}><PostPhotoViewer postId={postId} mediaId={mediaId} mediaIndex={mediaIndex} from={from}
      onClose={() => { setOpen(false); trigger.current?.focus({ preventScroll: true }) }} /></Suspense>}
  </>
}
