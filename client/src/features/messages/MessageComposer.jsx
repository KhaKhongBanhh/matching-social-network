import { useEffect, useId, useMemo, useRef, useSyncExternalStore } from 'react'
import Button from '../../components/ui/Button.jsx'
import { messageDrafts } from './messageRuntime.js'
import { createMessageSender, shouldSendOnEnter, textLength } from './messageSender.js'

export default function MessageComposer({ service, id, viewerId, disabled, onConfirmed }) {
  const draft = useMemo(() => messageDrafts.forThread(viewerId, id), [viewerId, id])
  const sender = useMemo(() => createMessageSender(service, id, viewerId, draft), [service, id, viewerId, draft])
  const state = useSyncExternalStore(draft.subscribe, draft.getSnapshot)
  const input = useRef(null), label = useId()
  useEffect(() => { sender.activate(); return () => sender.dispose() }, [sender])
  const busy = ['sending', 'checking'].includes(state.phase)
  async function submit(event) {
    event.preventDefault()
    if (disabled) return
    const message = await sender.send()
    if (message) { onConfirmed(message); input.current?.focus() }
  }
  async function check() {
    const message = await sender.check()
    if (message) { onConfirmed(message); input.current?.focus() }
  }
  return <form className="message-composer" onSubmit={submit} noValidate aria-busy={busy}>
    <label htmlFor={label}>Tin nhắn của bạn</label>
    <textarea id={label} ref={input} rows={3} placeholder="Viết tin nhắn…" value={state.content}
      readOnly={disabled || busy || Boolean(state.pending)} aria-invalid={textLength(state.content.trim()) > 5000}
      aria-describedby={`${label}-help${state.error ? ` ${label}-error` : ''}`}
      onChange={event => draft.set({ content: event.target.value, error: null, notice: null })}
      onKeyDown={event => { if (shouldSendOnEnter(event)) { event.preventDefault(); if (!state.pending) event.currentTarget.form.requestSubmit() } }} />
    <div className="message-composer-actions"><small id={`${label}-help`}>Enter để gửi · Shift+Enter xuống dòng · {textLength(state.content.trim()).toLocaleString('vi-VN')} / 5.000</small>
      {!state.pending && <Button type="submit" disabled={disabled || busy || !state.content.trim() || textLength(state.content.trim()) > 5000}>Gửi tin nhắn</Button>}
      {busy && <span role="status">{state.phase === 'sending' ? 'Đang gửi…' : 'Đang kiểm tra…'}</span>}
    </div>
    {state.error && <div className="feed-error" role="alert" id={`${label}-error`}><p>{state.error}</p></div>}
    {state.pending && !busy && <div className="message-recovery"><Button variant="secondary" disabled={disabled} onClick={check}>Kiểm tra lại tin đã gửi</Button>
      {state.phase === 'retryable' && <Button type="submit" disabled={disabled}>Gửi lại cùng tin</Button>}</div>}
    {state.notice && <p role="status">{state.notice}</p>}
  </form>
}
