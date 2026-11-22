import { MessageRealtimeContext } from './messageRealtimeContext.js'
import { createTypingSender } from './typingState.js'
import { useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { validateAttachments } from './messageAttachments.js'
import { SelectedAttachment } from './MessageAttachment.jsx'
import Button from '../../components/ui/Button.jsx'
import Icon from '../../components/ui/Icon.jsx'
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
  const [emojiOpen, setEmojiOpen] = useState(false)
  useLayoutEffect(() => {
    if (!input.current) return
    input.current.style.height = 'auto'
    input.current.style.height = `${Math.min(input.current.scrollHeight, 120)}px`
  }, [state.content])
  function insertEmoji(emoji) {
    const box = input.current, start = box.selectionStart, end = box.selectionEnd
    draft.set({ content: state.content.slice(0, start) + emoji + state.content.slice(end), error: null, notice: null })
    setEmojiOpen(false)
    requestAnimationFrame(() => { box.focus(); box.setSelectionRange(start + emoji.length, start + emoji.length) })
    if (document.visibilityState === 'visible' && document.hasFocus()) typing.input(emoji)
  }
  useEffect(() => { sender.activate(); return () => sender.dispose() }, [sender])
  const busy = ['sending', 'checking'].includes(state.phase)
  async function submit(event) {
    event.preventDefault()
    if (disabled) return
    setEmojiOpen(false)
    typing.stop()
    const message = await sender.send()
    if (message) { onConfirmed(message); input.current?.focus() }
  }
  async function check() {
    const message = await sender.check()
    if (message) { onConfirmed(message); input.current?.focus() }
  }
  return <form className="message-composer" onSubmit={submit} noValidate aria-busy={busy}
    onKeyDown={event => { if (event.key === 'Escape' && emojiOpen) { event.preventDefault(); event.stopPropagation(); setEmojiOpen(false); input.current?.focus() } }}>
    <label className="message-sr-only" htmlFor={label}>Tin nhắn của bạn</label>
    <div className="composer-pill"><div className="composer-emoji"><button type="button" className="message-icon-button" aria-label="Chọn biểu tượng cảm xúc" aria-expanded={emojiOpen} aria-controls={`${label}-emoji`} disabled={disabled || busy || Boolean(state.pending)} onClick={() => setEmojiOpen(!emojiOpen)}><Icon name="smile" /></button>
      {emojiOpen && <div className="emoji-picker" id={`${label}-emoji`} role="group" aria-label="Biểu tượng cảm xúc">{['😊', '❤️', '😂', '🥰', '👍', '🎉', '👋', '✨'].map(emoji => <button key={emoji} type="button" disabled={disabled || busy || Boolean(state.pending)} aria-label={`Chèn ${emoji}`} onClick={() => insertEmoji(emoji)}>{emoji}</button>)}</div>}
    </div><textarea id={label} ref={input} rows={1} placeholder="Viết tin nhắn…" value={state.content}
      readOnly={disabled || busy || Boolean(state.pending)} aria-invalid={textLength(state.content.trim()) > 5000}
      aria-describedby={`${label}-help${state.error ? ` ${label}-error` : ''}`}
      onBlur={() => typing.stop()}
      onChange={event => { draft.set({ content: event.target.value, error: null, notice: null }); if (document.visibilityState === 'visible' && document.hasFocus()) typing.input(event.target.value) }}
      onKeyDown={event => { if (shouldSendOnEnter(event)) { event.preventDefault(); if (!state.pending) event.currentTarget.form.requestSubmit() } }} />
    <label className={`message-file-picker message-icon-button${disabled || busy || state.pending ? ' is-disabled' : ''}`} title="Đính kèm ảnh hoặc PDF · Tối đa 5 tệp, mỗi tệp 10 MiB">
      <Icon name="image" /><span className="message-sr-only">Đính kèm ảnh hoặc PDF</span>
      <input type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" aria-describedby={`${label}-files-help`}
        disabled={disabled || busy || Boolean(state.pending)} onChange={event => {
          const files = [...(state.files || []), ...event.target.files]
          const error = validateAttachments(files)
          draft.set(error ? { error } : { files, error: null, notice: null })
          event.target.value = ''
        }} />
    </label>
    {!state.pending && <button className="composer-send" type="submit" aria-label="Gửi tin nhắn" title="Gửi tin nhắn" disabled={disabled || busy || (!state.content.trim() && !state.files?.length) || textLength(state.content.trim()) > 5000}><Icon name="send" size={21} /></button>}
    </div><small className="message-sr-only" id={`${label}-files-help`}>Tối đa 5 tệp, mỗi tệp 10 MiB. Chấp nhận ảnh JPEG, PNG, WebP hoặc PDF.</small>
    <ul className="selected-attachments">{(state.files || []).map((file, index) => <li key={index}>
      <SelectedAttachment file={file} />
      <Button variant="secondary" disabled={disabled || busy || Boolean(state.pending)}
        onClick={() => draft.set({ files: state.files.filter((_, position) => position !== index), error: null })}>Gỡ {file.name}</Button>
    </li>)}</ul>
    <div className="message-composer-actions"><small id={`${label}-help`}>Enter để gửi · Shift+Enter xuống dòng · {textLength(state.content.trim()).toLocaleString('vi-VN')} / 5.000</small>
      {busy && <span role="status">{state.phase === 'sending' ? 'Đang gửi…' : 'Đang kiểm tra…'}</span>}
    </div>
    {state.error && <div className="feed-error" role="alert" id={`${label}-error`}><p>{state.error}</p></div>}
    {state.pending && !busy && <div className="message-recovery"><Button variant="secondary" disabled={disabled} onClick={check}>Kiểm tra lại tin đã gửi</Button>
      {state.phase === 'retryable' && <Button type="submit" disabled={disabled}>Gửi lại cùng tin</Button>}</div>}
    {state.notice && <p role="status">{state.notice}</p>}
  </form>
}
