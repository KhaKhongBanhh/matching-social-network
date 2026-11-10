import { isReactionType } from '../feed/reactions.js'

export function mergeReactionPeople(existing, incoming) {
  const users = new Set()
  return [...existing, ...incoming].filter(row => {
    if (users.has(row.user.user_id)) return false
    users.add(row.user.user_id)
    return true
  })
}

// One dialog, post and authenticated account own this list. No persistent cache.
export function createReactionPeopleStore(service, postId, pageSize = 20) {
  let state = { type: null, status: 'idle', reactions: [], counts: null, page: 0,
    total: 0, hasNext: false, loadingMore: false, synchronizing: false, error: null, moreError: null, syncError: null }
  let active = true, read = null, needsSync = false
  const listeners = new Set()
  const publish = changes => { if (active) { state = { ...state, ...changes }; listeners.forEach(listener => listener()) } }
  function load(mode, type = state.type) {
    if (!active) return Promise.resolve(false)
    if (mode === 'more' && (read || state.status !== 'ready' || !state.hasNext)) return read?.promise || Promise.resolve(false)
    if (mode === 'sync' && read) { needsSync = true; return read.promise }
    if (read?.mode === mode && read.type === type) return read.promise
    read?.controller.abort()
    needsSync = false
    const job = { controller: new AbortController(), mode, type, page: mode === 'more' ? state.page + 1 : 1, pages: Math.max(1, state.page) }
    read = job
    publish(mode === 'sync' ? { synchronizing: true, syncError: null } : mode === 'more' ? { loadingMore: true, moreError: null }
      : { type, status: 'loading', reactions: [], page: 0, total: 0, hasNext: false, loadingMore: false, synchronizing: false, error: null, moreError: null, syncError: null })
    job.promise = (async () => {
      try {
        let result = await service.getReactions(postId, { type, page: job.page, limit: pageSize, signal: job.controller.signal })
        if (!active || read !== job || job.controller.signal.aborted) return false
        let rows = result.reactions
        if (mode === 'sync') {
          while (result.hasNext && result.page < job.pages) {
            result = await service.getReactions(postId, { type, page: result.page + 1, limit: pageSize, signal: job.controller.signal })
            if (!active || read !== job || job.controller.signal.aborted) return false
            rows = mergeReactionPeople(rows, result.reactions)
          }
        }
        publish({ status: 'ready', reactions: mergeReactionPeople(mode === 'more' ? state.reactions : [], rows),
          counts: result.counts, page: result.page, total: result.total, hasNext: result.hasNext, loadingMore: false, synchronizing: false })
        return true
      } catch (error) {
        if (!active || read !== job || job.controller.signal.aborted || error.name === 'AbortError') return false
        if ([401, 403, 404].includes(error.status)) {
          publish({ status: 'unavailable', reactions: [], counts: null, page: 0, total: 0, hasNext: false, loadingMore: false, synchronizing: false, error, moreError: null, syncError: null })
        } else publish(mode === 'sync' ? { synchronizing: false, syncError: error } : mode === 'more' ? { loadingMore: false, moreError: error } : { status: 'error', error })
        return false
      } finally {
        if (read === job) {
          read = null
          if (active && needsSync) void load(state.status === 'ready' ? 'sync' : 'replace')
        }
      }
    })()
    return job.promise
  }
  return {
    getSnapshot: () => state,
    subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener) },
    start: () => { active = true; return load('replace') },
    selectType: type => {
      if (!(type === null || isReactionType(type)) || (type === state.type && state.status !== 'idle')) return Promise.resolve(false)
      return load('replace', type)
    },
    refresh: () => load('replace'), loadMore: () => load('more'),
    synchronize(event) {
      if (!active || (event && event.post_id !== postId)) return Promise.resolve(false)
      if (event?.kind === 'unavailable') {
        read?.controller.abort(); read = null; needsSync = false
        publish({ status: 'unavailable', reactions: [], counts: null, page: 0, total: 0, hasNext: false, loadingMore: false, synchronizing: false,
          error: Object.assign(new Error('Bài viết không còn khả dụng.'), { status: 404 }), moreError: null, syncError: null })
        return Promise.resolve(false)
      }
      needsSync = true
      if (read) return read.promise
      return load(state.status === 'ready' ? 'sync' : 'replace')
    },
    dispose() { active = false; needsSync = false; read?.controller.abort(); read = null; state = { ...state, reactions: [], counts: null, total: 0, hasNext: false } },
  }
}
