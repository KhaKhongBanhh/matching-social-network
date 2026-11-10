import { useEffect, useId, useRef } from 'react'
import Button from '../../components/ui/Button.jsx'
import { ACTION_STATUS } from './friendsService.js'
import './friends.css'

const labels = { NONE: 'Chưa kết nối', REQUEST_SENT: 'Đã gửi lời mời', REQUEST_RECEIVED: 'Đã gửi lời mời cho bạn', FRIENDS: 'Đã là bạn bè', UNAVAILABLE: 'Không thể kết nối với tài khoản này', BLOCKED: 'Bạn đã chặn người này', SELF: 'Tài khoản của bạn' }

export function RelationshipLabel({ status }) {
  return labels[status] || 'Chưa rõ trạng thái'
}

export function RelationshipActions({ user, relation, busy, uncertain, onAction, onUnfriend }) {
  const name = user.full_name, disabled = busy || uncertain
  switch (relation?.status) {
    case 'NONE': return <Button variant="dark" disabled={disabled} aria-label={`Gửi lời mời tới ${name}`} onClick={() => onAction('send')}>Kết bạn</Button>
    case 'REQUEST_SENT': return <Button variant="secondary" disabled={disabled} aria-label={`Hủy lời mời tới ${name}`} onClick={() => onAction('cancel')}>Hủy lời mời</Button>
    case 'REQUEST_RECEIVED': return <><Button variant="dark" disabled={disabled} aria-label={`Chấp nhận lời mời của ${name}`} onClick={() => onAction('accept')}>Chấp nhận</Button><Button variant="secondary" disabled={disabled} aria-label={`Từ chối lời mời của ${name}`} onClick={() => onAction('reject')}>Từ chối</Button></>
    case 'FRIENDS': return <Button variant="secondary" disabled={disabled} aria-label={`Hủy kết bạn với ${name}`} onClick={onUnfriend}>Hủy kết bạn</Button>
    default: return null
  }
}

export function UnfriendDialog({ target, relationship, busy, error, uncertain, onCancel, onConfirm, onCheck }) {
  const dialog = useRef(null), keep = useRef(null), id = useId()
  useEffect(() => { const node = dialog.current; node.showModal(); keep.current?.focus(); return () => node.close() }, [])
  const expectedId = target.relationship.friendship_id
  const changed = relationship?.status !== 'FRIENDS' || Boolean(expectedId && relationship.friendship_id !== expectedId)
  return <dialog ref={dialog} className="friend-confirm" aria-labelledby={id} onCancel={event => { event.preventDefault(); if (!busy) onCancel() }}>
    <h2 id={id}>Hủy kết bạn với {target.user.full_name}?</h2>
    <p>Nếu muốn kết nối lại, bạn cần gửi một lời mời kết bạn mới.</p>
    {error && <p className="friend-error" role="alert">{error.message}</p>}
    {(uncertain || changed) && <div className="friend-error" role="alert"><p>{uncertain ? 'Chưa rõ thao tác đã hoàn tất hay chưa.' : 'Quan hệ với người này đã thay đổi.'} Hãy kiểm tra trạng thái mới nhất.</p><Button variant="secondary" disabled={busy} onClick={onCheck}>Kiểm tra trạng thái</Button></div>}
    <footer><Button ref={keep} variant="secondary" disabled={busy} onClick={onCancel}>Giữ lại</Button><Button variant="dark" disabled={busy || uncertain || changed} onClick={onConfirm}>{busy ? 'Đang xử lý…' : 'Hủy kết bạn'}</Button></footer>
  </dialog>
}

export function BlockDialog({ action, target, relationship, busy, error, uncertain, onCancel, onConfirm, onCheck }) {
  const dialog = useRef(null), cancel = useRef(null), id = useId(), description = useId()
  useEffect(() => { const node = dialog.current; node.showModal(); cancel.current?.focus(); return () => node.close() }, [])
  const removing = action === 'unblock'
  const changed = !ACTION_STATUS[action].includes(relationship?.status)
    || Boolean(removing && target.relationship.block_id !== relationship?.block_id)
  return <dialog ref={dialog} className="friend-confirm" aria-labelledby={id} aria-describedby={description}
    onCancel={event => { event.preventDefault(); if (!busy) onCancel() }}>
    <h2 id={id}>{removing ? 'Bỏ chặn' : 'Chặn'} {target.user.full_name}?</h2>
    <p id={description}>{removing
      ? 'Bạn sẽ gỡ lệnh chặn của mình với người này. Nếu muốn kết bạn lại, bạn có thể gửi một lời mời mới.'
      : 'Quan hệ bạn bè và các lời mời đang chờ giữa hai người sẽ được gỡ. Hai người sẽ bị giới hạn xem hồ sơ và gửi tin nhắn trực tiếp cho nhau.'}</p>
    {error && <p className="friend-error" role="alert">{error.message}</p>}
    {!busy && (uncertain || changed) && <div className="friend-error" role="alert">
      <p>{uncertain ? 'Chưa xác nhận được kết quả. Hãy kiểm tra trạng thái trước khi thao tác tiếp.' : 'Trạng thái đã thay đổi. Hãy kiểm tra lại.'}</p>
      <Button variant="secondary" disabled={busy} onClick={onCheck}>Kiểm tra trạng thái</Button>
    </div>}
    <footer>
      <Button ref={cancel} variant="secondary" disabled={busy} onClick={onCancel}>Hủy</Button>
      <Button variant={removing ? 'dark' : 'danger'} disabled={busy || uncertain || changed} onClick={onConfirm}>
        {busy ? 'Đang xử lý…' : removing ? 'Bỏ chặn' : 'Chặn'}
      </Button>
    </footer>
  </dialog>
}
