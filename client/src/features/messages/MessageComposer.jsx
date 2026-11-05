import { MessageRealtimeContext } from './messageRealtimeContext.js'
import { createTypingSender } from './typingState.js'
import { useContext, useEffect, useId, useMemo, useRef, useSyncExternalStore } from 'react'
import { validateAttachments } from './messageAttachments.js'
import { SelectedAttachment } from './MessageAttachment.jsx'
import Button from '../../components/ui/Button.jsx'
import { messageDrafts } from './messageRuntime.js'
import { createMessageSender, shouldSendOnEnter, textLength } from './messageSender.js'

export default function MessageComposer({ service, id, viewerId, disabled, onConfirmed }) {
  const realtime = useContext(MessageRealtimeContext)
  const typing = useMemo(() => createTypingSender(realtime, id), [realtime, id])
  useEffect(() => {
    const stop = () => typing.stop()
    window.addEventListener('blur', stop); document.addEventListener('visibilitychange', stop)
    return () => { typing.stop(); window.removeEventListener('blur', stop); document.removeEventListener('visibilitychange', stop) }
  }, [typing])
  const draft = useMemo(() => messageDrafts.forThread(viewerId, id), [viewerId, id])
  const sender = useMemo(() => createMessageSender(service, id, viewerId, draft), [service, id, viewerId, draft])
  const state = useSyncExternalStore(draft.subscribe, draft.getSnapshot)
  const input = useRef(null), label = useId()
  useEffect(() => { sender.activate(); return () => sender.dispose() }, [sender])
  const busy = ['sending', 'checking'].includes(state.phase)
  async function submit(event) {
    event.preventDefault()
    if (disabled) return
    typing.stop()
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
      onBlur={() => typing.stop()}
      onChange={event => { draft.set({ content: event.target.value, error: null, notice: null }); if (document.visibilityState === 'visible' && document.hasFocus()) typing.input(event.target.value) }}
      onKeyDown={event => { if (shouldSendOnEnter(event)) { event.preventDefault(); if (!state.pending) event.currentTarget.form.requestSubmit() } }} />
    <label className="message-file-picker">Đính kèm ảnh hoặc PDF
      <input type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf"
        disabled={disabled || busy || Boolean(state.pending)} onChange={event => {
          const files = [...(state.files || []), ...event.target.files]
          const error = validateAttachments(files)
          draft.set(error ? { error } : { files, error: null, notice: null })
          event.target.value = ''
        }} />
    </label>
    <small>Tối đa 5 tệp, mỗi tệp 10 MiB.</small>
    <ul className="selected-attachments">{(state.files || []).map((file, index) => <li key={index}>
      <SelectedAttachment file={file} />
      <Button variant="secondary" disabled={disabled || busy || Boolean(state.pending)}
        onClick={() => draft.set({ files: state.files.filter((_, position) => position !== index), error: null })}>Gỡ {file.name}</Button>
    </li>)}</ul>
    <div className="message-composer-actions"><small id={`${label}-help`}>Enter để gửi · Shift+Enter xuống dòng · {textLength(state.content.trim()).toLocaleString('vi-VN')} / 5.000</small>
      {!state.pending && <Button type="submit" disabled={disabled || busy || (!state.content.trim() && !state.files?.length) || textLength(state.content.trim()) > 5000}>Gửi tin nhắn</Button>}
      {busy && <span role="status">{state.phase === 'sending' ? 'Đang gửi…' : 'Đang kiểm tra…'}</span>}
    </div>
    {state.error && <div className="feed-error" role="alert" id={`${label}-error`}><p>{state.error}</p></div>}
    {state.pending && !busy && <div className="message-recovery"><Button variant="secondary" disabled={disabled} onClick={check}>Kiểm tra lại tin đã gửi</Button>
      {state.phase === 'retryable' && <Button type="submit" disabled={disabled}>Gửi lại cùng tin</Button>}</div>}
    {state.notice && <p role="status">{state.notice}</p>}
  </form>
}
