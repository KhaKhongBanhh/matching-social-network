import { ApiError } from '../../services/apiClient.js'
import { createPostService } from './postService.js'

export function createProfilePostsService(api, userId) {
  return {
    ...createPostService(api),
    async getFeed({ cursor = null, limit = 10, signal } = {}) {
      const page = cursor === null ? 1 : cursor
      // Check availability independently of extended profile visibility.
      await api.request(`/v1/account/users/${encodeURIComponent(userId)}`, { auth: true, signal })
      const payload = await api.request(`/v1/posts/users/${encodeURIComponent(userId)}`, { auth: true, query: { page, limit }, signal })
      if (!Array.isArray(payload?.data) || payload.data.some(post => typeof post?.post_id !== 'string' || post.user_id !== userId)
        || payload?.meta?.current_page !== page || typeof payload?.meta?.has_next !== 'boolean') {
        throw new ApiError('Không đọc được danh sách bài viết. Vui lòng tải lại.', { code: 'INVALID_RESPONSE' })
      }
      return { posts: payload.data, hasNext: payload.meta.has_next, cursor: payload.meta.has_next ? page + 1 : null }
    },
  }
}
