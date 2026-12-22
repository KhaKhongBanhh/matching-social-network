import { useEffect, useRef, useState } from 'react'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
import { REACTIONS } from '../feed/reactions.js'

export default function StoryReplyBar({ storyId, service, onBusy, onEditing }) {
  const [draft, setDraft] = useState('')
  const [pending, setPending] = useState(null)
  const [sending, setSending] = useState(false)
  const [status, setStatus] = useState(null)
  const [focused, setFocused] = useState(false)
  const active = useRef(null)

  useEffect(() => () => active.current?.abort(), [])
  useEffect(() => onEditing(focused || Boolean(draft.trim() || pending)), [draft, focused, onEditing, pending])

  async function send(payload) {
    if (active.current) return
    const job = new AbortController()
    active.current = job
    onBusy(true)
    setSending(true)
    setPending(payload)
    setStatus(null)
    try {
      const message = await service.reply(storyId, payload, job.signal)
      if (job.signal.aborted) return
      const hidden = message.moderation_status === 'BLOCKED' || message.is_deleted
      setPending(null)
      if (payload.content) setDraft('')
      setStatus(hidden ? { error: 'Phản hồi đã bị ẩn.' } : {
        text: payload.reaction ? 'Đã gửi cảm xúc.' : 'Đã gửi tin nhắn.',
      })
    } catch (error) {
      if (job.signal.aborted) return
      if ([400, 401, 403, 404, 409, 422].includes(error.status)) {
        setPending(null)
        setStatus({ error: error.message || 'Chưa gửi được phản hồi.' })
      } else {
        setStatus({ error: error.status === 429 ? 'Bạn gửi hơi nhanh. Hãy chờ một lúc rồi thử lại.' : 'Chưa xác nhận đã gửi. Bạn có thể thử lại.' })
      }
    } finally {
      active.current = null
      if (!job.signal.aborted) {
        setSending(false)
        onBusy(false)
      }
    }
  }

  function submit(event) {
    event.preventDefault()
    const content = draft.trim()
    if (!content || pending) return
    void send({ content, client_message_id: crypto.randomUUID() })
  }

  return <div className="story-response" onFocus={() => setFocused(true)}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false) }}>
    <form className="story-reply-bar" onSubmit={submit}>
      <div className="story-reply-input">
        <input type="text" aria-label="Nhắn tin trả lời tin" placeholder="Nhắn tin…" maxLength={1000}
          readOnly={Boolean(pending)} value={draft}
          onChange={event => { setDraft(event.target.value); setStatus(null) }} />
        <Button type="submit" variant="secondary" className="story-icon-button"
          aria-label="Gửi tin nhắn" disabled={Boolean(pending) || !draft.trim()}><Icon name="send" size={18} /></Button>
      </div>
      <div className="story-reply-reactions" role="group" aria-label="Gửi cảm xúc">
        {REACTIONS.map(({ type, label, emoji }) => <Button key={type} className="story-icon-button"
          variant="secondary" aria-label={label} title={label} disabled={Boolean(pending)}
          onClick={() => void send({ reaction: type, client_message_id: crypto.randomUUID() })}>{emoji}</Button>)}
      </div>
    </form>
    {sending && <p className="story-reply-status" role="status">Đang gửi…</p>}
    {status?.text && <p className="story-reply-status" role="status">{status.text}</p>}
    {status?.error && <div className="story-reply-status">
      <p role="alert">{status.error}</p>
      {pending && <Button variant="secondary" onClick={() => void send(pending)}>Thử gửi lại</Button>}
    </div>}
  </div>
}
