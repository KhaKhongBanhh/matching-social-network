export function mergePosts(existing, incoming) {
  const ids = new Set(existing.map(post => post.post_id))
  const result = [...existing]
  for (const post of incoming) {
    if (!ids.has(post.post_id)) { ids.add(post.post_id); result.push(post) }
  }
  return result
}

export const uncertainWrite = error => error?.code !== 'RETRY_REQUIRED'
  && (error?.status === 0 || ['NETWORK_ERROR', 'TIMEOUT', 'INVALID_RESPONSE'].includes(error?.code))

/** One controller per mounted user's feed. No shared post cache between accounts. */
export function createFeedStore(service, pageSize = 10, { clearOnRefresh = false } = {}) {
  let state = { posts: [], status: 'idle', loadingMore: false, hasNext: false, cursor: null,
    error: null, moreError: null, creating: false, busyPosts: {}, postErrors: {}, uncertainPosts: {},
    postActionErrors: {}, postActionUncertain: {}, notice: null }
  const listeners = new Set()
  let active = true
  let read = null
  let creation = null
  const mutations = new Map()
  const ownedJobs = new Map()
  const controllers = new Set()
  const publish = changes => { if (active) { state = { ...state, ...changes }; listeners.forEach(fn => fn()) } }
  const newController = () => { const controller = new AbortController(); controllers.add(controller); return controller }
  const updatePost = (id, changes) => publish({ posts: state.posts.map(post => post.post_id === id ? { ...post, ...changes } : post) })
  const removeUnavailablePost = id => {
    read?.removed.add(id)
    publish({ posts: state.posts.filter(post => post.post_id !== id), notice: 'Một bài viết không còn tồn tại hoặc bạn không còn quyền xem.' })
  }

  function load(mode) {
    if (!active) return Promise.resolve()
    if (mode === 'refresh' && (creation || mutations.size || ownedJobs.size)) return Promise.resolve()
    if (mode === 'more' && (read || !state.hasNext)) return read?.promise || Promise.resolve()
    if (mode === 'refresh' && read?.mode === mode) return read.promise
    read?.controller.abort()
    const job = { mode, controller: newController(), created: [], updates: new Map(), commentCounts: new Map(), removed: new Set() }
    const cursor = mode === 'more' ? state.cursor : null
    read = job
    publish(mode === 'more' ? { loadingMore: true, moreError: null } : { status: 'loading', loadingMore: false, error: null, moreError: null, ...(clearOnRefresh ? { posts: [] } : {}) })
    job.promise = (async () => {
      try {
        const page = await service.getFeed({ cursor, limit: pageSize, signal: job.controller.signal })
        if (!active || read !== job || job.controller.signal.aborted) return
        const posts = (mode === 'more' ? mergePosts(state.posts, page.posts) : mergePosts(job.created, page.posts))
          .filter(post => !job.removed.has(post.post_id))
          .map(post => job.updates.get(post.post_id) || post)
          .map(post => job.commentCounts.has(post.post_id) ? { ...post, comments_count: job.commentCounts.get(post.post_id) } : post)
        publish({ posts,
          cursor: page.cursor, hasNext: page.hasNext, status: 'ready', loadingMore: false,
          ...(mode === 'refresh' ? { postErrors: {}, uncertainPosts: {} } : {}) })
      } catch (error) {
        if (!active || read !== job || job.controller.signal.aborted || error.name === 'AbortError') return
        publish(error.status === 404 && clearOnRefresh ? { posts: [], status: 'error', error, loadingMore: false, hasNext: false } : mode === 'more' ? { loadingMore: false, moreError: error } : { status: 'error', error })
      } finally {
        controllers.delete(job.controller)
        if (read === job) read = null
      }
    })()
    return job.promise
  }

  function createPost(draft) {
    if (creation) return creation
    if (!active) return Promise.reject(new DOMException('Đã rời bảng tin.', 'AbortError'))
    const controller = newController()
    publish({ creating: true })
    creation = (async () => {
      try {
        const post = await service.createPost(draft, { signal: controller.signal })
        if (!active || controller.signal.aborted) throw new DOMException('Đã rời bảng tin.', 'AbortError')
        if (read?.mode === 'refresh') read.created = mergePosts([post], read.created)
        publish({ posts: mergePosts([post], state.posts), notice: 'Bài viết của bạn đã được đăng.' })
        return post
      } finally {
        controllers.delete(controller)
        creation = null
        publish({ creating: false })
      }
    })()
    return creation
  }

  function mutatePost(id, reconcile = false) {
    if (mutations.has(id)) return mutations.get(id)
    if (!active || ownedJobs.has(id) || state.postActionUncertain[id] || read?.mode === 'refresh' || (!reconcile && state.uncertainPosts[id])) return Promise.resolve()
    const controller = newController()
    publish({ busyPosts: { ...state.busyPosts, [id]: true }, postErrors: { ...state.postErrors, [id]: null } })
    const promise = (async () => {
      try {
        const result = reconcile ? await service.getPost(id, { signal: controller.signal }) : await service.toggleLike(id, { signal: controller.signal })
        if (!active || controller.signal.aborted) return
        updatePost(id, { my_reaction: result.my_reaction, reactions_count: result.reactions_count })
        publish({ uncertainPosts: { ...state.uncertainPosts, [id]: false } })
      } catch (error) {
        if (!active || controller.signal.aborted || error.name === 'AbortError') return
        if (error.status === 404) {
          removeUnavailablePost(id)
        } else {
          publish({ postErrors: { ...state.postErrors, [id]: error },
            uncertainPosts: { ...state.uncertainPosts, [id]: reconcile || uncertainWrite(error) } })
        }
      } finally {
        controllers.delete(controller)
        mutations.delete(id)
        publish({ busyPosts: { ...state.busyPosts, [id]: false } })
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
      }
    })()
    return job.promise
  }

  return {
    getSnapshot: () => state,
    subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
    start: () => { active = true; return load('refresh') },
    refresh: () => load('refresh'), loadMore: () => load('more'), createPost,
    toggleLike: id => mutatePost(id), reconcilePost: id => mutatePost(id, true),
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
    dispose: () => { active = false; read = null; controllers.forEach(controller => controller.abort()); controllers.clear() },
  }
}
