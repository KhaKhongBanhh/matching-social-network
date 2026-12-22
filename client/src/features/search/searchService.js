import { ApiError } from '../../services/apiClient.js'
import { validProfileId } from '../../services/userProfilePath.js'
import { validSearchQuery } from '../../services/searchPath.js'
import { createPostService } from '../feed/postService.js'

const invalid = () => new ApiError('Chưa đọc được kết quả tìm kiếm.', { code: 'INVALID_RESPONSE' })

function readPerson(item, viewerId) {
  if (!validProfileId(item?.user_id) || item.user_id === viewerId || typeof item.full_name !== 'string') throw invalid()
  return { user_id: item.user_id, full_name: item.full_name, avatar_url: typeof item.avatar_url === 'string' ? item.avatar_url : null, username: typeof item.username === 'string' ? item.username : null }
}

export function createSearchService(api, viewerId) {
  return {
    async suggestPeople(query, signal) {
      if (!validSearchQuery(query) || Array.from(query.trim()).length < 2) return []
      const payload = await api.request('/v1/search/users', { auth: true, query: { q: query.trim(), suggest: 1 }, signal })
      if (!Array.isArray(payload?.data) || payload.data.length > 5) throw invalid()
      const people = payload.data.map(item => readPerson(item, viewerId))
      if (new Set(people.map(person => person.user_id)).size !== people.length) throw invalid()
      return people
    },
    async list(type, query, { page = 1, limit = 12, signal } = {}) {
      if (!['users', 'posts'].includes(type) || !validSearchQuery(query) || !Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 50) throw new ApiError('Nhập từ khóa từ 1 đến 200 ký tự.', { status: 400 })
      const payload = await api.request(`/v1/search/${type}`, { auth: true, query: { q: query.trim(), page, limit }, signal }), meta = payload?.meta
      if (!Array.isArray(payload?.data) || meta?.current_page !== page || meta?.per_page !== limit || typeof meta?.has_next !== 'boolean' || !Number.isSafeInteger(meta.total_items) || meta.total_items < 0 || meta.has_next !== (page < Math.ceil(meta.total_items / limit))) throw invalid()
      const items = payload.data.map(item => {
        if (type === 'posts') { if (!validProfileId(item?.post_id) || !validProfileId(item.user_id)) throw invalid(); return item }
        return readPerson(item, viewerId)
      })
      return { items, hasNext: meta.has_next }
    },
  }
}

export function createSearchPostsService(api, viewerId, query) {
  const search = createSearchService(api, viewerId)
  return { ...createPostService(api), async getFeed({ cursor = null, limit = 10, signal } = {}) {
    const page = cursor ?? 1, result = await search.list('posts', query, { page, limit, signal })
    return { posts: result.items, hasNext: result.hasNext, cursor: result.hasNext ? page + 1 : null }
  } }
}
