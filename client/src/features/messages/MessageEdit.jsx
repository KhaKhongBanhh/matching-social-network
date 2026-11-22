import { useEffect, useId, useMemo, useRef, useSyncExternalStore } from 'react'
import Button from '../../components/ui/Button.jsx'
import { createMessageEditor } from './messageEdit.js'
import { textLength, validateText } from './messageSender.js'

export default function MessageEdit({ message, conversationId, service, draft, onClose, onEdited }) {
  const dialog = useRef(null), input = useRef(null), label = useId()
  const editor = useMemo(() => createMessageEditor(service, conversationId, message.message_id, draft), [service, conversationId, message.message_id, draft])
  const state = useSyncExternalStore(draft.subscribe, draft.getSnapshot)
  useEffect(() => { editor.activate(); return () => editor.dispose() }, [editor])
  useEffect(() => {
    const node = dialog.current
    node.showModal(); input.current?.focus()
    return () => node.close()
  }, [])
  const content = state.content ?? ''
  const conflict = state.base && (state.base.version !== (message.edit_version ?? 0) || state.base.content !== (message.content ?? ''))
  async function handle(work) {
    const result = await work
    if (!result) return
    onEdited(result.row)
    if (result.done) { dialog.current?.close(); onClose(false) }
  }
  function close() { if (!state.busy) { dialog.current?.close(); onClose(!state.pending) } }
  return <dialog ref={dialog} className="group-dialog message-edit-dialog" aria-labelledby={label}
    onCancel={event => { event.preventDefault(); close() }}>
    <h2 id={label}>Chỉnh sửa tin nhắn</h2>
    <form noValidate onSubmit={event => { event.preventDefault(); if (!conflict && !state.pending) void handle(editor.save()) }}>
      <label htmlFor={`${label}-text`}>Nội dung tin nhắn</label>
      <textarea id={`${label}-text`} ref={input} rows={5} value={content} readOnly={state.busy || Boolean(state.pending)}
        aria-invalid={textLength(content.trim()) > 5000} aria-describedby={`${label}-length`}
        onChange={event => draft.set({ content: event.target.value, error: null })} />
      <small id={`${label}-length`}>{textLength(content.trim()).toLocaleString('vi-VN')} / 5.000</small>
      {conflict && !state.pending && <div className="edit-conflict" role="status"><p>Tin nhắn đã thay đổi ở nơi khác. Phiên bản hiện tại:</p>
        <blockquote>{message.content}</blockquote><Button variant="secondary" onClick={() => draft.begin(message, true)}>Tiếp tục với phiên bản mới</Button></div>}
      {state.error && <p role="alert">{state.error}</p>}
      {state.pending && !state.busy && <p>Hãy kiểm tra kết quả lần lưu trước.</p>}
      <footer><Button variant="secondary" disabled={state.busy} onClick={close}>{state.pending ? 'Đóng' : 'Hủy'}</Button>
        {state.pending ? <Button disabled={state.busy} onClick={() => handle(editor.check())}>{state.busy ? 'Đang xử lý…' : 'Kiểm tra trạng thái'}</Button>
          : <Button type="submit" disabled={state.busy || !state.base || Boolean(conflict) || Boolean(validateText(content)) || content.trim() === state.base?.content}>Lưu</Button>}</footer>
    </form>
  </dialog>
}
