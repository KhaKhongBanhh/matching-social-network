import { ApiError } from '../../services/apiClient.js'

export const FRIEND_TABS = { friends: 'Bạn bè', suggestions: 'Gợi ý', received: 'Lời mời đã nhận', sent: 'Lời mời đã gửi', search: 'Tìm người', blocked: 'Đã chặn' }
export const ACTION_STATUS = {
  send: ['NONE'], accept: ['REQUEST_RECEIVED'], reject: ['REQUEST_RECEIVED'], cancel: ['REQUEST_SENT'], unfriend: ['FRIENDS'],
  block: ['NONE', 'FRIENDS', 'REQUEST_SENT', 'REQUEST_RECEIVED'], unblock: ['BLOCKED'],
}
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

function validateFriendPage(page, limit) {
  if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 50) {
    throw new ApiError('Trang không hợp lệ.', { status: 400 })
  }
}

function readFriendPage(payload, page, limit) {
  const meta = payload?.meta
  if (!Array.isArray(payload?.data) || !meta || meta.current_page !== page || meta.per_page !== limit
    || !Number.isSafeInteger(meta.total_items) || meta.total_items < 0 || !Number.isSafeInteger(meta.total_pages) || meta.total_pages < 0
    || meta.total_pages !== Math.ceil(meta.total_items / limit) || meta.has_next !== (page < meta.total_pages)) throw invalid()
  return { rows: payload.data, meta }
}

export function createFriendsService(api, viewerId) {
  const request = (path, options) => api.request(`/v1/${path}`, { auth: true, ...options })
  return {
    async list(tab, { query = '', sort = 'recent', page = 1, limit = 12, signal } = {}) {
      validateFriendFilters(tab, query, sort)
      validateFriendPage(page, limit)
      if (tab === 'search' && !query.trim()) throw new ApiError('Nhập tên hoặc tên tài khoản để tìm người.', { status: 400 })
      const path = tab === 'search' ? 'search/users' : tab === 'friends' ? 'friends' : tab === 'suggestions' ? 'friends/suggestions' : tab === 'blocked' ? 'friends/blocked' : `friends/requests/${tab}`
      const payload = await request(path, { signal, query: { page, limit,
        ...(tab === 'search' ? { q: query.trim() } : tab === 'friends' ? { search: query.trim(), sort } : {}) } })
      const { rows, meta } = readFriendPage(payload, page, limit)
      const items = rows.map(row => {
        const user = tab === 'friends' ? row.friend : tab === 'suggestions' ? row.user : tab === 'received' ? row.sender : tab === 'sent' ? row.receiver : tab === 'blocked' ? row.blocked_user : row
        if (!userValid(user) || user.user_id === viewerId) throw invalid()
        let relationship
        if (tab === 'suggestions') {
          if (!Number.isSafeInteger(row.mutual_friend_count) || row.mutual_friend_count < 0) throw invalid()
          return { user, relationship: { status: 'NONE' }, mutualFriendCount: row.mutual_friend_count }
        } else if (tab === 'friends') {
          if (!validId(row.friendship_id)) throw invalid()
          relationship = { status: 'FRIENDS', friendship_id: row.friendship_id }
        } else if (tab === 'received' || tab === 'sent') {
          if (!validId(row.request_id)) throw invalid()
          relationship = { status: tab === 'received' ? 'REQUEST_RECEIVED' : 'REQUEST_SENT', request_id: row.request_id }
        } else if (tab === 'blocked') {
          if (!validId(row.block_id)) throw invalid()
          relationship = { status: 'BLOCKED', block_id: row.block_id }
        } else {
          const status = { ACCEPTED: 'FRIENDS', PENDING_SENT: 'REQUEST_SENT', PENDING_RECEIVED: 'REQUEST_RECEIVED' }
          if (row.friendship_status !== null && !Object.hasOwn(status, row.friendship_status)) throw invalid()
          relationship = { status: status[row.friendship_status] || 'NONE' }
        }
        return { user, relationship, message: typeof row.message === 'string' ? row.message : null }
      })
      return { items, meta }
    },
    async dismissSuggestion(targetId, { signal } = {}) {
      if (!validId(targetId) || targetId === viewerId) throw new ApiError('Gợi ý không hợp lệ.', { status: 400 })
      const payload = await request(`friends/suggestions/${encodeURIComponent(targetId)}/dismiss`, { method: 'PUT', signal })
      if (payload?.data?.target_id !== targetId) throw invalid()
    },
    async listProfileFriends(userId, { query = '', page = 1, limit = 12, signal } = {}) {
      validateFriendFilters('friends', query, 'name')
      validateFriendPage(page, limit)
      if (!validId(userId)) throw new ApiError('Hồ sơ không hợp lệ.', { status: 400 })
      const path = userId === viewerId ? 'friends' : `friends/users/${encodeURIComponent(userId)}`
      const payload = await request(path, { signal, query: { page, limit, search: query.trim(), sort: 'name' } })
      const { rows, meta } = readFriendPage(payload, page, limit)
      const users = rows.map(row => row?.friend)
      if (!users.every(userValid)) throw invalid()
      return { users, meta }
    },
    async status(targetId, { signal, action } = {}) {
      // Own blocks remain manageable when the other account is inactive.
      if (action === 'block' || action === 'unblock') {
        const payload = await request('friends/blocked', { signal, query: { user_id: targetId, page: 1, limit: 1 } })
        const { rows, meta } = readFriendPage(payload, 1, 1)
        if (meta.total_items > 1) throw invalid()
        if (rows.length) {
          if (meta.total_items !== 1 || rows[0]?.blocked_user?.user_id !== targetId || !validId(rows[0].block_id)) throw invalid()
          return { status: 'BLOCKED', block_id: rows[0].block_id }
        }
        if (meta.total_items !== 0) throw invalid()
      }
      const data = (await request(`friends/status/${encodeURIComponent(targetId)}`, { signal }))?.data
      return parseRelationship(data)
    },
    async mutate(action, targetId, relationship, { signal } = {}) {
      if (!validId(targetId) || targetId === viewerId || !Object.hasOwn(ACTION_STATUS, action) || !ACTION_STATUS[action].includes(relationship?.status)) {
        throw new ApiError('Quan hệ đã thay đổi. Hãy kiểm tra lại trước khi thao tác.', { status: 409, code: 'STATUS_CHANGED' })
      }
      let path, method, body
      if (action === 'block') { path = 'friends/block'; method = 'POST'; body = { blocked_id: targetId } }
      else if (action === 'unblock') {
        if (!validId(relationship.block_id)) throw invalid()
        path = `friends/block/${encodeURIComponent(targetId)}`; method = 'DELETE'; body = { block_id: relationship.block_id }
      }
      else if (action === 'send') { path = 'friends/requests'; method = 'POST'; body = { receiver_id: targetId } }
      else if (action === 'unfriend') {
        if (!validId(relationship.friendship_id)) throw invalid()
        path = `friends/${encodeURIComponent(relationship.friendship_id)}`; method = 'DELETE'
      } else {
        if (!validId(relationship.request_id)) throw invalid()
        path = `friends/requests/${encodeURIComponent(relationship.request_id)}/${action}`; method = 'PUT'
      }
      const data = (await request(path, { method, body, signal }))?.data
      if (action === 'block') {
        if (!validId(data?.block_id) || data.blocker_id !== viewerId || data.blocked_id !== targetId) throw invalid()
        return { status: 'BLOCKED', block_id: data.block_id }
      }
      if (action === 'unblock') {
        if (data?.blocked_id !== targetId) throw invalid()
        try {
          return parseRelationship((await request(`friends/status/${encodeURIComponent(targetId)}`, { signal }))?.data)
        } catch (error) {
          if (error.status === 404) return { status: 'UNAVAILABLE' }
          throw error
        }
      }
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
