import { ApiError } from '../../services/apiClient.js'
import { FRIEND_TABS, validateFriendFilters } from './friendsService.js'
import { createRelationshipStore } from './relationshipStore.js'

const emptyView = (query = '', sort = 'recent') => ({ items: [], status: 'idle', query, sort, page: 0, meta: null, error: null, moreError: null, loadingMore: false })
export function createFriendsStore(service, memory, initialTab = 'friends') {
  const relationship = createRelationshipStore(service, memory, ({ confirmed }) => {
    if (!active) return
    if (confirmed) invalidate()
    if (confirmed || state.views[state.tab].status === 'idle') void load(state.tab)
  })
  let state = { tab: initialTab, dismissBusy: null, dismissError: null, dismissNotice: null, views: Object.fromEntries(Object.keys(FRIEND_TABS).map(tab => [tab, emptyView()])), ...relationship.getSnapshot() }
  const listeners = new Set(), reads = new Map()
  let active = true, dismissal = null
  const publish = changes => { if (active) { state = { ...state, ...changes }; listeners.forEach(fn => fn()) } }
  relationship.subscribe(() => publish(relationship.getSnapshot()))
  const setView = (tab, changes) => publish({ views: { ...state.views, [tab]: { ...state.views[tab], ...changes } } })
  function invalidate() {
    reads.forEach(job => job.controller.abort()); reads.clear()
    publish({ views: Object.fromEntries(Object.entries(state.views).map(([tab, view]) => [tab, emptyView(view.query, view.sort)])) })
  }
  function load(tab, more = false) {
    if (!active || state.busy || state.dismissBusy) return Promise.resolve()
    const view = state.views[tab]
    if (tab === 'search' && !view.query.trim()) { setView(tab, { status: 'ready' }); return Promise.resolve() }
    if (reads.has(tab)) return reads.get(tab).promise
    if (more && !view.meta?.has_next) return Promise.resolve()
    const job = { controller: new AbortController() }; reads.set(tab, job)
    const page = more ? view.page + 1 : 1
    setView(tab, more ? { loadingMore: true, moreError: null } : { status: 'loading', loadingMore: false, items: [], error: null, moreError: null, meta: null })
    job.promise = (async () => {
      try {
        const result = await service.list(tab, { query: view.query, sort: view.sort, page, signal: job.controller.signal })
        if (!active || job.controller.signal.aborted || reads.get(tab) !== job) return
        const unique = new Map((more ? state.views[tab].items : []).map(item => [item.user.user_id, item]))
        for (const item of result.items) if (!unique.has(item.user.user_id)) unique.set(item.user.user_id, item)
        setView(tab, { items: [...unique.values()], page, meta: result.meta, status: 'ready', loadingMore: false })
      } catch (error) {
        if (active && !job.controller.signal.aborted && reads.get(tab) === job && error.name !== 'AbortError') {
          setView(tab, more ? { loadingMore: false, moreError: error } : { status: 'error', error })
        }
      } finally { if (reads.get(tab) === job) reads.delete(tab) }
    })()
    return job.promise
  }
  return {
    getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
    start: () => { active = true; relationship.start(); publish(relationship.getSnapshot()); return load(state.tab) },
    selectTab: tab => {
      if (!Object.hasOwn(FRIEND_TABS, tab)) return Promise.resolve()
      publish({ tab }); return state.views[tab].status === 'idle' ? load(tab) : reads.get(tab)?.promise || Promise.resolve()
    },
    filter: (query, sort = 'recent') => {
      validateFriendFilters(state.tab, query, sort)
      if (state.busy || state.dismissBusy) return Promise.reject(new ApiError('Vui lòng chờ thao tác hoàn tất.', { code: 'BUSY' }))
      reads.get(state.tab)?.controller.abort(); reads.delete(state.tab)
      setView(state.tab, emptyView(query.trim(), sort)); relationship.clearRelations(); return load(state.tab)
    },
    refresh: () => {
      if (state.busy || state.dismissBusy) return Promise.resolve()
      reads.get(state.tab)?.controller.abort(); reads.delete(state.tab)
      relationship.clearRelations(); return load(state.tab)
    },
    loadMore: () => load(state.tab, true),
    dismiss: user => {
      if (!active || state.busy || dismissal) return Promise.resolve()
      const job = { controller: new AbortController() }; dismissal = job
      reads.get('suggestions')?.controller.abort(); reads.delete('suggestions')
      publish({ dismissBusy: user.user_id, dismissError: null, dismissNotice: null })
      return (async () => {
        try {
          await service.dismissSuggestion(user.user_id, { signal: job.controller.signal })
          if (!active || job.controller.signal.aborted || dismissal !== job) return
          setView('suggestions', emptyView())
          publish({ dismissNotice: `Đã ẩn gợi ý về ${user.full_name}.` })
        } catch (error) {
          if (active && !job.controller.signal.aborted && dismissal === job) publish({ dismissError: { user, message: error.message } })
        } finally {
          if (dismissal === job) {
            dismissal = null; publish({ dismissBusy: null })
            if (active && !job.controller.signal.aborted && (state.tab === 'suggestions' || state.views[state.tab].status === 'idle')) await load(state.tab)
          }
        }
      })()
    },
    act: (...args) => state.dismissBusy ? Promise.resolve() : relationship.act(...args),
    check: (...args) => state.dismissBusy ? Promise.resolve() : relationship.check(...args),
    dispose: () => {
      active = false; reads.forEach(job => job.controller.abort()); reads.clear(); dismissal?.controller.abort(); dismissal = null; state = { ...state, dismissBusy: null }; relationship.dispose()
    },
  }
}
