import { ApiError } from '../../services/apiClient.js'
import { uncertainWrite } from '../feed/feedStore.js'
import { MEDIA_KINDS, validateProfileImage } from './profileMediaValidation.js'

export function createProfileMediaStore(session, draft) {
  let state = { busy: false, kind: null, error: null, notice: null }
  let active = true, job = null
  const listeners = new Set()
  const publish = changes => { if (active) { state = { ...state, ...changes }; listeners.forEach(fn => fn()) } }
  function run(kind, action) {
    if (!Object.hasOwn(MEDIA_KINDS, kind)) return Promise.reject(new ApiError('Loại ảnh không hợp lệ.', { status: 400 }))
    if (job?.kind === kind && job.action === action) return job.promise
    if (job) return Promise.reject(new ApiError('Vui lòng chờ thao tác ảnh hiện tại.', { code: 'BUSY', status: 409 }))
    if (!active) return Promise.reject(new DOMException('Đã rời trang hồ sơ.', 'AbortError'))
    if (action !== 'check' && draft.getSnapshot()[kind].needsCheck) return Promise.reject(new ApiError('Hãy tải ảnh đã lưu trước khi gửi tiếp.', { code: 'BUSY', status: 409 }))
    const file = draft.getSnapshot()[kind].file
    const validation = action === 'upload' ? validateProfileImage(file) : null
    if (validation) {
      const error = new ApiError(validation, { status: 400 }); publish({ kind, error, notice: null }); return Promise.reject(error)
    }
    const current = { kind, action, controller: new AbortController() }; job = current
    if (action !== 'check') draft.patch(kind, { needsCheck: true })
    publish({ busy: true, kind, error: null, notice: null })
    current.promise = (async () => {
      try {
        const options = { signal: current.controller.signal }
        const user = action === 'check' ? await session.reloadUser(options) : await session.updateUserMedia(kind, action === 'remove' ? null : file, options)
        if (!active || current.controller.signal.aborted) throw new DOMException('Đã rời trang hồ sơ.', 'AbortError')
        draft.accept(kind)
        publish({ notice: action === 'check' ? `Đã tải ${MEDIA_KINDS[kind]} đang lưu.` : action === 'remove' ? `Đã gỡ ${MEDIA_KINDS[kind]}.` : `Đã cập nhật ${MEDIA_KINDS[kind]}.` })
        return user
      } catch (error) {
        if (action !== 'check' && error.name !== 'AbortError' && !uncertainWrite(error)) draft.patch(kind, { needsCheck: false })
        if (active && !current.controller.signal.aborted && error.name !== 'AbortError') publish({ error })
        throw error
      } finally {
        if (job === current) job = null
        publish({ busy: false })
      }
    })()
    return current.promise
  }
  return { getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
    start: () => { active = true }, dispose: () => { active = false; job?.controller.abort() },
    upload: kind => run(kind, 'upload'), remove: kind => run(kind, 'remove'), check: kind => run(kind, 'check'),
    clearError: () => publish({ error: null, notice: null }),
  }
}
