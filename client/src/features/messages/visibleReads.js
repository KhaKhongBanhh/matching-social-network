export function createVisibleReads(service, id) {
  let active = true, generation = 0, controller = null, failed = false
  let state = { error: null }
  const seen = new Set(), queued = new Set(), listeners = new Set()
  const publish = error => { state = { error }; listeners.forEach(fn => fn()) }
  async function drain() {
    if (!active || controller || failed || !queued.size) return
    const ids = [...queued].slice(0, 50), job = new AbortController(), token = generation
    ids.forEach(key => queued.delete(key)); controller = job
    try {
      await service.acknowledge(id, ids, job.signal)
      if (!active || token !== generation) return
      ids.forEach(key => { seen.add(key); queued.delete(key) }); publish(null)
    } catch {
      if (!active || token !== generation) return
      ids.forEach(key => queued.add(key)); failed = true; publish('Chưa xác nhận tin đã đọc. Bạn có thể thử lại.')
    } finally { if (controller === job) { controller = null; if (!failed) void drain() } }
  }
  return {
    getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
    visible(ids) { ids.filter(key => !seen.has(key)).forEach(key => queued.add(key)); return drain() },
    retry() { failed = false; publish(null); return drain() },
    activate() { active = true },
    dispose() { active = false; generation++; controller?.abort(); controller = null; queued.clear() },
  }
}
