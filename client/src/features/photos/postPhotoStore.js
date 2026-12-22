import { ApiError } from '../../services/apiClient.js'
import { resolveMediaUrl } from '../../services/mediaUrl.js'
import { validProfileId } from '../../services/userProfilePath.js'

export function postImages(post, apiBase) {
  if (!Array.isArray(post?.media)) throw new ApiError('Chưa đọc được danh sách ảnh.', { code: 'INVALID_RESPONSE' })
  const known = new Set()
  return post.media.flatMap((media, mediaIndex) => {
    if (media?.type !== 'IMAGE') return []
    const id = validProfileId(media.media_id) ? media.media_id : null
    const key = id ? `id:${id}` : `index:${mediaIndex}`
    if (known.has(key)) return []
    known.add(key)
    return [{ key, id, mediaIndex, src: resolveMediaUrl(media.url, apiBase) }]
  })
}

export function photoKeyDirection(event) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing || event.defaultPrevented) return 0
  const target = event.target
  if (target?.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'VIDEO'].includes(target?.tagName)) return 0
  return event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
}

export function photoSwipe(start, end) {
  if (!start || !end || start.id !== end.id) return 0
  const dx = end.x - start.x, dy = end.y - start.y
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.abs(dx) < 48 || Math.abs(dx) <= Math.abs(dy) * 1.5) return 0
  return dx < 0 ? 1 : -1
}

// One mounted viewer owns its authorized image list. Never seed it from a stale card.
export function createPostPhotoStore(service, { postId, mediaId, mediaIndex = 0, apiBase }) {
  const emptyPost = { images: [], author: '', content: '' }
  let state = { ...emptyPost, status: 'idle', index: 0, selectionMissing: false, error: null }
  let active = true, read = null, selected = { id: mediaId || null, mediaIndex }
  const listeners = new Set()
  const publish = changes => { if (active) { state = { ...state, ...changes }; listeners.forEach(listener => listener()) } }
  function load() {
    if (!active) return Promise.resolve()
    read?.controller.abort()
    const job = { controller: new AbortController() }; read = job
    publish({ ...emptyPost, status: 'loading', index: 0, selectionMissing: false, error: null })
    job.promise = (async () => {
      try {
        if (!validProfileId(postId)) throw new ApiError('Bài viết không khả dụng.', { status: 404 })
        const post = await service.getPost(postId, { signal: job.controller.signal })
        if (!active || read !== job || job.controller.signal.aborted) return
        if (post?.post_id !== postId) throw new ApiError('Bài viết trả về không khớp.', { code: 'INVALID_RESPONSE' })
        const images = postImages(post, apiBase)
        const index = images.findIndex(image => selected.id ? image.id === selected.id : image.mediaIndex === selected.mediaIndex)
        publish({ status: 'ready', images, index: Math.max(0, index), selectionMissing: images.length > 0 && index === -1,
          author: typeof post.author?.full_name === 'string' && post.author.full_name.trim() ? post.author.full_name : 'Người dùng',
          content: typeof post.content === 'string' ? post.content.trim() : '' })
      } catch (error) {
        if (active && read === job && !job.controller.signal.aborted) publish({ ...emptyPost, status: 'error', error })
      } finally { if (read === job) read = null }
    })()
    return job.promise
  }
  function choose(index) {
    if (!active || state.status !== 'ready' || !Number.isInteger(index) || index < 0 || index >= state.images.length) return
    const image = state.images[index]
    selected = { id: image.id, mediaIndex: image.mediaIndex }
    publish({ index, selectionMissing: false })
  }
  return {
    getSnapshot: () => state,
    subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener) },
    start: () => { active = true; return load() },
    reload: () => read?.promise || load(),
    choose,
    move(direction) {
      if (![-1, 1].includes(direction) || state.images.length < 2) return
      choose((state.index + direction + state.images.length) % state.images.length)
    },
    dispose() { active = false; read?.controller.abort(); read = null; state = { ...state, ...emptyPost } },
  }
}
