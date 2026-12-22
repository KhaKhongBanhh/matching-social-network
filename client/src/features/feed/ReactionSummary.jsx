import { lazy, Suspense, useId, useRef, useState } from 'react'
import { rankedReactions } from './reactions.js'
import '../reactions/reaction-people.css'

const number = new Intl.NumberFormat('vi-VN')
const ReactionPeopleDialog = lazy(() => import('../reactions/ReactionPeopleDialog.jsx'))

export default function ReactionSummary({ summary, postId, viewerId }) {
  const [open, setOpen] = useState(false)
  const [visited, setVisited] = useState(false)
  const trigger = useRef(null)
  const id = useId()
  // Retain the entry after opening: a remote last-reaction removal must not
  // unmount the dialog or its focus-return target when the count reaches zero.
  if (!Number.isSafeInteger(summary?.total) || summary.total < 0 || (!summary.total && !visited)) return null
  const ranked = rankedReactions(summary)
  const description = ranked.map(item => `${number.format(item.count)} ${item.label}`).join(', ')
  return <div className="post-reaction-summary">
    <button ref={trigger} type="button" className="reaction-summary-trigger" aria-label={`Xem người đã bày tỏ cảm xúc: ${number.format(summary.total)} lượt${description ? ', ' + description : ''}`}
      title={description || 'Xem danh sách cảm xúc'} aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => { setVisited(true); setOpen(true) }}>
    {ranked.length > 0 && <span className="reaction-summary-icons" aria-hidden="true">
      {ranked.slice(0, 3).map(item => <span className="reaction-summary-icon" key={item.type}>{item.emoji}</span>)}
    </span>}
    <span aria-hidden="true">{number.format(summary.total)} cảm xúc</span>
    </button>
    {open && <Suspense fallback={<span className="reaction-summary-pending" role="status">Đang mở danh sách…</span>}>
      <ReactionPeopleDialog id={id} postId={postId} viewerId={viewerId} triggerRef={trigger} onClose={() => setOpen(false)} />
    </Suspense>}
  </div>
}
