import { ApiError } from '../../services/apiClient.js'
import { validProfileId } from '../../services/userProfilePath.js'
import { createPostService } from '../feed/postService.js'
import { notifyMatchingInterestChange } from '../settings/matchingInterestChanges.js'

const invalid = () => new ApiError('Chưa xác nhận được trạng thái lưu bài viết.', { code: 'INVALID_RESPONSE' })
export function createSavedService({ request }) {
  return {
    async set(id, desired, signal) {
      if (!validProfileId(id) || typeof desired !== 'boolean') throw invalid()
      const result = await request(`/v1/posts/${encodeURIComponent(id)}/save`, { method: desired ? 'PUT' : 'DELETE', auth: true, signal })
      if (result?.data?.post_id !== id || result.data.is_saved !== desired) throw invalid()
      notifyMatchingInterestChange()
      return desired
    },
    async check(id, signal) {
      if (!validProfileId(id)) throw invalid()
      const result = await request(`/v1/posts/${encodeURIComponent(id)}`, { auth: true, signal })
      if (result?.data?.post_id !== id || typeof result.data.is_saved !== 'boolean') throw invalid()
      return result.data.is_saved
    },
  }
}

export function createSavedPostsService(api) {
  return {
    ...createPostService(api),
    async getFeed({ cursor = null, limit = 10, signal } = {}) {
      const page = cursor === null ? 1 : cursor
      if (!Number.isSafeInteger(page) || page < 1) throw invalid()
      const payload = await api.request('/v1/posts/saved', { auth: true, query: { page, limit }, signal })
      if (!Array.isArray(payload?.data) || payload.data.some(post => !validProfileId(post?.post_id) || post.is_saved !== true)
        || payload?.meta?.current_page !== page || typeof payload.meta.has_next !== 'boolean') throw invalid()
      return { posts: payload.data, hasNext: payload.meta.has_next, cursor: payload.meta.has_next ? page + 1 : null }
    },
  }
}
