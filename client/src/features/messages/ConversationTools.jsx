import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowUpRight, Bell, BellOff, Ban, ChevronRight, Files, Images, Link2, Search, X } from 'lucide-react'
import Avatar from '../../components/ui/Avatar.jsx'
import { useAuth } from '../auth/useAuth.js'
import ReportButton from '../safety/ReportButton.jsx'
import { createFriendsService } from '../friends/friendsService.js'
import { BlockDialog } from '../friends/RelationshipControls.jsx'
import MessageAttachment from './MessageAttachment.jsx'
import { useMutedChats, setMuted } from './chatMute.js'

function collect(items) {
  const media = [], files = [], links = new Set()
  for (let i = items.length - 1; i >= 0; i--) {
    const row = items[i]
    if (row.is_deleted || row.type === 'SYSTEM' || ['BLOCKED','FLAGGED'].includes(row.moderation_status)
      || ['LABEL_1','LABEL_2'].includes(row.moderation_label)) continue
    for (const file of row.attachments) {
      if (/^(image|video)\//.test(file.mime_type)) media.push(file)
      else files.push(file)
    }
    for (const [value] of (row.content || '').matchAll(/https?:\/\/[^\s<>"']+/giu)) {
      try {
        const url = new URL(value.replace(/[.,!?;:]+$/u, ''))
        if (!url.username && !url.password) links.add(url.href)
      } catch { /* Ignore malformed links. */ }
    }
  }
  return { media, files, links: [...links] }
}

function Safety({ peer, viewerId }) {
  const { request } = useAuth()
  const service = useMemo(() => createFriendsService({ request }, viewerId), [request, viewerId])
  const [relation, setRelation] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()
  const targetId = peer.user_id
  async function check() {
    setBusy(true)
    setError(null)
    try {
      const current = await service.status(targetId, { action: 'block' })
      if (current.status === 'BLOCKED') {
        setRelation(null)
        setError(new Error('Bạn đã chặn tài khoản này. Có thể bỏ chặn trong mục Bạn bè.'))
      } else setRelation(current)
    } catch (e) { setError(e) }
    finally { setBusy(false) }
  }
  async function confirm() {
    setBusy(true)
    try {
      await service.mutate('block', targetId, relation)
      navigate('/messages', { replace: true })
    } catch (e) { setError(e) }
    finally { setBusy(false) }
  }
  return <section className="chat-section">
    <h4>Quyền riêng tư và an toàn</h4>
    <ReportButton targetType="USER" targetId={targetId} title="Báo cáo" />
    <button type="button" className="chat-option chat-block" disabled={busy} onClick={check}><Ban size={19} />Chặn người dùng<ChevronRight /></button>
    {!relation && error && <p role="alert">{error.message}</p>}
    {relation && <BlockDialog action="block" target={{ user: peer, relationship: relation }} relationship={relation}
      busy={busy} error={error} uncertain={Boolean(error)} onCheck={check} onConfirm={confirm}
      onCancel={() => { setError(null); setRelation(null) }} />}
  </section>
}

function Sharing({ items, service, id, more, disabled, error }) {
  const data = useMemo(() => collect(items), [items])
  const [opened, open] = useState('')
  const [selected, select] = useState(null)
  const dialog = useRef(null)
  const current = data.media.find(file => file.attachment_id === selected)
  function row(key, icon, title) {
    const expanded = key === opened
    return <button type="button" className="chat-option" aria-expanded={expanded}
      onClick={() => open(expanded ? '' : key)}>
      {icon}{title}<small>{data[key].length}</small><ChevronRight />
    </button>
  }
  const attachment = file => <MessageAttachment key={file.attachment_id} file={file} service={service} conversationId={id} />
  return <section className="chat-section">
    <h4>Nội dung đã chia sẻ</h4>
    {row('media', <Images size={19} />, 'Ảnh và video')}
    {data.media.length > 0 && <div className={opened === 'media' ? 'chat-grid expanded' : 'chat-grid'}>
      {data.media.slice(0, opened === 'media' ? undefined : 4).map((file, i) => {
        const extra = i === 3 && data.media.length > 4 && opened !== 'media'
        return <div className="chat-tile" key={file.attachment_id}>
          {file.mime_type.startsWith('image/') ? attachment(file) : <span>Video</span>}
          <button type="button" aria-label={extra ? 'Xem tất cả ảnh và video' : 'Xem ' + (file.file_name || 'tệp')}
            onClick={() => {
              if (extra) return open('media')
              select(file.attachment_id)
              dialog.current.showModal()
            }}>{extra && <span>+{data.media.length - 3}</span>}</button>
        </div>
      })}
    </div>}
    <dialog ref={dialog} className="chat-viewer" aria-label="Tệp đã chia sẻ" onClose={() => select(null)}>
      <button type="button" className="message-icon-button" aria-label="Đóng xem tệp" onClick={() => dialog.current.close()}><X /></button>
      {current ? attachment(current) : <p>Tệp không còn khả dụng.</p>}
    </dialog>
    {row('files', <Files size={19} />, 'Tệp đã chia sẻ')}
    {opened === 'files' && data.files.map(attachment)}
    {row('links', <Link2 size={19} />, 'Liên kết')}
    {opened === 'links' && data.links.map(url => <a className="chat-url" href={url} key={url} target="_blank" rel="noopener noreferrer">{url}</a>)}
    {opened && !data[opened].length && <p role="status">Chưa có trong các tin đã tải.</p>}
    {more && <button type="button" className="chat-more" onClick={more} disabled={disabled}>Tải tin cũ hơn</button>}
    {error && <p role="alert">Chưa tải được tin cũ. Vui lòng thử lại.</p>}
  </section>
}

export default function ConversationTools({ person, peer, profile, viewerId, id, state, service, more, disabled, search, children }) {
  const muted = useMutedChats(viewerId).has(id)
  const [error, setError] = useState(false)
  const mute = useRef(null)
  return <>
    <div className="conversation-info-profile">
      <Avatar name={person.name} url={person.url} /><strong>{person.name}</strong>
      {profile && <Link className="chat-profile-action" to={profile}>Xem trang cá nhân <ArrowUpRight size={16} /></Link>}
    </div>
    <div className="chat-section">
      <button className="chat-option" type="button" onClick={search}><Search size={19} />Tìm kiếm tin nhắn<ChevronRight /></button>
      <button className="chat-option" type="button" onClick={() => mute.current.showModal()}>
        {muted ? <BellOff size={19} /> : <Bell size={19} />}{muted ? 'Bật thông báo' : 'Tắt thông báo'}<ChevronRight />
      </button>
      {error && <p role="alert">Trình duyệt không cho phép lưu tùy chọn.</p>}
      <dialog className="chat-confirm" ref={mute}>
        <h3>{muted ? 'Bật lại thông báo?' : 'Tắt thông báo?'}</h3>
        <p>{muted ? 'Hiện lại dấu và số tin chưa đọc trên trình duyệt này.' : 'Ẩn dấu và số tin chưa đọc của hội thoại trên trình duyệt này. Bạn vẫn nhận tin nhắn và cuộc gọi.'}</p>
        <footer><button type="button" className="button" onClick={() => mute.current.close()}>Hủy</button>
          <button type="button" className="button button--primary" onClick={() => {
            try { setMuted(viewerId, id, !muted); setError(false) } catch { setError(true) }
            mute.current.close()
          }}>Xác nhận</button></footer>
      </dialog>
    </div>
    <Sharing items={state.items} id={id} service={service} more={state.next !== null ? more : null} disabled={disabled} error={state.moreError} />
    {profile && <Safety key={peer.user_id} peer={peer} viewerId={viewerId} />}
    {children}
  </>
}
