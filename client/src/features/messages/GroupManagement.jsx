import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import Button from '../../components/ui/Button.jsx'
import { createGroupManager } from './groupManagement.js'
import { managementDraftFor } from './groupManagementRuntime.js'

function LeaveDialog({ members, needsSuccessor, state, draft, onClose, onConfirm, onCheck }) {
  const dialog = useRef(null), keep = useRef(null), label = useId()
  useEffect(() => { const node = dialog.current; node.showModal(); keep.current?.focus(); return () => node.close() }, [])
  const locked = state.busy || Boolean(state.pending)
  return <dialog ref={dialog} className="group-dialog" aria-labelledby={label}
    onCancel={event => { event.preventDefault(); if (!state.busy) onClose() }}>
    <h2 id={label}>Rời nhóm chat?</h2><p>Bạn sẽ mất quyền xem lịch sử, gửi tin và tải tệp trong nhóm này.</p>
    {needsSuccessor && <label>Quản trị viên tiếp theo<select value={state.successor} disabled={locked}
      onChange={event => draft.set({ successor: event.target.value })}>
      <option value="">Chọn một thành viên</option>{members.map(member => <option key={member.user_id} value={member.user_id}>{member.full_name}</option>)}
    </select></label>}
    {state.error && <p role="alert">{state.error}</p>}
    {state.pending && <Button variant="secondary" disabled={state.busy} onClick={onCheck}>Kiểm tra trạng thái</Button>}
    <footer><Button ref={keep} variant="secondary" disabled={state.busy} onClick={onClose}>Ở lại nhóm</Button>
      <Button disabled={locked || (needsSuccessor && !state.successor)} onClick={onConfirm}>Xác nhận rời nhóm</Button></footer>
  </dialog>
}
export default function GroupManagement({ detail, viewerId, service, onReload, onLeft }) {
  const id = detail.conversation_id
  const draft = useMemo(() => managementDraftFor(viewerId, id), [viewerId, id])
  const manager = useMemo(() => createGroupManager(service, id, draft), [service, id, draft])
  const state = useSyncExternalStore(draft.subscribe, draft.getSnapshot)
  const [open, setOpen] = useState(false)
  const admin = detail.members.some(member => member.user_id === viewerId && member.role === 'ADMIN')
  const remaining = detail.members.filter(member => member.user_id !== viewerId)
  const needsSuccessor = admin && remaining.length > 0 && !remaining.some(member => member.role === 'ADMIN')
  const locked = state.busy || Boolean(state.pending)
  useEffect(() => {
    const pending = draft.getSnapshot().pending
    if (pending?.action === 'renameGroup' && detail.name === pending.payload.name.trim().normalize('NFC')) {
      draft.set({ pending: null, busy: false, name: null, error: null })
    }
  }, [detail.name, draft])
  useEffect(() => { manager.activate(); return () => manager.dispose() }, [manager])
  async function handle(work) {
    const result = await work
    if (result?.left) onLeft()
    else if (result?.detail || result?.reload) { setOpen(false); onReload() }
  }
  return <section className="group-management" aria-label="Quản lý nhóm">
    {admin && <form onSubmit={event => { event.preventDefault(); void handle(manager.rename({ name: state.name ?? detail.name ?? '', expected_name: detail.name })) }}>
      <label>Tên nhóm<input value={state.name ?? detail.name ?? ''} disabled={locked} onChange={event => draft.set({ name: event.target.value })} /></label>
      <Button type="submit" disabled={locked || !((state.name ?? detail.name) || '').trim() || (state.name ?? detail.name ?? '').trim().normalize('NFC') === (detail.name || '')}>Lưu tên nhóm</Button>
      <Button variant="secondary" disabled={locked} onClick={() => draft.set({ name: null, error: null })}>Hủy sửa tên</Button>
    </form>}
    {state.error && !open && <p role="alert">{state.error}</p>}
    {state.pending && !open && <Button variant="secondary" disabled={state.busy} onClick={() => handle(manager.check())}>Kiểm tra trạng thái</Button>}
    <Button variant="secondary" disabled={locked} onClick={() => setOpen(true)}>Rời nhóm</Button>
    {open && <LeaveDialog members={remaining} needsSuccessor={needsSuccessor} state={state} draft={draft}
      onClose={() => setOpen(false)} onCheck={() => handle(manager.check())}
      onConfirm={() => handle(manager.leave(needsSuccessor ? { successor_id: state.successor } : {}))} />}
  </section>
}
