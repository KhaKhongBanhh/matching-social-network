import { ApiError } from '../../services/apiClient.js'
import { uncertainWrite } from '../feed/feedStore.js'
import { ACTION_STATUS } from './friendsService.js'

const notices = { send: 'Đã gửi lời mời kết bạn.', accept: 'Đã chấp nhận lời mời kết bạn.', reject: 'Đã từ chối lời mời.', cancel: 'Đã hủy lời mời đã gửi.', unfriend: 'Đã hủy kết bạn.', block: 'Đã chặn người dùng.', unblock: 'Đã bỏ chặn người dùng.', check: 'Đã kiểm tra trạng thái mới nhất.' }
const cancelled = () => new DOMException('Đã rời màn hình quan hệ.', 'AbortError')

export const sameRelationship = (first, second) => first?.status === second?.status && first?.request_id === second?.request_id && first?.friendship_id === second?.friendship_id && first?.block_id === second?.block_id

// Shared by friends lists and profile views. The caller owns all list/profile reads.
export function createRelationshipStore(service, memory, onSettled = () => {}) {
  let state = { relations: {}, busy: null, errors: {}, notice: null }, active = true, mutation = null
  const listeners = new Set()
  const publish = changes => { if (active) { state = { ...state, ...changes }; listeners.forEach(fn => fn()) } }
  const setRelation = (id, relation) => publish({ relations: { ...state.relations, [id]: relation } })
  function run(action, user, expected) {
    const id = user.user_id
    if (mutation?.action === action && mutation.id === id) return mutation.promise
    if (!active) return Promise.reject(cancelled())
    if (mutation || (action !== 'check' && Object.hasOwn(memory.getSnapshot(), id))) return Promise.reject(new ApiError('Hãy chờ hoặc kiểm tra trạng thái trước khi gửi tiếp.', { status: 409, code: 'BUSY' }))
    const job = { id, action, controller: new AbortController(), wrote: false }; mutation = job
    publish({ busy: { id, action }, errors: { ...state.errors, [id]: null }, notice: null })
    job.promise = (async () => {
      let confirmed = false, observed = null
      try {
        const checkingAction = action === 'check' ? memory.getSnapshot()[id]?.action : action
        try { observed = await service.status(id, { signal: job.controller.signal, action: checkingAction }) }
        catch (error) { if (error.status === 404) observed = { status: 'UNAVAILABLE' }; else throw error }
        if (!active || job.controller.signal.aborted) throw cancelled()
        setRelation(id, observed)
        let relation = observed
        if (action !== 'check') {
          if (!Object.hasOwn(ACTION_STATUS, action) || !ACTION_STATUS[action].includes(relation.status) || ['request_id', 'friendship_id', 'block_id'].some(key => expected?.[key] && expected[key] !== relation[key])) {
            throw new ApiError('Quan hệ đã thay đổi. Hãy xem trạng thái mới trước khi thao tác tiếp.', { status: 409, code: 'STATUS_CHANGED' })
          }
          memory.mark(user, action); job.wrote = true
          relation = await service.mutate(action, id, relation, { signal: job.controller.signal })
          if (!active || job.controller.signal.aborted) throw cancelled()
          setRelation(id, relation)
        }
        memory.resolve(id); confirmed = true
        publish({ notice: notices[action] })
        return relation
      } catch (error) {
        const uncertain = error.name === 'AbortError' || uncertainWrite(error) || error.status >= 500
        if (active && !job.controller.signal.aborted && job.wrote && !uncertain) memory.resolve(id)
        if (active && !job.controller.signal.aborted && error.name !== 'AbortError') publish({ errors: { ...state.errors, [id]: error } })
        throw error
      } finally {
        if (mutation === job) {
          mutation = null
          publish({ busy: null })
          if (active && !job.controller.signal.aborted) onSettled({ id, confirmed, observed, wrote: job.wrote })
        }
      }
    })()
    return job.promise
  }
  return {
    getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
    start: () => { active = true }, dispose: () => { active = false; mutation?.controller.abort(); mutation = null; state = { ...state, busy: null } },
    setRelation, clearRelations: () => publish({ relations: {} }),
    act: (action, user, expected) => run(action, user, expected), check: user => run('check', user),
  }
}
