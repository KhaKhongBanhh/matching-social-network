export function createPreferenceStore(service) {
  let state = { baseline: null, values: null, busy: false, error: null, notice: '', needsCheck: false }
  let active = true, job = null
  const listeners = new Set()
  const publish = changes => {
    if (!active) return
    state = { ...state, ...changes }; listeners.forEach(listener => listener())
  }
  async function read(controller, notice = '') {
    const values = await service.read(controller.signal)
    if (!active || controller.signal.aborted) return
    publish({ baseline: values, values: { ...values }, needsCheck: false, notice, error: null })
  }
  function run(saving) {
    if (!active || job || (saving && (state.needsCheck || !state.baseline))) return job?.promise || Promise.resolve()
    const changes = saving ? Object.fromEntries(Object.entries(state.values).filter(([key, value]) => state.baseline[key] !== value)) : null
    if (saving && !Object.keys(changes).length) return Promise.resolve()
    const controller = new AbortController()
    const task = { controller }; job = task
    publish({ busy: true, error: null, notice: '' })
    task.promise = (async () => {
      try {
        if (!saving) await read(controller)
        else {
          const values = await service.save(changes, controller.signal)
          if (!active || controller.signal.aborted) return
          publish({ baseline: values, values: { ...values }, notice: 'Đã lưu cài đặt.', needsCheck: false })
        }
      } catch (error) {
        if (!active || controller.signal.aborted) return
        if (saving && (!error.status || error.status >= 500 || error.code === 'INVALID_RESPONSE')) {
          publish({ needsCheck: true })
          try { await read(controller, 'Đã đọc lại cấu hình hiện tại sau khi mất phản hồi. Hãy kiểm tra lựa chọn bên dưới.') }
          catch (readError) {
            if (!controller.signal.aborted) publish({ error: readError, needsCheck: true })
          }
        } else publish({ error })
      } finally {
        if (job === task) { job = null; publish({ busy: false }) }
      }
    })()
    return task.promise
  }
  return {
    subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener) },
    getSnapshot: () => state,
    start: () => { active = true; return run(false) },
    reload: () => run(false),
    save: () => run(true),
    edit: (key, value) => {
      if (state.busy || state.needsCheck || !state.values || !Object.hasOwn(state.values, key)) return
      publish({ values: { ...state.values, [key]: value }, notice: '', error: null })
    },
    dispose: () => { active = false; job?.controller.abort(); job = null },
  }
}
