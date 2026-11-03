import { uncertainWrite } from '../feed/feedStore.js'
import { profileFieldErrors } from './profileValidation.js'

/** Per mounted view. The draft carries unresolved-write state across unmounts. */
export function createProfileStore(service, draft, fieldErrors = profileFieldErrors) {
  let state = { busy: false, error: null, fieldErrors: {}, notice: null }
  let active = true
  let job = null
  const listeners = new Set()
  const publish = changes => { if (active) { state = { ...state, ...changes }; listeners.forEach(fn => fn()) } }
  function run(kind) {
    if (job?.kind === kind) return job.promise
    if (job) return Promise.reject(Object.assign(new Error('Vui lòng chờ thao tác hiện tại hoàn tất.'), { code: 'BUSY' }))
    if (!active) return Promise.reject(new DOMException('Đã rời trang hồ sơ.', 'AbortError'))
    if (kind === 'save' && draft.getSnapshot().needsCheck) return Promise.reject(new Error('Hãy tải bản đã lưu trước khi chỉnh sửa tiếp.'))
    const current = { kind, controller: new AbortController() }
    job = current
    const values = draft.getSnapshot()
    if (kind === 'save') draft.set({ needsCheck: true })
    publish({ busy: true, error: null, fieldErrors: {}, notice: null })
    current.promise = (async () => {
      try {
        const options = { signal: current.controller.signal }
        const user = kind === 'save' ? await service.save(values.values, values.baseline, options) : await service.reload(options)
        if (!active || current.controller.signal.aborted) throw new DOMException('Đã rời trang hồ sơ.', 'AbortError')
        draft.accept(user, kind === 'reload' && draft.getSnapshot().editing)
        publish({ notice: kind === 'save' ? 'Hồ sơ của bạn đã được cập nhật.' : 'Đã tải thông tin mới nhất từ máy chủ.' })
        return user
      } catch (error) {
        if (kind === 'save' && error.name !== 'AbortError' && !uncertainWrite(error)) draft.set({ needsCheck: false })
        if (active && !current.controller.signal.aborted && error.name !== 'AbortError') {
          publish({ error, fieldErrors: fieldErrors(error) })
        }
        throw error
      } finally {
        if (job === current) job = null
        publish({ busy: false })
      }
    })()
    return current.promise
  }
  return {
    getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
    start: () => { active = true },
    save: () => run('save'), reload: () => run('reload'),
    clearError: () => publish({ error: null, fieldErrors: {}, notice: null }),
    dispose: () => { active = false; job?.controller.abort() },
  }
}
