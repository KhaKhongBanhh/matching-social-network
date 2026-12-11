import { ApiError } from '../../services/apiClient.js'
import { buildPostForm } from './postValidation.js'
import { buildPostEditForm } from './postEditValidation.js'
import { isReactionType, validReactionState } from './reactions.js'
import { notifyMatchingInterestChange } from '../settings/matchingInterestChanges.js'

function postFrom(payload) {
  if (typeof payload?.data?.post_id !== 'string') {
    throw new ApiError('Không đọc được bài viết từ máy chủ.', { code: 'INVALID_RESPONSE' })
  }
  return payload.data
}

export function createPostService(api) {
  async function toggleReaction(id, type, { signal } = {}) {
    if (!isReactionType(type)) throw new ApiError('Cảm xúc không hợp lệ.', { code: 'INVALID_REACTION', status: 400 })
    const payload = await api.request(`/v1/posts/${encodeURIComponent(id)}/reactions`, {
      auth: true, method: 'POST', body: { type }, signal,
    })
    const result = payload?.data
    if (!validReactionState(result) || !['CREATED', 'UPDATED', 'REMOVED'].includes(result.action)
      || result.my_reaction !== (result.action === 'REMOVED' ? null : type)) {
      throw new ApiError('Chưa xác nhận được trạng thái cảm xúc.', { code: 'INVALID_RESPONSE' })
    }
    return result
  }
  return {
    toggleReaction,
    toggleLike: (id, options) => toggleReaction(id, 'LIKE', options),
    async updatePost(id, draft, { signal } = {}) {
      const result = postFrom(await api.request(`/v1/posts/${encodeURIComponent(id)}`, { auth: true, method: 'PUT', body: buildPostEditForm(draft), signal }))
      if (result.post_id !== id) throw new ApiError('Chưa xác nhận được bài viết đã sửa.', { code: 'INVALID_RESPONSE' })
      notifyMatchingInterestChange()
      return result
    },
    async deletePost(id, { signal } = {}) {
      const payload = await api.request(`/v1/posts/${encodeURIComponent(id)}`, { auth: true, method: 'DELETE', signal })
      if (payload?.data?.post_id !== id) throw new ApiError('Chưa xác nhận được kết quả xóa bài.', { code: 'INVALID_RESPONSE' })
      notifyMatchingInterestChange()
      return payload.data
    },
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
      const post = postFrom(await api.request('/v1/posts', { auth: true, method: 'POST', body: buildPostForm(draft), signal }))
      notifyMatchingInterestChange()
      return post
    },
    async getPost(id, { signal } = {}) {
      const post = postFrom(await api.request(`/v1/posts/${encodeURIComponent(id)}`, { auth: true, signal }))
      if (post.post_id !== id) throw new ApiError('Máy chủ trả về bài viết không khớp.', { code: 'INVALID_RESPONSE' })
      return post
    },
  }
}
