export function createReadStatusReader(service, id) {
  let state = { items: {}, error: null }, ids = [], active = false, controller = null, epoch = 0, dirty = false
  const listeners = new Set()
  function publish(changes) { state = { ...state, ...changes }; listeners.forEach(fn => fn()) }
  async function refresh() {
    if (!active || !ids.length) return
    if (controller) { dirty = true; return }
    const job = new AbortController(), token = epoch, requested = [...ids]
    controller = job; dirty = false
    try {
      const items = {}
      for (let index = 0; index < requested.length; index += 50) {
        const rows = await service.readStatus(id, requested.slice(index, index + 50), job.signal)
        if (!active || token !== epoch || job.signal.aborted) return
        rows.forEach(row => { items[row.message_id] = row })
      }
      publish({ items, error: null })
    } catch (error) {
      if (active && token === epoch && !job.signal.aborted) publish({ items: {}, error })
    } finally {
      if (controller === job) { controller = null; if (dirty && active) void refresh() }
    }
  }
  return {
    getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) }, refresh,
    setIds(next) {
      epoch++; controller?.abort(); controller = null; dirty = false
      ids = [...new Set(next)]
      publish({ items: {}, error: null })
      void refresh()
    },
    activate() { active = true; void refresh() },
    dispose() { active = false; epoch++; controller?.abort(); controller = null; dirty = false },
  }
}
