import { ApiError } from '../../services/apiClient.js'
import { validProfileId } from '../../services/userProfilePath.js'
import { REACTIONS, isReactionType } from '../feed/reactions.js'

const invalid = () => new ApiError('Chưa đọc được danh sách cảm xúc. Vui lòng thử lại.', { code: 'INVALID_RESPONSE' })

export function reactionCounts(value) {
  if (!Number.isSafeInteger(value?.total) || value.total < 0) throw invalid()
  const result = { total: value.total }
  for (const { type } of REACTIONS) {
    const count = value[type] ?? 0
    if (!Number.isSafeInteger(count) || count < 0 || value[type] === null) throw invalid()
    result[type] = count
  }
  if (REACTIONS.reduce((sum, { type }) => sum + result[type], 0) !== result.total) throw invalid()
  return result
}

export function createReactionPeopleService({ request }, { comment = false } = {}) {
  return {
    async getReactions(id, { type = null, page = 1, limit = 20, signal } = {}) {
      if (!validProfileId(id) || !(type === null || (!comment && isReactionType(type)))
        || !Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
        throw new ApiError('Bộ lọc cảm xúc không hợp lệ.', { status: 400, code: 'INVALID_FILTER' })
      }
      const path = comment ? `/v1/comments/${encodeURIComponent(id)}/likes` : `/v1/posts/${encodeURIComponent(id)}/reactions`
      const payload = await request(path, {
        auth: true, query: { type, page, limit }, signal,
      })
      const counts = reactionCounts(payload?.data?.reactions_count)
      const rows = payload?.data?.reactions, meta = payload?.meta
      if (!Array.isArray(rows) || rows.length > limit || rows.some(row => !validProfileId(row?.reaction_id)
        || !isReactionType(row.type) || (comment && row.type !== 'LIKE') || (type !== null && row.type !== type)
        || !validProfileId(row.user?.user_id) || typeof row.user.full_name !== 'string'
        || !(row.user.avatar_url === null || row.user.avatar_url === undefined || typeof row.user.avatar_url === 'string'))
        || meta?.current_page !== page || meta.per_page !== limit
        || !Number.isSafeInteger(meta.total_items) || meta.total_items < 0
        || meta.total_pages !== Math.ceil(meta.total_items / limit)
        || meta.has_next !== (page < meta.total_pages) || (meta.has_next && rows.length === 0)) throw invalid()
      return { reactions: rows.map(row => ({ reaction_id: row.reaction_id, type: row.type,
        user: { user_id: row.user.user_id, full_name: row.user.full_name, avatar_url: row.user.avatar_url ?? null } })),
      counts, page, hasNext: meta.has_next, total: meta.total_items }
    },
  }
}
