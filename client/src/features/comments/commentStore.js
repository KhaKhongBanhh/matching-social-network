import { uncertainWrite } from '../feed/feedStore.js'
import { ApiError } from '../../services/apiClient.js'

const emptyList = () => ({ items: [], confirmed: [], status: 'idle', loadingMore: false,
  hasNext: false, nextPage: 1, error: null, moreError: null, open: false })
const unique = items => [...new Map(items.map(item => [item.comment_id, item])).values()]
export const displayedComments = (list, replies = false) => replies
  ? unique([...list.items, ...list.confirmed]) : unique([...list.confirmed, ...list.items])

/** Per mounted user/post. Root comments newest first; replies oldest first.
 * Confirmed replies outside loaded pages are shown separately until paged in.
 */
export function createCommentStore(service, postId, { onCount = () => {}, onUnavailable = () => {}, pageSize = 10 } = {}) {
  let state = { open: false, roots: emptyList(), replies: {}, sending: false,
    sendError: null, uncertain: false, notice: null, countError: null, syncingCount: false, unavailable: false,
    action: null, itemErrors: {}, uncertainItems: {} }
  let active = true
  let epoch = 0
  let sending = null
  let actionJob = null
  let countJob = null
  const reads = new Map()
  const controllers = new Set()
  const listeners = new Set()
  const publish = changes => { if (active) { state = { ...state, ...changes }; listeners.forEach(fn => fn()) } }
  const getList = key => key ? (state.replies[key] || emptyList()) : state.roots
  const setList = (key, changes) => key
    ? publish({ replies: { ...state.replies, [key]: { ...getList(key), ...changes } } })
    : publish({ roots: { ...state.roots, ...changes } })
  const job = () => { const controller = new AbortController(); controllers.add(controller); return { controller, epoch } }
  const current = task => active && task.epoch === epoch && !task.controller.signal.aborted
  const unavailable = () => { publish({ unavailable: true }); onUnavailable(postId) }
  const busy = () => new ApiError('Vui lòng đợi thao tác đang gửi hoàn tất.', { status: 409, code: 'BUSY' })

  function cancelReads() {
    reads.forEach(task => task.controller.abort()); reads.clear()
    countJob?.controller.abort(); countJob = null
    publish({ syncingCount: false })
    for (const key of [null, ...Object.keys(state.replies)]) {
      const list = getList(key)
      if (list.status === 'loading' || list.loadingMore) setList(key, {
        status: displayedComments(list).length ? 'ready' : 'idle', loadingMore: false,
      })
    }
  }

  function patchItem(id, changes) {
    const patch = list => ({ ...list, items: list.items.map(item => item.comment_id === id ? { ...item, ...changes } : item),
      confirmed: list.confirmed.map(item => item.comment_id === id ? { ...item, ...changes } : item) })
    publish({ roots: patch(state.roots), replies: Object.fromEntries(Object.entries(state.replies).map(([key, list]) => [key, patch(list)])) })
  }

  function dropItem(comment) {
    const id = comment.comment_id
    const drop = list => ({ ...list, items: list.items.filter(item => item.comment_id !== id), confirmed: list.confirmed.filter(item => item.comment_id !== id) })
    const replies = Object.fromEntries(Object.entries(state.replies).filter(([key]) => key !== id).map(([key, list]) => [key, drop(list)]))
    publish({ roots: drop(state.roots), replies })
  }

  function load(key = null, more = false) {
    if (!active || state.unavailable || sending || actionJob) return Promise.resolve()
    const existing = reads.get(key)
    if (existing && existing.more === more) return existing.promise
    const list = getList(key)
    if (more && (existing || !list.hasNext)) return existing?.promise || Promise.resolve()
    existing?.controller.abort()
    const task = { ...job(), more }
    const page = more ? list.nextPage : 1
    reads.set(key, task)
    setList(key, more ? { loadingMore: true, moreError: null } : { status: 'loading', loadingMore: false, error: null, moreError: null })
    task.promise = (async () => {
      try {
        const result = await service.list(postId, key, { page, limit: pageSize, signal: task.controller.signal })
        if (!current(task) || reads.get(key) !== task) return
        const previous = getList(key)
        const items = unique(more ? [...previous.items, ...result.items] : result.items)
        const ids = new Set(items.map(item => item.comment_id))
        setList(key, { items, confirmed: previous.confirmed.filter(item => !ids.has(item.comment_id)),
          status: 'ready', loadingMore: false, hasNext: result.hasNext, nextPage: result.nextPage })
      } catch (error) {
        if (!current(task) || reads.get(key) !== task || error.name === 'AbortError') return
        if (error.status === 404 && !key) unavailable()
        else setList(key, more ? { loadingMore: false, moreError: error } : { status: 'error', error })
      } finally {
        controllers.delete(task.controller)
        if (reads.get(key) === task) reads.delete(key)
      }
    })()
    return task.promise
  }

  function syncCount() {
    if (!active || state.unavailable || sending || actionJob) return Promise.resolve()
    countJob?.controller.abort()
    const task = job()
    countJob = task
    publish({ syncingCount: true, countError: null })
    task.promise = (async () => {
      try {
        const post = await service.getPost(postId, { signal: task.controller.signal })
        if (!current(task) || countJob !== task) return
        if (!Number.isSafeInteger(post.comments_count) || post.comments_count < 0) throw new Error('Số bình luận từ máy chủ không hợp lệ.')
        onCount(postId, post.comments_count) // Root pagination total excludes replies: never use it here.
      } catch (error) {
        if (!current(task) || countJob !== task || error.name === 'AbortError') return
        if (error.status === 404) unavailable()
        else publish({ countError: error })
      } finally {
        controllers.delete(task.controller)
        if (countJob === task) { countJob = null; if (current(task)) publish({ syncingCount: false }) }
      }
    })()
    return task.promise
  }

  function send(values) {
    if (sending) return sending.promise
    if (actionJob) return Promise.reject(busy())
    if (!active || state.unavailable) return Promise.reject(new DOMException('Đã rời phần bình luận.', 'AbortError'))
    // Any older page/count response was captured before this write.
    cancelReads()
    const task = job()
    sending = task
    publish({ sending: true, sendError: null, uncertain: false, notice: null })
    task.promise = (async () => {
      try {
        const comment = await service.create(postId, values, { signal: task.controller.signal })
        if (!current(task)) throw new DOMException('Đã rời phần bình luận.', 'AbortError')
        const key = comment.parent_comment_id || null
        const list = getList(key)
        setList(key, { confirmed: unique(key ? [...list.confirmed, comment] : [comment, ...list.confirmed]), open: true })
        publish({ notice: key ? 'Đã gửi trả lời.' : 'Đã gửi bình luận.' })
        return comment
      } catch (error) {
        if (current(task) && error.name !== 'AbortError') {
          if (error.status === 404) unavailable()
          else publish({ sendError: error, uncertain: uncertainWrite(error) })
        }
        throw error
      } finally {
        controllers.delete(task.controller)
        if (sending === task) {
          sending = null
          if (current(task)) {
            publish({ sending: false })
            // Reset offset pages after writes (own insertion changes offsets).
            void load()
            for (const key of Object.keys(state.replies)) if (state.replies[key].open) void load(key)
            void syncCount()
          }
        }
      }
    })()
    return task.promise
  }

  function refresh() {
    if (sending || actionJob) return Promise.resolve()
    return Promise.all([load(), ...Object.keys(state.replies).filter(key => state.replies[key].open).map(key => load(key)), syncCount()])
  }

  function mutate(comment, type, content) {
    const id = comment.comment_id
    if (actionJob) return actionJob.id === id && actionJob.type === type ? actionJob.promise : Promise.reject(busy())
    if (sending) return Promise.reject(busy())
    if (!active || state.unavailable) return Promise.reject(new DOMException('Đã rời phần bình luận.', 'AbortError'))
    if (state.uncertainItems[id] && type !== 'recover') return Promise.reject(new ApiError('Hãy kiểm tra trạng thái trước khi thao tác tiếp.', { code: 'RECONCILE_REQUIRED' }))
    cancelReads()
    const task = { ...job(), id, type }
    actionJob = task
    let reload = type === 'delete'
    publish({ action: { id, type }, itemErrors: { ...state.itemErrors, [id]: null }, notice: null })
    task.promise = (async () => {
      try {
        const options = { signal: task.controller.signal }
        const result = type === 'edit' ? await service.update(postId, comment, content, options)
          : type === 'delete' ? await service.remove(comment, options)
            : type === 'like' ? await service.toggleLike(comment, options) : await service.get(postId, comment, options)
        if (!current(task)) throw new DOMException('Đã rời phần bình luận.', 'AbortError')
        if (type === 'delete') dropItem(comment)
        else patchItem(id, type === 'like' ? { is_liked: result.is_liked, likes_count: result.likes_count } : result)
        publish({ uncertainItems: { ...state.uncertainItems, [id]: false },
          notice: type === 'edit' ? 'Đã sửa bình luận.' : type === 'delete' ? 'Đã xóa bình luận và đồng bộ lại hội thoại.' : null })
        return result
      } catch (error) {
        if (current(task) && error.name !== 'AbortError') {
          if (error.status === 404) {
            dropItem(comment); reload = true
            publish({ notice: 'Bình luận không còn tồn tại hoặc bạn không còn quyền xem.' })
            if (type === 'recover') return null
          } else publish({ itemErrors: { ...state.itemErrors, [id]: error },
            uncertainItems: { ...state.uncertainItems, [id]: type === 'recover' || uncertainWrite(error) } })
        }
        throw error
      } finally {
        controllers.delete(task.controller)
        if (actionJob === task) {
          actionJob = null
          if (current(task)) { publish({ action: null }); if (reload) void refresh() }
        }
      }
    })()
    return task.promise
  }

  return {
    getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
    activate: () => { active = true; if (state.open && state.roots.status === 'loading') void load() },
    toggle: () => { const open = !state.open; publish({ open }); if (open && state.roots.status === 'idle') { void load(); void syncCount() } },
    toggleReplies: key => { const open = !getList(key).open; setList(key, { open }); if (open && getList(key).status === 'idle') void load(key) },
    loadMore: key => load(key || null, true), retry: key => load(key || null), refresh, send, syncCount,
    update: (comment, content) => mutate(comment, 'edit', content), remove: comment => mutate(comment, 'delete'),
    toggleLike: comment => mutate(comment, 'like'), recover: comment => mutate(comment, 'recover'),
    dispose: () => { active = false; epoch += 1; controllers.forEach(controller => controller.abort()); controllers.clear(); reads.clear(); countJob = null },
  }
}
