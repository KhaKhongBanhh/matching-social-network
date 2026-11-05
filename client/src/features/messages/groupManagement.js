export function createManagementDraft() {
  let state = { name: null, successor: '', pending: null, busy: false, error: null }
  const listeners = new Set()
  const set = changes => { state = { ...state, ...changes }; listeners.forEach(fn => fn()) }
  return { set, getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
    clear: () => set({ name: null, successor: '', pending: null, busy: false, error: null }) }
}
export function createGroupManager(service, id, draft) {
  let active = true, job = null
  async function run(action, payload) {
    if (!active || job || (action !== 'check' && draft.getSnapshot().pending)) return null
    const controller = new AbortController(), pending = draft.getSnapshot().pending
    job = controller
    const operation = action === 'check' ? pending : { action, payload }
    draft.set({ busy: true, error: null, pending: operation })
    const current = () => active && job === controller && !controller.signal.aborted && draft.getSnapshot().pending === operation
    try {
      if (action === 'check') {
        const detail = await service.detail(id, controller.signal)
        if (!current()) return null
        draft.set({ pending: null, name: null, error: pending?.action === 'leave' ? 'Bạn hiện vẫn là thành viên. Hãy kiểm tra lại trước khi rời.' : null })
        return { detail }
      }
      const result = await service[action](id, payload, controller.signal)
      if (!current()) return null
      draft.clear()
      return action === 'leave' ? { left: true } : { detail: result }
    } catch (error) {
      if (!current()) return null
      if (error.status === 404) { draft.clear(); return { left: true } }
      const known = [400, 401, 403, 409].includes(error.status) || error.code === 'RETRY_REQUIRED'
      draft.set({ pending: action === 'check' || !known ? draft.getSnapshot().pending : null,
        error: known ? error.message : 'Chưa xác nhận kết quả. Hãy kiểm tra trạng thái trước khi thao tác tiếp.' })
      if (known && error.status === 409) return { reload: true }
    } finally { if (job === controller) { job = null; draft.set({ busy: false }) } }
    return null
  }
  return { rename: payload => run('renameGroup', payload), leave: payload => run('leave', payload), check: () => run('check'),
    activate() { active = true }, dispose() { active = false; job?.abort(); job = null; draft.set({ busy: false }) } }
}
