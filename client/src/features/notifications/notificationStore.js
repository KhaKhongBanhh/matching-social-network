import { uncertainWrite } from '../feed/feedStore.js'

export function createNotificationStore(service) {
  let state = { items: [], tab: 'all', page: 0, hasNext: false, status: 'idle', loadingMore: false,
    unreadCount: null, countError: null, error: null, moreError: null, busy: false, mutationError: null, uncertain: false, updatesAvailable: false, newAvailable: false, previewRevision: 0 }
  let active = true, read = null, countJob = null, mutation = null, wantedTab = 'all'
  const listeners = new Set()
  let revision = 0, countPending = false
  const publish = changes => { if (active) { state = { ...state, ...changes }; listeners.forEach(fn => fn()) } }
  const cancelReads = () => { read?.controller.abort(); read = null; countJob?.controller.abort(); countJob = null }
  function drainCount() {
    if (!active || !countPending || read || mutation || countJob) return
    countPending = false
    void refreshCount()
  }
  function receive(event) {
    if (!active) return
    revision++; countPending = true
    const changes = { unreadCount: null, previewRevision: state.previewRevision + 1 }
    if (state.status !== 'idle') {
      changes.updatesAvailable = true
      changes.newAvailable = state.newAvailable || event.kind === 'new'
      if (event.kind === 'read') {
        changes.items = state.items.map(item => item.notification_id === event.notification_id ? { ...item, is_read: true } : item)
      } else if (event.kind === 'read_all') {
        changes.items = state.items.map(item => ({ ...item, is_read: true }))
      }
    }
    publish(changes)
    drainCount()
  }
  function refreshCount() {
    if (!active || mutation || read) return Promise.resolve()
    if (countJob) return countJob.promise
    const job = { controller: new AbortController(), revision }; countJob = job
    job.promise = (async () => {
      try { const unreadCount = await service.count({ signal: job.controller.signal }); if (active && countJob === job && revision === job.revision) publish({ unreadCount, countError: null }) }
      catch (error) { if (active && countJob === job && !job.controller.signal.aborted) publish({ unreadCount: null, countError: error }) }
      finally { if (countJob === job) { countJob = null; drainCount() } }
    })()
    return job.promise
  }
  function load(tab = state.tab, more = false) {
    tab = tab === 'unread' ? 'unread' : 'all'
    if (!more) wantedTab = tab
    if (!active || mutation) return Promise.resolve()
    if (more && (read || state.updatesAvailable || !state.hasNext || tab !== state.tab)) return Promise.resolve()
    cancelReads()
    const job = { controller: new AbortController(), tab, page: more ? state.page + 1 : 1, revision, retryEmpty: false }; read = job
    publish(more ? { loadingMore: true, moreError: null } : { items: [], tab, page: 0, hasNext: false, status: 'loading', error: null, moreError: null, loadingMore: false })
    job.promise = (async () => {
      try {
        const result = await service.list({ tab, page: job.page, signal: job.controller.signal })
        if (!active || read !== job || job.controller.signal.aborted) return
        if (revision !== job.revision) {
          if (!more && !state.items.length) { job.retryEmpty = true; return }
          publish({ status: 'ready', loadingMore: false, updatesAvailable: true })
          return
        }
        const byId = new Map((more ? state.items : []).map(item => [item.notification_id, item]))
        for (const item of result.items) byId.set(item.notification_id, item)
        publish({ items: [...byId.values()], page: job.page, hasNext: result.hasNext, unreadCount: result.unreadCount,
          ...(!more ? { updatesAvailable: false, newAvailable: false } : {}),
          status: 'ready', loadingMore: false, countError: null, ...(!more ? { uncertain: false, mutationError: null } : {}) })
      } catch (error) {
        if (active && read === job && !job.controller.signal.aborted) publish(more ? { moreError: error, loadingMore: false } : { error, status: 'error', unreadCount: null, countError: error })
      } finally {
        if (read === job) {
          read = null
          if (active && job.retryEmpty) void load(wantedTab)
          else drainCount()
        }
      }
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
        publish({ items: state.items.map(item => id === null || item.notification_id === id ? { ...item, is_read: true } : item), unreadCount: null, previewRevision: state.previewRevision + 1 })
      } catch (error) {
        if (active && mutation === job && !job.controller.signal.aborted) publish({ mutationError: error, uncertain: uncertainWrite(error), unreadCount: null })
      } finally {
        if (mutation === job) { mutation = null; publish({ busy: false }) }
      }
      if (active && (confirmed || wantedTab !== state.tab)) await load(wantedTab)
      drainCount()
    })()
    return job.promise
  }
  return { getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
    start: () => {
      active = true
      // Child route effects may request the list before the provider restarts
      // after StrictMode cleanup. Resume that cancelled initial read as well.
      return read?.promise || (state.status === 'loading' ? load(wantedTab) : refreshCount())
    }, refreshCount, receive, load, more: () => load(state.tab, true), mark,
    listRecent: signal => service.list({ limit: 8, signal }),
    dispose: () => { active = false; countPending = false; revision++; cancelReads(); mutation?.controller.abort(); mutation = null } }
}
