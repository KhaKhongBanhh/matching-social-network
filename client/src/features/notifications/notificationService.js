import { ApiError } from '../../services/apiClient.js'
import { validProfileId, userProfilePath } from '../../services/userProfilePath.js'
import { postPath } from '../../services/postPath.js'
import { messagePath } from '../messages/messageService.js'

const invalid = () => new ApiError('Chưa xác nhận được dữ liệu thông báo.', { code: 'INVALID_RESPONSE' })
const countValid = value => Number.isSafeInteger(value) && value >= 0

export function notificationDestination(item, viewerId) {
  if (item.type === 'FRIEND_REQUEST') return '/friends?tab=received'
  if (item.type === 'FRIEND_ACCEPT') return userProfilePath(item.sender_id, viewerId)
  if (item.type === 'DATING_MATCH') return '/dating?tab=matches'
  if (item.type === 'MESSAGE') return messagePath(item.data?.conversation_id)
  if (['POST_LIKE', 'POST_COMMENT', 'COMMENT_LIKE', 'POST_SHARE'].includes(item.type)) return postPath(item.data?.post_id)
  return null
}

export function createNotificationService(api, viewerId) {
  const request = (path, options = {}) => api.request(`/v1/notifications${path}`, { auth: true, ...options })
  function parse(item) {
    if (!validProfileId(item?.notification_id) || item.recipient_id !== viewerId || typeof item.is_read !== 'boolean'
      || typeof item.title !== 'string' || typeof item.type !== 'string' || (item.body != null && typeof item.body !== 'string')
      || typeof item.created_at !== 'string' || !Number.isFinite(Date.parse(item.created_at))) throw invalid()
    return { notification_id: item.notification_id, recipient_id: viewerId, sender_id: validProfileId(item.sender_id) ? item.sender_id : null,
      type: item.type, title: item.title, body: item.body || null, is_read: item.is_read, created_at: item.created_at,
      data: { post_id: validProfileId(item.data?.post_id) ? item.data.post_id : null,
        conversation_id: validProfileId(item.data?.conversation_id) ? item.data.conversation_id : null },
      sender: item.sender?.user_id === item.sender_id && typeof item.sender?.full_name === 'string'
        ? { user_id: item.sender.user_id, full_name: item.sender.full_name, avatar_url: typeof item.sender.avatar_url === 'string' ? item.sender.avatar_url : null } : null }
  }
  return {
    async list({ tab = 'all', page = 1, limit = 12, signal } = {}) {
      const payload = await request('', { query: { page, limit, unread_only: tab === 'unread' }, signal }), meta = payload?.meta
      if (!Array.isArray(payload?.data) || meta?.current_page !== page || typeof meta?.has_next !== 'boolean' || !countValid(meta?.unread_count)) throw invalid()
      return { items: payload.data.map(parse), hasNext: meta.has_next, unreadCount: meta.unread_count }
    },
    async count({ signal } = {}) {
      const value = (await request('/unread-count', { signal }))?.data?.unread_count
      if (!countValid(value)) throw invalid()
      return value
    },
    async mark(id, { signal } = {}) {
      if (id !== null && !validProfileId(id)) throw invalid()
      const payload = await request(id === null ? '/read-all' : `/${encodeURIComponent(id)}/read`, { method: 'PUT', signal })
      if (id === null) { if (!countValid(payload?.data?.updated_count)) throw invalid(); return }
      const item = parse(payload?.data)
      if (item.notification_id !== id || !item.is_read) throw invalid()
      return item
    },
  }
}
