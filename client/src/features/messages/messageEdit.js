import { validateText } from './messageSender.js'

export function createEditDraft() {
  const empty = () => ({ content: null, base: null, pending: null, busy: false, error: null })
  let state = empty()
  const listeners = new Set()
  const set = changes => { state = { ...state, ...changes }; listeners.forEach(fn => fn()) }
  return { set, getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
    begin(row, keepText = false) {
      const content = row.content ?? ''
      set({ ...empty(), content: keepText ? state.content ?? content : content, base: { content, version: row.edit_version ?? 0 } })
    },
    clear: () => set(empty()) }
}

export function createMessageEditor(service, id, messageId, draft) {
  let active = true, job = null
  async function run(check = false) {
    const state = draft.getSnapshot()
    if (!active || job || !state.base || Boolean(state.pending) !== check) return null
    const content = state.content.trim()
    if (!check && (validateText(content) || content === state.base.content)) return null
    const operation = state.pending || { content, expected_version: state.base.version }
    const controller = new AbortController()
    job = controller
    draft.set({ busy: true, pending: operation, error: null })
    const current = () => active && job === controller && !controller.signal.aborted && draft.getSnapshot().pending === operation
    async function reconcile() {
      const [row] = await service.states(id, [messageId], controller.signal)
      if (!current()) return null
      const version = row.edit_version ?? 0
      if (row.is_deleted || (version === operation.expected_version + 1 && row.content === operation.content)) {
        draft.clear(); return { row, done: true }
      }
      if (version < operation.expected_version) throw new Error('Stale edit snapshot')
      draft.set({ pending: null, error: version === operation.expected_version
        ? 'Chưa thấy thay đổi. Bạn có thể lưu lại bản nháp.' : 'Tin nhắn đã thay đổi ở nơi khác.' })
      return { row, done: false }
    }
    try {
      if (check) return await reconcile()
      let row
      try { row = await service.edit(id, messageId, operation, controller.signal) }
      catch (error) { if (error.status === 409 && current()) return await reconcile(); throw error }
      if (!current()) return null
      draft.clear(); return { row, done: true }
    } catch (error) {
      if (!current()) return null
      const known = !check && ([400, 401, 403, 404].includes(error.status) || error.code === 'RETRY_REQUIRED')
      draft.set({ pending: known ? null : operation, error: known ? error.message || 'Không thể lưu chỉnh sửa.'
        : 'Chưa xác nhận kết quả. Hãy kiểm tra trạng thái trước khi lưu lại.' })
    } finally {
      if (job === controller) { job = null; draft.set({ busy: false }) }
    }
    return null
  }
  return { save: () => run(), check: () => run(true), activate() { active = true },
    dispose() { active = false; job?.abort(); job = null; draft.set({ busy: false }) } }
}
