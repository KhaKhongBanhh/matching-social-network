import { ApiError } from '../../services/apiClient.js'

export const FRIEND_TABS = { friends: 'Bạn bè', received: 'Lời mời đã nhận', sent: 'Lời mời đã gửi', search: 'Tìm người' }
export const ACTION_STATUS = { send: 'NONE', accept: 'REQUEST_RECEIVED', reject: 'REQUEST_RECEIVED', cancel: 'REQUEST_SENT', unfriend: 'FRIENDS' }
const validId = value => typeof value === 'string' && value.length > 0 && value.length <= 50
const invalid = () => new ApiError('Chưa xác nhận được dữ liệu bạn bè từ máy chủ.', { code: 'INVALID_RESPONSE' })
const userValid = user => validId(user?.user_id) && typeof user.full_name === 'string'
const pending = status => ['REQUEST_SENT', 'REQUEST_RECEIVED'].includes(status)

export function parseRelationship(data) {
  if (!['NONE', 'FRIENDS', 'REQUEST_SENT', 'REQUEST_RECEIVED', 'SELF', 'BLOCKED'].includes(data?.status)) throw invalid()
  const { status } = data
  const key = pending(status) ? 'request_id' : status === 'FRIENDS' ? 'friendship_id' : status === 'BLOCKED' ? 'block_id' : null
  if (key && !validId(data[key])) throw invalid()
  return key ? { status, [key]: data[key] } : { status }
}

export function validateFriendFilters(tab, query, sort) {
  if (!Object.hasOwn(FRIEND_TABS, tab) || typeof query !== 'string' || Array.from(query.trim()).length > (tab === 'search' ? 200 : 100)
    || !['recent', 'name'].includes(sort)) throw new ApiError('Từ khóa hoặc cách sắp xếp không hợp lệ.', { status: 400 })
}

export function createFriendsService(api, viewerId) {
  const request = (path, options) => api.request(`/v1/${path}`, { auth: true, ...options })
  return {
    async list(tab, { query = '', sort = 'recent', page = 1, limit = 12, signal } = {}) {
      validateFriendFilters(tab, query, sort)
      if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 50) throw new ApiError('Trang không hợp lệ.', { status: 400 })
      if (tab === 'search' && !query.trim()) throw new ApiError('Nhập tên hoặc tên tài khoản để tìm người.', { status: 400 })
      const path = tab === 'search' ? 'search/users' : tab === 'friends' ? 'friends' : `friends/requests/${tab}`
      const payload = await request(path, { signal, query: { page, limit,
        ...(tab === 'search' ? { q: query.trim() } : tab === 'friends' ? { search: query.trim(), sort } : {}) } })
      const meta = payload?.meta
      if (!Array.isArray(payload?.data) || !meta || meta.current_page !== page || meta.per_page !== limit
        || !Number.isSafeInteger(meta.total_items) || meta.total_items < 0 || !Number.isSafeInteger(meta.total_pages) || meta.total_pages < 0
        || meta.total_pages !== Math.ceil(meta.total_items / limit) || meta.has_next !== (page < meta.total_pages)) throw invalid()
      const items = payload.data.map(row => {
        const user = tab === 'friends' ? row.friend : tab === 'received' ? row.sender : tab === 'sent' ? row.receiver : row
        if (!userValid(user) || user.user_id === viewerId) throw invalid()
        let relationship
        if (tab === 'friends') {
          if (!validId(row.friendship_id)) throw invalid()
          relationship = { status: 'FRIENDS', friendship_id: row.friendship_id }
        } else if (tab === 'received' || tab === 'sent') {
          if (!validId(row.request_id)) throw invalid()
          relationship = { status: tab === 'received' ? 'REQUEST_RECEIVED' : 'REQUEST_SENT', request_id: row.request_id }
        } else {
          const status = { ACCEPTED: 'FRIENDS', PENDING_SENT: 'REQUEST_SENT', PENDING_RECEIVED: 'REQUEST_RECEIVED' }
          if (row.friendship_status !== null && !Object.hasOwn(status, row.friendship_status)) throw invalid()
          relationship = { status: status[row.friendship_status] || 'NONE' }
        }
        return { user, relationship, message: typeof row.message === 'string' ? row.message : null }
      })
      return { items, meta }
    },
    async status(targetId, { signal } = {}) {
      const data = (await request(`friends/status/${encodeURIComponent(targetId)}`, { signal }))?.data
      return parseRelationship(data)
    },
    async mutate(action, targetId, relationship, { signal } = {}) {
      if (!validId(targetId) || targetId === viewerId || !Object.hasOwn(ACTION_STATUS, action) || relationship?.status !== ACTION_STATUS[action]) {
        throw new ApiError('Quan hệ đã thay đổi. Hãy kiểm tra lại trước khi thao tác.', { status: 409, code: 'STATUS_CHANGED' })
      }
      let path, method, body
      if (action === 'send') { path = 'friends/requests'; method = 'POST'; body = { receiver_id: targetId } }
      else if (action === 'unfriend') {
        if (!validId(relationship.friendship_id)) throw invalid()
        path = `friends/${encodeURIComponent(relationship.friendship_id)}`; method = 'DELETE'
      } else {
        if (!validId(relationship.request_id)) throw invalid()
        path = `friends/requests/${encodeURIComponent(relationship.request_id)}/${action}`; method = 'PUT'
      }
      const data = (await request(path, { method, body, signal }))?.data
      if (action === 'accept') {
        if (!validId(data?.friendship_id) || new Set([data.user_id_1, data.user_id_2]).size !== 2
          || ![data.user_id_1, data.user_id_2].includes(viewerId) || ![data.user_id_1, data.user_id_2].includes(targetId)) throw invalid()
        return { status: 'FRIENDS', friendship_id: data.friendship_id }
      }
      if (action === 'unfriend') {
        if (data?.friendship_id !== relationship.friendship_id || data.friend_id !== targetId) throw invalid()
        return { status: 'NONE' }
      }
      const expected = { send: 'PENDING', cancel: 'CANCELLED', reject: 'REJECTED' }
      const sender = action === 'reject' ? targetId : viewerId, receiver = action === 'reject' ? viewerId : targetId
      if (!validId(data?.request_id) || data.status !== expected[action] || data.sender_id !== sender || data.receiver_id !== receiver
        || (action !== 'send' && data.request_id !== relationship.request_id)) throw invalid()
      return action === 'send' ? { status: 'REQUEST_SENT', request_id: data.request_id } : { status: 'NONE' }
    },
  }
}
