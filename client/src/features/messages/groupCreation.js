import { ApiError } from '../../services/apiClient.js'
import { messagePath } from './messageService.js'

export function createGroupDraft() {
  let state = { name: '', selected: [], pending: null, busy: false, error: null }
  const listeners = new Set()
  const set = changes => { state = { ...state, ...changes }; listeners.forEach(fn => fn()) }
  return { getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) }, set,
    clear: () => set({ name: '', selected: [], pending: null, busy: false, error: null }) }
}
export function createGroupService(request, viewerId) {
  return async (payload, signal) => {
    const { data } = await request('/v1/conversations', { auth: true, method: 'POST', body: { type: 'GROUP', ...payload }, signal })
    const expected = [viewerId, ...payload.participant_ids]
    if (!messagePath(data?.conversation_id) || data.type !== 'GROUP' || (data.name || '') !== payload.name ||
      !Array.isArray(data.members) || data.members.length !== expected.length ||
      new Set(data.members.map(member => member?.user_id)).size !== expected.length ||
      !data.members.every(member => expected.includes(member.user_id) && member.role === (member.user_id === viewerId ? 'ADMIN' : 'MEMBER'))) {
      throw new ApiError('Chưa xác nhận được nhóm đã tạo.', { code: 'INVALID_RESPONSE' })
    }
    return messagePath(data.conversation_id)
  }
}
export function createGroupController(service, draft, makeKey = () => crypto.randomUUID()) {
  let active = true, job = null
  return {
    activate() { active = true },
    dispose() { active = false; job?.abort(); job = null; draft.set({ busy: false }) },
    async submit() {
      if (!active || job) return null
      const state = draft.getSnapshot()
      if (!state.pending && (state.selected.length < 2 || state.selected.length > 49 || [...state.name.trim()].length > 255)) {
        draft.set({ error: 'Chọn 2–49 người và đặt tên tối đa 255 ký tự.' }); return null
      }
      const pending = state.pending || { client_creation_id: makeKey(), name: state.name.trim().normalize('NFC'),
        participant_ids: state.selected.map(user => user.user_id).sort() }
      const controller = new AbortController()
      job = controller
      draft.set({ pending, busy: true, error: null })
      try {
        const path = await service(pending, controller.signal)
        if (!active || job !== controller || controller.signal.aborted || draft.getSnapshot().pending !== pending) return null
        draft.clear()
        return path
      } catch (error) {
        if (!active || job !== controller || controller.signal.aborted || draft.getSnapshot().pending !== pending) return null
        const rejected = [400, 401, 403, 404].includes(error.status) || error.code === 'RETRY_REQUIRED'
        draft.set({ pending: rejected ? null : pending, error: rejected ? error.message : 'Chưa xác nhận tạo nhóm. Bấm thử lại để gửi cùng yêu cầu an toàn.' })
      } finally {
        if (job === controller) { job = null; draft.set({ busy: false }) }
      }
      return null
    },
  }
}
