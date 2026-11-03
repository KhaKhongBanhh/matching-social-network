import { ApiError } from '../../services/apiClient.js'
import { validateComment } from './commentValidation.js'

const invalid = () => new ApiError('Không đọc được dữ liệu bình luận. Vui lòng tải lại.', { code: 'INVALID_RESPONSE' })
const validComment = (value, postId, parentId) => typeof value?.comment_id === 'string'
  && value.post_id === postId && (value.parent_comment_id ?? null) === parentId
  && typeof value.content === 'string'

export function createCommentService(api, posts) {
  async function list(postId, parentId, { page = 1, limit = 10, signal } = {}) {
    const path = parentId ? `/v1/comments/${encodeURIComponent(parentId)}/replies` : `/v1/posts/${encodeURIComponent(postId)}/comments`
    const payload = await api.request(path, { auth: true, query: { page, limit }, signal })
    const meta = payload?.meta
    if (!Array.isArray(payload?.data) || payload.data.some(value => !validComment(value, postId, parentId))
      || meta?.current_page !== page || meta?.per_page !== limit || typeof meta?.has_next !== 'boolean'
      || !Number.isSafeInteger(meta?.total_items) || meta.total_items < 0
      || (meta.has_next && payload.data.length === 0)) throw invalid()
    return { items: payload.data, hasNext: meta.has_next, nextPage: page + 1, total: meta.total_items }
  }
  return {
    list,
    async get(postId, comment, { signal } = {}) {
      const payload = await api.request(`/v1/comments/${encodeURIComponent(comment.comment_id)}`, { auth: true, signal })
      if (!validComment(payload?.data, postId, comment.parent_comment_id || null) || payload.data.comment_id !== comment.comment_id
        || typeof payload.data.is_liked !== 'boolean' || !Number.isSafeInteger(payload.data.likes_count) || payload.data.likes_count < 0) throw invalid()
      return payload.data
    },
    async update(postId, comment, content, { signal } = {}) {
      const error = validateComment(content)
      if (error) throw new Error(error)
      const payload = await api.request(`/v1/comments/${encodeURIComponent(comment.comment_id)}`, { auth: true, method: 'PUT', body: { content: content.trim() }, signal })
      if (!validComment(payload?.data, postId, comment.parent_comment_id || null) || payload.data.comment_id !== comment.comment_id) throw invalid()
      return payload.data
    },
    async remove(comment, { signal } = {}) {
      const payload = await api.request(`/v1/comments/${encodeURIComponent(comment.comment_id)}`, { auth: true, method: 'DELETE', signal })
      if (payload?.data?.comment_id !== comment.comment_id || !Number.isSafeInteger(payload.data.deleted_count) || payload.data.deleted_count < 1) throw invalid()
      return payload.data
    },
    async toggleLike(comment, { signal } = {}) {
      const payload = await api.request(`/v1/comments/${encodeURIComponent(comment.comment_id)}/likes`, { auth: true, method: 'POST', signal })
      if (payload?.data?.comment_id !== comment.comment_id || typeof payload.data.is_liked !== 'boolean'
        || !Number.isSafeInteger(payload.data.likes_count) || payload.data.likes_count < 0) throw invalid()
      return payload.data
    },
    async create(postId, { content, parentId = null }, { signal } = {}) {
      const error = validateComment(content)
      if (error) throw new Error(error)
      const body = { content: content.trim(), ...(parentId ? { parent_comment_id: parentId } : {}) }
      const payload = await api.request(`/v1/posts/${encodeURIComponent(postId)}/comments`, { auth: true, method: 'POST', body, signal })
      if (!validComment(payload?.data, postId, parentId)) throw invalid()
      return payload.data
    },
    getPost: (id, options) => posts.getPost(id, options),
  }
}
