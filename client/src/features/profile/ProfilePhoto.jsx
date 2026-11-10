import { useEffect, useId, useRef, useState } from 'react'
import Avatar from '../../components/ui/Avatar.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { resolveMediaUrl } from '../../services/mediaUrl.js'
import ProfileCover from './ProfileCover.jsx'

function PhotoViewer({ src, title, kind, onDismiss, children }) {
  const dialog = useRef(null)
  const closeButton = useRef(null)
  const headingId = useId()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    closeButton.current?.focus()
    return () => element.close()
  }, [])

  function dismiss() {
    dialog.current.close()
    onDismiss()
  }

  return <dialog
    ref={dialog}
    className={`profile-photo-viewer profile-photo-viewer--${kind}`}
    aria-labelledby={headingId}
    onCancel={event => { event.preventDefault(); dismiss() }}
    onClick={event => { if (event.target === event.currentTarget) dismiss() }}
  >
    <div className="profile-photo-viewer-bar">
      <h2 id={headingId}>{title}</h2>
      <button ref={closeButton} type="button" aria-label="Đóng ảnh" onClick={dismiss}><Icon name="close" size={22} /></button>
    </div>
    <div className="profile-photo-viewer-stage">
      {failed ? <p role="status">Không tải được ảnh.</p> : <img src={src} alt={title} referrerPolicy="no-referrer" onError={() => setFailed(true)} />}
    </div>
    {children && <footer className="profile-photo-viewer-footer">{children}</footer>}
  </dialog>
}

export function PhotoTrigger({ src, title, kind, fallback, children }) {
  const [failed, setFailed] = useState(false)
  const [viewing, setViewing] = useState(false)
  const trigger = useRef(null)

  function closeViewer() {
    setViewing(false)
    trigger.current?.focus({ preventScroll: true })
  }

  if (!src || failed) return fallback
  return <>
    <button
      ref={trigger}
      type="button"
      className={`profile-photo-trigger profile-photo-trigger--${kind}${kind === 'avatar' ? ' avatar' : ''}`}
      aria-label={`Xem ${title}`}
      aria-haspopup="dialog"
      onClick={() => setViewing(true)}
    >
      <img className={kind === 'cover' ? 'profile-cover-image' : undefined} src={src} alt="" loading={kind === 'gallery' ? 'lazy' : undefined} referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    </button>
    {viewing && <PhotoViewer src={src} title={title} kind={kind} onDismiss={closeViewer}>{children}</PhotoViewer>}
  </>
}

export default function ProfilePhoto({ kind, url, name, emptyLabel }) {
  const src = resolveMediaUrl(url, import.meta.env.VITE_API_BASE_URL || '/api')
  const avatar = kind === 'avatar'
  const title = `${avatar ? 'Ảnh đại diện' : 'Ảnh bìa'} của ${name || 'người dùng'}`
  const fallback = avatar ? <Avatar name={name} /> : <ProfileCover name={name} emptyLabel={emptyLabel} />
  return src ? <PhotoTrigger key={src} src={src} title={title} kind={kind} fallback={fallback} /> : fallback
}
