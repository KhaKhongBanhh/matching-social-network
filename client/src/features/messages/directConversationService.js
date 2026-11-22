import { ApiError } from '../../services/apiClient.js'
import { validProfileId } from '../../services/userProfilePath.js'
import { messagePath } from './messageService.js'

export function canStartDirectMessage(viewerId, targetId, relationship) {
  return validProfileId(viewerId) && validProfileId(targetId) && viewerId !== targetId
    && ['NONE', 'FRIENDS', 'REQUEST_SENT', 'REQUEST_RECEIVED'].includes(relationship)
}

export function createDirectConversationService(api) {
  return {
    async open(viewerId, targetId, signal) {
      if (!validProfileId(viewerId) || !validProfileId(targetId) || viewerId === targetId) {
        throw new ApiError('Không thể mở hội thoại với tài khoản này.', { code: 'INVALID_TARGET' })
      }
      const result = await api.request('/v1/conversations', {
        auth: true, method: 'POST', body: { type: 'DIRECT', participant_id: targetId }, signal,
      })
      const data = result?.data
      const path = messagePath(data?.conversation_id)
      const ids = Array.isArray(data?.members) ? data.members.map(member => member?.user_id) : []
      if (!path || data.type !== 'DIRECT' || ids.length !== 2 || new Set(ids).size !== 2
        || !ids.includes(viewerId) || !ids.includes(targetId)) {
        throw new ApiError('Chưa xác nhận được hội thoại với người đã chọn.', { code: 'INVALID_RESPONSE' })
      }
      return path
    },
  }
}
