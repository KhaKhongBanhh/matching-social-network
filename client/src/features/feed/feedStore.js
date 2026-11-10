import { createPostDraft, uncertainWrite } from './draftStore.js'
import { isReactionType, validReactionState } from './reactions.js'
import { createReactionSync } from '../reactions/reactionSync.js'

export { uncertainWrite } from './draftStore.js'

export function mergePosts(existing, incoming) {
  const ids = new Set(existing.map(post => post.post_id))
  const result = [...existing]
  for (const post of incoming) {
    if (!ids.has(post.post_id)) { ids.add(post.post_id); result.push(post) }
  }
  return result
}

/** One controller per mounted user's feed. No shared post cache between accounts. */
export function createFeedStore(service, pageSize = 10, { clearOnRefresh = false, composerDraft, savedStore, savedOnly = false } = {}) {
  const publication = composerDraft ?? createPostDraft()
  let state = { posts: [], status: 'idle', loadingMore: false, hasNext: false, cursor: null,
    error: null, moreError: null, creating: false, busyPosts: {}, postErrors: {}, uncertainPosts: {},
    postActionErrors: {}, postActionUncertain: {}, notice: null, savedChanged: false }
  const listeners = new Set()
  let active = true
  let read = null
  // Revoked access shifts saved offsets even when no save/unsave was performed.
  let unavailableVersion = 0
  let stopWatchingPublication = null
  let stopWatchingSaved = null
  const mutations = new Map()
  const ownedJobs = new Map()
  const controllers = new Set()
  const publish = changes => { if (active) { state = { ...state, ...changes }; listeners.forEach(fn => fn()) } }
  const newController = () => { const controller = new AbortController(); controllers.add(controller); return controller }
  const applySaved = posts => posts.flatMap(post => {
    const entry = savedStore?.getSnapshot().entries[post.post_id]
    if (entry?.unavailable || (savedOnly && entry?.saved === false)) return []
    return [{ ...post, ...(typeof entry?.saved === 'boolean' ? { is_saved: entry.saved } : {}) }]
  })
  const updatePost = (id, changes) => publish({ posts: applySaved(state.posts.map(post => post.post_id === id ? { ...post, ...changes } : post)) })
  const removeUnavailablePost = id => {
    read?.removed.add(id)
    if (savedOnly) unavailableVersion++
    publish({ posts: state.posts.filter(post => post.post_id !== id), notice: 'Một bài viết không còn tồn tại hoặc bạn không còn quyền xem.',
      ...(savedOnly ? { savedChanged: true } : {}) })
  }
  const reactionSync = createReactionSync({
    read: (id, signal) => service.getPost(id, { signal }),
    exists: id => state.posts.some(post => post.post_id === id),
    paused: id => Boolean(mutations.has(id) || ownedJobs.has(id) || read?.mode === 'refresh' || state.uncertainPosts[id] || state.postActionUncertain[id]),
    unavailable: removeUnavailablePost,
    apply: (id, result) => {
      if (result?.post_id !== id || !validReactionState(result)) return
      updatePost(id, { my_reaction: result.my_reaction, reactions_count: result.reactions_count })
    },
  })

  function load(mode, initial = false) {
    if (!active) return Promise.resolve(false)
    if (mode === 'refresh' && !initial && (publication.getSnapshot().sending || mutations.size || ownedJobs.size)) return Promise.resolve(false)
    if (mode === 'more' && (read || !state.hasNext || state.savedChanged)) return read?.promise || Promise.resolve()
    if (mode === 'refresh' && read?.mode === mode) return read.promise
    if (mode === 'refresh') reactionSync.pauseAll()
    read?.controller.abort()
    const job = { mode, controller: newController(), created: [], updates: new Map(), commentCounts: new Map(), removed: new Set(), savedRevision: savedStore?.getSnapshot().revision, savedChangeVersion: savedStore?.getSnapshot().changeVersion, unavailableVersion }
    const cursor = mode === 'more' ? state.cursor : null
    read = job
    publish(mode === 'more' ? { loadingMore: true, moreError: null } : { status: 'loading', loadingMore: false, error: null, moreError: null, ...(clearOnRefresh ? { posts: [], hasNext: false, cursor: null } : {}) })
    job.promise = (async () => {
      try {
        const page = await service.getFeed({ cursor, limit: pageSize, signal: job.controller.signal })
        if (!active || read !== job || job.controller.signal.aborted) return false
        savedStore?.observe(page.posts, job.savedRevision)
        const posts = (mode === 'more' ? mergePosts(state.posts, page.posts) : mergePosts(job.created, page.posts))
          .filter(post => !job.removed.has(post.post_id))
          .map(post => job.updates.get(post.post_id) || post)
          .map(post => job.commentCounts.has(post.post_id) ? { ...post, comments_count: job.commentCounts.get(post.post_id) } : post)
        publish({ posts: applySaved(posts),
          cursor: page.cursor, hasNext: page.hasNext, status: 'ready', loadingMore: false,
          ...(savedOnly && mode === 'refresh' ? { savedChanged: savedStore?.getSnapshot().changeVersion !== job.savedChangeVersion || unavailableVersion !== job.unavailableVersion } : {}),
          ...(mode === 'refresh' ? { postErrors: {}, uncertainPosts: {} } : {}) })
        return true
      } catch (error) {
        if (!active || read !== job || job.controller.signal.aborted || error.name === 'AbortError') return false
        publish(error.status === 404 && clearOnRefresh ? { posts: [], status: 'error', error, loadingMore: false, hasNext: false } : mode === 'more' ? { loadingMore: false, moreError: error } : { status: 'error', error })
        return false
      } finally {
        controllers.delete(job.controller)
        if (read === job) read = null
        void reactionSync.flush()
      }
    })()
    return job.promise
  }

  function watchPublication() {
    if (stopWatchingPublication) return
    let seen = publication.getSnapshot().published
    const sync = () => {
      const { published, sending } = publication.getSnapshot()
      if (published && published !== seen) {
        seen = published
        if (read?.mode === 'refresh') read.created = mergePosts([published], read.created)
        publish({ creating: sending, posts: mergePosts([published], state.posts), notice: 'Bài viết của bạn đã được đăng.' })
      } else if (state.creating !== sending) publish({ creating: sending })
    }
    stopWatchingPublication = publication.subscribe(sync)
    sync()
  }

  function watchSaved() {
    if (!savedStore || stopWatchingSaved) return
    let version = savedStore.getSnapshot().changeVersion
    stopWatchingSaved = savedStore.subscribe(() => {
      const currentVersion = savedStore.getSnapshot().changeVersion
      publish({ posts: applySaved(state.posts), ...(savedOnly && version !== currentVersion ? { savedChanged: true } : {}) })
      version = currentVersion
    })
  }

  function createPost(values) {
    if (!active) return Promise.reject(new DOMException('Đã rời bảng tin.', 'AbortError'))
    watchPublication()
    return publication.submit(values, (draft, options) => service.createPost(draft, options))
  }

  function mutatePost(id, reconcile = false, reactionType) {
    if (mutations.has(id)) return mutations.get(id)
    if (!active || ownedJobs.has(id) || state.postActionUncertain[id] || read?.mode === 'refresh' || (!reconcile && state.uncertainPosts[id])) return Promise.resolve()
    const controller = newController()
    reactionSync.pause(id)
    publish({ busyPosts: { ...state.busyPosts, [id]: true }, postErrors: { ...state.postErrors, [id]: null } })
    const promise = (async () => {
      try {
        const result = reconcile ? await service.getPost(id, { signal: controller.signal })
          : reactionType ? await service.toggleReaction(id, reactionType, { signal: controller.signal })
            : await service.toggleLike(id, { signal: controller.signal })
        if (!active || controller.signal.aborted) return
        if (!validReactionState(result)) throw Object.assign(new Error('Chưa xác nhận được trạng thái cảm xúc.'), { code: 'INVALID_RESPONSE' })
        updatePost(id, { my_reaction: result.my_reaction, reactions_count: result.reactions_count })
        publish({ uncertainPosts: { ...state.uncertainPosts, [id]: false } })
        return result
      } catch (error) {
        if (!active || controller.signal.aborted || error.name === 'AbortError') return
        if (error.status === 404) {
          removeUnavailablePost(id)
        } else {
          publish({ postErrors: { ...state.postErrors, [id]: error },
            uncertainPosts: { ...state.uncertainPosts, [id]: reconcile || uncertainWrite(error) || error.status >= 500 } })
        }
      } finally {
        controllers.delete(controller)
        mutations.delete(id)
        publish({ busyPosts: { ...state.busyPosts, [id]: false } })
        void reactionSync.flush(id)
      }
    })()
    mutations.set(id, promise)
    return promise
  }

  // Edit/delete are never replayed. An ambiguous write requires an explicit GET.
  function ownedAction(id, kind, draft) {
    const existing = ownedJobs.get(id)
    if (existing?.kind === kind) return existing.promise
    if (!active) return Promise.reject(new DOMException('Đã rời bảng tin.', 'AbortError'))
    if (existing || mutations.has(id) || (kind !== 'check' && state.postActionUncertain[id])) {
      return Promise.reject(Object.assign(new Error('Hãy kiểm tra hoặc chờ thao tác hiện tại hoàn tất.'), { code: 'BUSY' }))
    }
    const job = { kind, controller: newController(), commentCount: null }
    reactionSync.pause(id)
    ownedJobs.set(id, job)
    publish({ busyPosts: { ...state.busyPosts, [id]: true }, postActionErrors: { ...state.postActionErrors, [id]: null } })
    job.promise = (async () => {
      try {
        const options = { signal: job.controller.signal }
        const result = kind === 'edit' ? await service.updatePost(id, draft, options)
          : kind === 'delete' ? await service.deletePost(id, options) : await service.getPost(id, options)
        if (!active || job.controller.signal.aborted) throw new DOMException('Đã rời bảng tin.', 'AbortError')
        if (kind === 'delete') {
          removeUnavailablePost(id)
          publish({ notice: 'Bài viết của bạn đã được xóa.' })
        } else {
          const post = job.commentCount === null ? result : { ...result, comments_count: job.commentCount }
          read?.updates.set(id, post)
          updatePost(id, post)
          if (kind === 'edit') publish({ notice: 'Bài viết của bạn đã được cập nhật.' })
        }
        publish({ postActionUncertain: { ...state.postActionUncertain, [id]: false },
          ...(kind === 'check' ? { uncertainPosts: { ...state.uncertainPosts, [id]: false }, postErrors: { ...state.postErrors, [id]: null } } : {}) })
        return result
      } catch (error) {
        if (active && !job.controller.signal.aborted && error.name !== 'AbortError') {
          if (error.status === 404) removeUnavailablePost(id)
          else publish({ postActionErrors: { ...state.postActionErrors, [id]: error },
            postActionUncertain: { ...state.postActionUncertain, [id]: Boolean(state.postActionUncertain[id]) || (kind !== 'check' && uncertainWrite(error)) } })
        }
        throw error
      } finally {
        controllers.delete(job.controller)
        ownedJobs.delete(id)
        publish({ busyPosts: { ...state.busyPosts, [id]: false } })
        void reactionSync.flush(id)
      }
    })()
    return job.promise
  }

  return {
    getSnapshot: () => state,
    subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
    start: () => { active = true; reactionSync.start(); watchSaved(); if (composerDraft) watchPublication(); return load('refresh', true) },
    refresh: () => load('refresh'), loadMore: () => load('more'), createPost,
    toggleLike: id => mutatePost(id), reconcilePost: id => mutatePost(id, true),
    toggleReaction: (id, type) => isReactionType(type) ? mutatePost(id, false, type)
      : Promise.reject(Object.assign(new Error('Cảm xúc không hợp lệ.'), { code: 'INVALID_REACTION' })),
    editPost: (id, draft) => ownedAction(id, 'edit', draft),
    deletePost: id => ownedAction(id, 'delete'), checkPost: id => ownedAction(id, 'check'),
    setCommentCount: (id, count) => {
      if (!active || !Number.isSafeInteger(count) || count < 0) return
      read?.commentCounts.set(id, count)
      const job = ownedJobs.get(id)
      if (job) job.commentCount = count
      updatePost(id, { comments_count: count })
    },
    removeUnavailablePost,
    syncReactions: (id, event) => reactionSync.invalidate(id, event),
    dispose: () => {
      active = false
      reactionSync.dispose()
      read = null
      controllers.forEach(controller => controller.abort())
      controllers.clear()
      stopWatchingPublication?.()
      stopWatchingPublication = null
      stopWatchingSaved?.()
      stopWatchingSaved = null
      if (!composerDraft) publication.reset()
    },
  }
}
