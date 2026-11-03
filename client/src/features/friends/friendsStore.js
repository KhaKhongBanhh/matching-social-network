import { ApiError } from '../../services/apiClient.js'
import { uncertainWrite } from '../feed/feedStore.js'
import { ACTION_STATUS, FRIEND_TABS, validateFriendFilters } from './friendsService.js'

const emptyView = (query = '', sort = 'recent') => ({ items: [], status: 'idle', query, sort, page: 0, meta: null, error: null, moreError: null, loadingMore: false })
const notices = { send: 'Đã gửi lời mời kết bạn.', accept: 'Đã chấp nhận lời mời kết bạn.', reject: 'Đã từ chối lời mời.', cancel: 'Đã hủy lời mời đã gửi.', unfriend: 'Đã hủy kết bạn.', check: 'Đã kiểm tra trạng thái mới nhất.' }
const cancelled = () => new DOMException('Đã rời trang Bạn bè.', 'AbortError')

export function createFriendsStore(service, memory, initialTab = 'friends') {
  let state = { tab: initialTab, views: Object.fromEntries(Object.keys(FRIEND_TABS).map(tab => [tab, emptyView()])), relations: {}, busy: null, errors: {}, notice: null }
  const listeners = new Set(), reads = new Map()
  let active = true, mutation = null
  const publish = changes => { if (active) { state = { ...state, ...changes }; listeners.forEach(fn => fn()) } }
  const setView = (tab, changes) => publish({ views: { ...state.views, [tab]: { ...state.views[tab], ...changes } } })
  const setRelation = (id, relation) => publish({ relations: { ...state.relations, [id]: relation } })
  function invalidate() {
    reads.forEach(job => job.controller.abort()); reads.clear()
    publish({ views: Object.fromEntries(Object.entries(state.views).map(([tab, view]) => [tab, emptyView(view.query, view.sort)])) })
  }
  function load(tab, more = false) {
    if (!active || mutation) return Promise.resolve()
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
  function run(action, user, expected) {
    const id = user.user_id
    if (mutation?.action === action && mutation.id === id) return mutation.promise
    if (!active) return Promise.reject(cancelled())
    if (mutation || (action !== 'check' && memory.getSnapshot()[id])) return Promise.reject(new ApiError('Hãy chờ hoặc kiểm tra trạng thái trước khi gửi tiếp.', { status: 409, code: 'BUSY' }))
    const job = { id, action, controller: new AbortController(), wrote: false }; mutation = job
    publish({ busy: { id, action }, errors: { ...state.errors, [id]: null }, notice: null })
    job.promise = (async () => {
      let refresh = false
      try {
        let relation
        try { relation = await service.status(id, { signal: job.controller.signal }) }
        catch (error) { if (error.status === 404) relation = { status: 'UNAVAILABLE' }; else throw error }
        if (!active || job.controller.signal.aborted) throw cancelled()
        setRelation(id, relation)
        if (action !== 'check') {
          if (relation.status !== ACTION_STATUS[action] || ['request_id', 'friendship_id'].some(key => expected?.[key] && expected[key] !== relation[key])) {
            throw new ApiError('Quan hệ đã thay đổi. Hãy xem trạng thái mới trước khi thao tác tiếp.', { status: 409, code: 'STATUS_CHANGED' })
          }
          memory.mark(user, action); job.wrote = true
          relation = await service.mutate(action, id, relation, { signal: job.controller.signal })
          if (!active || job.controller.signal.aborted) throw cancelled()
          setRelation(id, relation)
        }
        memory.resolve(id); invalidate(); refresh = true
        publish({ notice: notices[action] })
        return relation
      } catch (error) {
        const uncertain = error.name === 'AbortError' || uncertainWrite(error) || error.status >= 500
        if (job.wrote && !uncertain) memory.resolve(id)
        if (active && !job.controller.signal.aborted && error.name !== 'AbortError') publish({ errors: { ...state.errors, [id]: error } })
        throw error
      } finally {
        if (mutation === job) mutation = null
        publish({ busy: null })
        if (active && (refresh || state.views[state.tab].status === 'idle')) void load(state.tab)
      }
    })()
    return job.promise
  }
  return {
    getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
    start: () => { active = true; return load(state.tab) },
    selectTab: tab => {
      if (!Object.hasOwn(FRIEND_TABS, tab)) return Promise.resolve()
      publish({ tab }); return state.views[tab].status === 'idle' ? load(tab) : reads.get(tab)?.promise || Promise.resolve()
    },
    filter: (query, sort = 'recent') => {
      validateFriendFilters(state.tab, query, sort)
      if (mutation) return Promise.reject(new ApiError('Vui lòng chờ thao tác hoàn tất.', { code: 'BUSY' }))
      reads.get(state.tab)?.controller.abort(); reads.delete(state.tab)
      setView(state.tab, emptyView(query.trim(), sort)); publish({ relations: {} }); return load(state.tab)
    },
    refresh: () => {
      if (mutation) return Promise.resolve()
      reads.get(state.tab)?.controller.abort(); reads.delete(state.tab)
      publish({ relations: {} }); return load(state.tab)
    },
    loadMore: () => load(state.tab, true),
    act: (action, user, expected) => run(action, user, expected), check: user => run('check', user),
    dispose: () => {
      active = false; reads.forEach(job => job.controller.abort()); reads.clear(); mutation?.controller.abort()
    },
  }
}
