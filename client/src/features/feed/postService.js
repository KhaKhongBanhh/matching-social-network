import { ApiError } from '../../services/apiClient.js'
import { buildPostForm } from './postValidation.js'

function postFrom(payload) {
  if (typeof payload?.data?.post_id !== 'string') {
    throw new ApiError('Không đọc được bài viết từ máy chủ.', { code: 'INVALID_RESPONSE' })
  }
  return payload.data
}

export function createPostService(api) {
  return {
    async getFeed({ cursor = null, limit = 10, signal } = {}) {
      const payload = await api.request('/v1/posts/feed', { auth: true, query: { cursor, limit }, signal })
      if (!Array.isArray(payload?.data) || payload.data.some(post => typeof post?.post_id !== 'string')
        || typeof payload?.meta?.has_next !== 'boolean'
        || (payload.meta.has_next && (typeof payload.meta.next_cursor !== 'string' || !payload.meta.next_cursor || payload.meta.next_cursor === cursor))) {
        throw new ApiError('Phân trang bảng tin không hợp lệ. Vui lòng tải lại.', { code: 'INVALID_RESPONSE' })
      }
      return { posts: payload.data, hasNext: payload.meta.has_next, cursor: payload.meta.next_cursor || null }
    },
    async createPost(draft, { signal } = {}) {
      return postFrom(await api.request('/v1/posts', { auth: true, method: 'POST', body: buildPostForm(draft), signal }))
    },
    async getPost(id, { signal } = {}) {
      return postFrom(await api.request(`/v1/posts/${encodeURIComponent(id)}`, { auth: true, signal }))
    },
    async toggleLike(id, { signal } = {}) {
      const payload = await api.request(`/v1/posts/${encodeURIComponent(id)}/reactions`, {
        auth: true, method: 'POST', body: { type: 'LIKE' }, signal,
      })
      if (!payload?.data?.reactions_count || !['CREATED', 'UPDATED', 'REMOVED'].includes(payload.data.action)) {
        throw new ApiError('Chưa xác nhận được trạng thái cảm xúc.', { code: 'INVALID_RESPONSE' })
      }
      return payload.data
    },
  }
}
