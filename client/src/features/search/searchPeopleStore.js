export function createSearchPeopleStore(service, query) {
  let state = { items: [], status: 'idle', error: null, moreError: null, loadingMore: false, page: 0, hasNext: false }
  let active = true, read = null
  const listeners = new Set()
  const publish = changes => { if (active) { state = { ...state, ...changes }; listeners.forEach(fn => fn()) } }
  function load(more = false) {
    if (!active || (more && (read || !state.hasNext))) return Promise.resolve()
    read?.controller.abort()
    const job = { controller: new AbortController(), page: more ? state.page + 1 : 1 }; read = job
    publish(more ? { loadingMore: true, moreError: null } : { items: [], status: 'loading', error: null, moreError: null, loadingMore: false, page: 0, hasNext: false })
    job.promise = (async () => {
      try {
        const result = await service.list('users', query, { page: job.page, signal: job.controller.signal })
        if (!active || read !== job || job.controller.signal.aborted) return
        const items = new Map((more ? state.items : []).map(item => [item.user_id, item]))
        for (const item of result.items) items.set(item.user_id, item)
        publish({ items: [...items.values()], status: 'ready', loadingMore: false, hasNext: result.hasNext, page: job.page })
      } catch (error) {
        if (active && read === job && !job.controller.signal.aborted) publish(more ? { moreError: error, loadingMore: false } : { error, status: 'error' })
      } finally { if (read === job) read = null }
    })()
    return job.promise
  }
  return { subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) }, getSnapshot: () => state,
    start: () => { active = true; return load() }, refresh: () => load(), more: () => load(true),
    dispose: () => { active = false; read?.controller.abort(); read = null } }
}
