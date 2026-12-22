import { lazy, Suspense, useContext, useRef, useState } from 'react'
import Icon from '../../components/ui/Icon.jsx'
import { ShareContext } from './shareContext.js'
const ShareDialog = lazy(() => import('./PostShareDialog.jsx'))

export default function PostShareButton({ postId, userId }) {
  const registry = useContext(ShareContext), [open, setOpen] = useState(false), trigger = useRef(null)
  if (!registry) return null
  return <>
    <button ref={trigger} type="button" className="post-share-button" aria-label="Chia sẻ" title="Chia sẻ" aria-haspopup="dialog" onClick={() => setOpen(true)}><Icon name="share" size={21} /></button>
    {open && <Suspense fallback={<span className="sr-only" role="status">Đang mở chia sẻ…</span>}><ShareDialog registry={registry} postId={postId} userId={userId} onClose={() => { setOpen(false); trigger.current?.focus({ preventScroll: true }) }} /></Suspense>}
  </>
}
