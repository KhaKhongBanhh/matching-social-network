import { useId, useRef } from 'react'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { useAnimatedDialog } from '../../components/ui/useAnimatedDialog.js'
import { trapDialogTab } from '../../components/ui/dialogFocus.js'

export default function StoryDialog({ title, triggerRef, onClose, busy, viewer, onKey, children }) {
  const titleId = useId()
  const dialog = useRef(null)
  const closeButton = useRef(null)
  const { dismiss, modalEvents } = useAnimatedDialog({ dialog, closeButton, triggerRef, onClose })

  function onKeyDown(event) {
    trapDialogTab(event)
    if (!busy) onKey?.(event)
  }

  return <dialog ref={dialog} className={`animated-dialog story-dialog${viewer ? ' story-dialog--viewer' : ''}`}
    aria-labelledby={titleId} {...modalEvents} onKeyDown={onKeyDown}
    onCancel={event => { event.preventDefault(); if (!busy) dismiss() }}
    onClick={event => { if (!busy && event.target === event.currentTarget) dismiss() }}>
    <div className="story-dialog-shell">
      <header className="story-dialog-header">
        <div className="story-dialog-heading">
          {viewer && <span className="brand-mark" aria-hidden="true"><i /><i /></span>}
          <h2 id={titleId}>{title}</h2>
        </div>
        <Button ref={closeButton} variant="secondary" className="story-icon-button" aria-label="Đóng" disabled={busy} onClick={dismiss}>
          <Icon name="close" size={20} />
        </Button>
      </header>
      {children}
    </div>
  </dialog>
}
