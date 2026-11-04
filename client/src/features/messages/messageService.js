import { ApiError } from '../../services/apiClient.js'
import { validProfileId } from '../../services/userProfilePath.js'

const invalid = () => new ApiError('Chưa xác nhận được dữ liệu hội thoại.', { code: 'INVALID_RESPONSE' })
export const messagePath = id => validProfileId(id) ? `/messages/${encodeURIComponent(id)}` : null
export function isMessagePath(path) {
  const match = /^\/messages\/([^/]+)$/.exec(path)
  try { return Boolean(match && validProfileId(decodeURIComponent(match[1]))) } catch { return false }
}

function validateMessage(message) {
  if (!validProfileId(message?.message_id) || !validProfileId(message.sender_id) ||
    !Number.isFinite(Date.parse(message.created_at)) || !Array.isArray(message.attachments)) throw invalid()
  return message
}

export function createMessageService(api) {
  const get = (path, options) => api.request(`/v1/conversations${path}`, { auth: true, ...options })
  return {
    async inbox(page = 1, signal) {
      const result = await get('', { query: { page, limit: 15 }, signal })
      if (!Array.isArray(result?.data) || result.meta?.current_page !== page || typeof result.meta?.has_next !== 'boolean') throw invalid()
      for (const item of result.data) {
        if (!validProfileId(item?.conversation_id) || !['DIRECT', 'GROUP'].includes(item.type) ||
          !Number.isSafeInteger(item.unread_count) || item.unread_count < 0) throw invalid()
        if (item.last_message) validateMessage(item.last_message)
      }
      return { items: result.data, next: result.meta.has_next ? page + 1 : null }
    },
    async detail(id, signal) {
      const { data } = await get(`/${encodeURIComponent(id)}`, { signal })
      if (data?.conversation_id !== id || !Array.isArray(data.members)) throw invalid()
      return data
    },
    async history(id, cursor, signal) {
      const result = await get(`/${encodeURIComponent(id)}/messages`, { query: { cursor, limit: 30 }, signal })
      if (!Array.isArray(result.data) || typeof result.meta?.has_more !== 'boolean') throw invalid()
      const items = result.data.map(validateMessage), next = result.meta.next_cursor
      if (result.meta.has_more && (!validProfileId(next) || next === cursor || next !== items[0]?.message_id)) throw invalid()
      return { items, next: result.meta.has_more ? next : null }
    },
    async acknowledge(id, ids, signal) {
      const { data } = await get(`/${encodeURIComponent(id)}/read`, {
        method: 'POST', body: { message_ids: ids }, signal,
      })
      if (!Array.isArray(data?.message_ids) || data.message_ids.length !== ids.length ||
        new Set(data.message_ids).size !== ids.length || !data.message_ids.every(value => ids.includes(value))) throw invalid()
    },
  }
}
