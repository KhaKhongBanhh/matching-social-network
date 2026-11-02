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
