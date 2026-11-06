import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import Icon from '../../components/ui/Icon.jsx'
import Button from '../../components/ui/Button.jsx'
import { createRecallManager } from './messageRecall.js'
import { recallDraftFor } from './recallRuntime.js'
import { editDraftFor } from './editRuntime.js'
import MessageEdit from './MessageEdit.jsx'

function RecallDialog({ state, onClose, onConfirm, onCheck }) {
  const dialog = useRef(null), keep = useRef(null), label = useId()
  useEffect(() => { const node = dialog.current; node.showModal(); keep.current?.focus(); return () => node.close() }, [])
  return <dialog className="group-dialog recall-dialog" ref={dialog} aria-labelledby={label}
    onCancel={event => { event.preventDefault(); if (!state.busy) onClose() }}>
    <h2 id={label}>Thu hồi tin nhắn?</h2>
    <p>Nội dung và tệp sẽ được ẩn khỏi cuộc trò chuyện của mọi người. Bản sao đã tải về máy vẫn có thể còn.</p>
    {state.error && <p role="alert">{state.error}</p>}
    {state.pending && !state.busy && <p>Hãy kiểm tra kết quả của lần thu hồi trước.</p>}
    <footer><Button ref={keep} variant="secondary" disabled={state.busy} onClick={onClose}>Giữ tin nhắn</Button>
      {state.pending ? <Button disabled={state.busy} onClick={onCheck}>{state.busy ? 'Đang xử lý…' : 'Kiểm tra trạng thái'}</Button>
        : <Button disabled={state.busy} onClick={onConfirm}>Xác nhận thu hồi</Button>}</footer>
  </dialog>
}

export default function MessageActions({ message, viewerId, conversationId, service, onRecalled, onEdited }) {
  const draft = useMemo(() => recallDraftFor(viewerId, conversationId, message.message_id), [viewerId, conversationId, message.message_id])
  const manager = useMemo(() => createRecallManager(service, conversationId, message.message_id, draft), [service, conversationId, message.message_id, draft])
  const state = useSyncExternalStore(draft.subscribe, draft.getSnapshot)
  const editDraft = useMemo(() => editDraftFor(viewerId, conversationId, message.message_id), [viewerId, conversationId, message.message_id])
  const editing = useSyncExternalStore(editDraft.subscribe, editDraft.getSnapshot)
  const [open, setOpen] = useState(false), [editOpen, setEditOpen] = useState(false), [position, setPosition] = useState(null)
  const menu = useRef(null), toggle = useRef(null)
  useEffect(() => { manager.activate(); return () => manager.dispose() }, [manager])
  useEffect(() => { if (message.is_deleted) { draft.clear(); editDraft.clear() } }, [message.is_deleted, draft, editDraft])
  async function handle(work) { if (await work) onRecalled([message.message_id]) }
  function close() { setOpen(false); toggle.current?.focus({ preventScroll: true }) }
  function openEdit() {
    menu.current.open = false
    if (!editDraft.getSnapshot().base) editDraft.begin(message)
    setEditOpen(true)
  }
  function closeEdit(discard) {
    if (discard) editDraft.clear()
    setEditOpen(false)
    requestAnimationFrame(() => toggle.current?.focus({ preventScroll: true }))
  }
  if (message.is_deleted) return null
  const pending = state.pending || editing.pending
  return <div className={`message-recall${pending ? ' is-pending' : ''}`}>
    <details className="recall-menu" ref={menu} onToggle={event => {
      if (!event.currentTarget.open) return
      const rect = toggle.current.getBoundingClientRect()
      setPosition({ top: Math.max(8, Math.min(rect.top - (message.type === 'TEXT' ? 84 : 50), window.innerHeight - 92)),
        left: Math.max(8, Math.min(rect.left, window.innerWidth - 160)) })
    }} onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); menu.current.open = false; toggle.current?.focus() } }}>
      <summary ref={toggle} aria-label={state.pending ? 'Thu hồi đang chờ xác nhận' : editing.pending ? 'Chỉnh sửa đang chờ xác nhận' : 'Tùy chọn tin nhắn'}><Icon name="more" size={19} /></summary>
      {position && <div className="recall-menu-panel" style={position}>
        {message.type === 'TEXT' && <button type="button" className="message-edit-action" onClick={openEdit}>{editing.pending ? 'Kiểm tra chỉnh sửa' : 'Chỉnh sửa'}</button>}
        <button type="button" onClick={() => { menu.current.open = false; setOpen(true) }}>{state.pending ? 'Kiểm tra thu hồi' : 'Thu hồi'}</button>
      </div>}
    </details>
    {open && <RecallDialog state={state} onClose={close} onConfirm={() => handle(manager.recall())} onCheck={() => handle(manager.check())} />}
    {editOpen && <MessageEdit message={message} conversationId={conversationId} service={service} draft={editDraft} onClose={closeEdit} onEdited={onEdited} />}
  </div>
}
