export function createRecallDraft() {
  let state = { pending: false, busy: false, error: null }
  const listeners = new Set()
  const set = changes => { state = { ...state, ...changes }; listeners.forEach(fn => fn()) }
  return { set, getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
    clear: () => set({ pending: false, busy: false, error: null }) }
}
export function createRecallManager(service, id, messageId, draft) {
  let active = true, job = null
  async function run(check) {
    if (!active || job || (!check && draft.getSnapshot().pending)) return false
    const controller = new AbortController()
    job = controller
    draft.set({ pending: true, busy: true, error: null })
    const current = () => active && job === controller && !controller.signal.aborted && draft.getSnapshot().pending
    try {
      const result = check ? (await service.recalled(id, [messageId], controller.signal)).includes(messageId)
        : Boolean(await service.recall(id, messageId, controller.signal))
      if (!current()) return false
      draft.clear()
      if (!result) draft.set({ error: 'Tin hiện chưa được thu hồi. Bạn có thể xác nhận lại.' })
      return result
    } catch (error) {
      if (!current()) return false
      const known = [400, 401, 403, 404].includes(error.status) || error.code === 'RETRY_REQUIRED'
      draft.set({ pending: check || !known, error: known ? error.message || 'Không thể thu hồi tin nhắn.'
        : 'Chưa xác nhận kết quả. Hãy kiểm tra trạng thái trước khi thao tác tiếp.' })
    } finally {
      if (job === controller) { job = null; draft.set({ busy: false }) }
    }
    return false
  }
  return { recall: () => run(false), check: () => run(true), activate() { active = true },
    dispose() { active = false; job?.abort(); job = null; draft.set({ busy: false }) } }
}
