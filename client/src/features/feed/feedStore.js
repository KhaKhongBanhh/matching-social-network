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
export function createFeedStore(service, pageSize = 10) {
  let state = { posts: [], status: 'idle', loadingMore: false, hasNext: false, cursor: null,
    error: null, moreError: null, creating: false, busyPosts: {}, postErrors: {}, uncertainPosts: {}, notice: null }
  const listeners = new Set()
  let active = true
  let read = null
  let creation = null
  const mutations = new Map()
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
    if (mode === 'refresh' && (creation || mutations.size)) return Promise.resolve()
    if (mode === 'more' && (read || !state.hasNext)) return read?.promise || Promise.resolve()
    if (mode === 'refresh' && read?.mode === mode) return read.promise
    read?.controller.abort()
    const job = { mode, controller: newController(), created: [], commentCounts: new Map(), removed: new Set() }
    const cursor = mode === 'more' ? state.cursor : null
    read = job
    publish(mode === 'more' ? { loadingMore: true, moreError: null } : { status: 'loading', loadingMore: false, error: null, moreError: null })
    job.promise = (async () => {
      try {
        const page = await service.getFeed({ cursor, limit: pageSize, signal: job.controller.signal })
        if (!active || read !== job || job.controller.signal.aborted) return
        const posts = (mode === 'more' ? mergePosts(state.posts, page.posts) : mergePosts(job.created, page.posts))
          .filter(post => !job.removed.has(post.post_id))
          .map(post => job.commentCounts.has(post.post_id) ? { ...post, comments_count: job.commentCounts.get(post.post_id) } : post)
        publish({ posts,
          cursor: page.cursor, hasNext: page.hasNext, status: 'ready', loadingMore: false,
          ...(mode === 'refresh' ? { postErrors: {}, uncertainPosts: {} } : {}) })
      } catch (error) {
        if (!active || read !== job || job.controller.signal.aborted || error.name === 'AbortError') return
        publish(mode === 'more' ? { loadingMore: false, moreError: error } : { status: 'error', error })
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
    if (!active || read?.mode === 'refresh' || (!reconcile && state.uncertainPosts[id])) return Promise.resolve()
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

  return {
    getSnapshot: () => state,
    subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
    start: () => { active = true; return load('refresh') },
    refresh: () => load('refresh'), loadMore: () => load('more'), createPost,
    toggleLike: id => mutatePost(id), reconcilePost: id => mutatePost(id, true),
    setCommentCount: (id, count) => {
      if (!active || !Number.isSafeInteger(count) || count < 0) return
      read?.commentCounts.set(id, count)
      updatePost(id, { comments_count: count })
    },
    removeUnavailablePost,
    dispose: () => { active = false; read = null; controllers.forEach(controller => controller.abort()); controllers.clear() },
  }
}
