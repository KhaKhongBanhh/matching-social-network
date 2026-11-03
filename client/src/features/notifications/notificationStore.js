import { uncertainWrite } from '../feed/feedStore.js'

export function createNotificationStore(service) {
  let state = { items: [], tab: 'all', page: 0, hasNext: false, status: 'idle', loadingMore: false,
    unreadCount: null, countError: null, error: null, moreError: null, busy: false, mutationError: null, uncertain: false }
  let active = true, read = null, countJob = null, mutation = null, wantedTab = 'all'
  const listeners = new Set()
  const publish = changes => { if (active) { state = { ...state, ...changes }; listeners.forEach(fn => fn()) } }
  const cancelReads = () => { read?.controller.abort(); read = null; countJob?.controller.abort(); countJob = null }
  function refreshCount() {
    if (!active || mutation || read) return Promise.resolve()
    if (countJob) return countJob.promise
    const job = { controller: new AbortController() }; countJob = job
    job.promise = (async () => {
      try { const unreadCount = await service.count({ signal: job.controller.signal }); if (active && countJob === job) publish({ unreadCount, countError: null }) }
      catch (error) { if (active && countJob === job && !job.controller.signal.aborted) publish({ unreadCount: null, countError: error }) }
      finally { if (countJob === job) countJob = null }
    })()
    return job.promise
  }
  function load(tab = state.tab, more = false) {
    tab = tab === 'unread' ? 'unread' : 'all'
    if (!more) wantedTab = tab
    if (!active || mutation) return Promise.resolve()
    if (more && (read || !state.hasNext || tab !== state.tab)) return Promise.resolve()
    cancelReads()
    const job = { controller: new AbortController(), tab, page: more ? state.page + 1 : 1 }; read = job
    publish(more ? { loadingMore: true, moreError: null } : { items: [], tab, page: 0, hasNext: false, status: 'loading', error: null, moreError: null, loadingMore: false })
    job.promise = (async () => {
      try {
        const result = await service.list({ tab, page: job.page, signal: job.controller.signal })
        if (!active || read !== job || job.controller.signal.aborted) return
        const byId = new Map((more ? state.items : []).map(item => [item.notification_id, item]))
        for (const item of result.items) byId.set(item.notification_id, item)
        publish({ items: [...byId.values()], page: job.page, hasNext: result.hasNext, unreadCount: result.unreadCount,
          status: 'ready', loadingMore: false, countError: null, ...(!more ? { uncertain: false, mutationError: null } : {}) })
      } catch (error) {
        if (active && read === job && !job.controller.signal.aborted) publish(more ? { moreError: error, loadingMore: false } : { error, status: 'error', unreadCount: null, countError: error })
      } finally { if (read === job) read = null }
    })()
    return job.promise
  }
  function mark(id = null) {
    if (!active || state.uncertain) return Promise.resolve()
    if (mutation) return mutation.promise
    cancelReads()
    const job = { controller: new AbortController() }; mutation = job
    publish({ busy: true, mutationError: null, loadingMore: false })
    job.promise = (async () => {
      let confirmed = false
      try {
        await service.mark(id, { signal: job.controller.signal })
        if (!active || mutation !== job || job.controller.signal.aborted) return
        confirmed = true
        publish({ items: state.items.map(item => id === null || item.notification_id === id ? { ...item, is_read: true } : item), unreadCount: null })
      } catch (error) {
        if (active && mutation === job && !job.controller.signal.aborted) publish({ mutationError: error, uncertain: uncertainWrite(error), unreadCount: null })
      } finally {
        if (mutation === job) { mutation = null; publish({ busy: false }) }
      }
      if (active && (confirmed || wantedTab !== state.tab)) await load(wantedTab)
    })()
    return job.promise
  }
  return { getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
    start: () => { active = true; return refreshCount() }, refreshCount, load, more: () => load(state.tab, true), mark,
    dispose: () => { active = false; cancelReads(); mutation?.controller.abort(); mutation = null } }
}
