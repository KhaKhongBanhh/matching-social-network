import { useEffect, useRef, useState } from 'react'
import Icon from '../../components/ui/Icon.jsx'
import ReportButton from '../safety/ReportButton.jsx'
import { userProfilePath } from '../../services/userProfilePath.js'

export default function ProfileMenu({ userId, name, disabled, onBlock }) {
  const menu = useRef(null), toggle = useRef(null)
  const [feedback, setFeedback] = useState(null)
  useEffect(() => {
    function dismiss(event) {
      if (!menu.current?.open) return
      if (event.type === 'pointerdown' && !menu.current.contains(event.target)) menu.current.open = false
      if (event.key === 'Escape') {
        menu.current.open = false
        toggle.current?.focus()
      }
    }
    document.addEventListener('pointerdown', dismiss)
    document.addEventListener('keydown', dismiss)
    return () => {
      document.removeEventListener('pointerdown', dismiss)
      document.removeEventListener('keydown', dismiss)
    }
  }, [])

  async function copyLink() {
    menu.current.open = false
    toggle.current?.focus()
    const url = new URL(userProfilePath(userId), window.location.origin).href
    try {
      await navigator.clipboard.writeText(url)
      setFeedback({ message: 'Đã sao chép liên kết hồ sơ.' })
    } catch {
      setFeedback({ message: 'Bạn có thể chọn và sao chép liên kết bên dưới.', url })
    }
  }

  return <div className="profile-menu">
    <details ref={menu}>
      <summary ref={toggle} className="button button--secondary" aria-label={`Thao tác với ${name}`} aria-disabled={disabled}
        onClick={event => { if (disabled) event.preventDefault(); setFeedback(null) }}><Icon name="more" size={21} /></summary>
      <div className="profile-menu-items">
        <button type="button" disabled={disabled} onClick={copyLink}><Icon name="link" size={17} />Sao chép liên kết</button>
        <ReportButton targetType="USER" targetId={userId} title="Báo cáo tài khoản" before={() => { menu.current.open = false; toggle.current?.focus() }} />
        <button type="button" className="is-danger" disabled={disabled} onClick={() => {
          menu.current.open = false
          toggle.current?.focus()
          onBlock(toggle.current)
        }}><Icon name="eyeOff" size={17} />Chặn người dùng</button>
      </div>
    </details>
    {feedback && <div className="profile-copy-feedback">
      <p role="status">{feedback.message}</p>
      {feedback.url && <input aria-label="Liên kết hồ sơ để sao chép" value={feedback.url} readOnly onFocus={event => event.target.select()} />}
      <button type="button" aria-label="Đóng thông báo sao chép" onClick={() => setFeedback(null)}><Icon name="close" size={15} /></button>
    </div>}
  </div>
}
