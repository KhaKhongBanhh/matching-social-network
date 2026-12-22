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
  const version = message.edit_version ?? 0
  if (!Number.isSafeInteger(version) || version < 0 || (version > 0 && (message.type !== 'TEXT' ||
    (!message.is_deleted && (!Number.isFinite(Date.parse(message.edited_at)) || typeof message.content !== 'string'))))) throw invalid()
  return message
}

export function createMessageService(api) {
  const get = (path, options) => api.request(`/v1/conversations${path}`, { auth: true, ...options })
  function ownMessage(data, id, userId, pending) {
    validateMessage(data)
    if (data.conversation_id !== id || data.sender_id !== userId || data.client_message_id !== pending.key) throw invalid()
    if (pending.files?.length ? !['IMAGE', 'FILE', 'VIDEO'].includes(data.type) : data.type !== 'TEXT') throw invalid()
    if (data.is_deleted === true) {
      if (data.content !== null || data.attachments.length) throw invalid()
      return data // A send acknowledged after recall is committed, not retryable.
    }
    if (((data.edit_version ?? 0) === 0 && (data.content || '') !== pending.content) ||
      (pending.files?.length ? !['IMAGE', 'FILE', 'VIDEO'].includes(data.type) || data.attachments.length !== pending.files.length : data.type !== 'TEXT')) throw invalid()
    return data
  }
  return {
    async search(id, q, cursor, signal) {
      const { data, meta } = await get('/' + encodeURIComponent(id) + '/messages/search', {
        method: 'POST', body: { q, cursor }, signal,
      })
      if (!Array.isArray(data) || data.length > 20) throw invalid()
      const ids = new Set()
      for (const row of data) {
        if (!validProfileId(row?.message_id) || row.message_id === cursor || ids.has(row.message_id) ||
          !validProfileId(row.sender_id) || !Number.isFinite(Date.parse(row.created_at)) ||
          !(row.sender_name === null || typeof row.sender_name === 'string') ||
          !['before', 'match', 'after'].every(key => typeof row.snippet?.[key] === 'string') || !row.snippet.match) throw invalid()
        ids.add(row.message_id)
      }
      const next = meta?.next_cursor
      if (next !== null && (!validProfileId(next) || next !== data.at(-1)?.message_id)) throw invalid()
      return { items: data, next }
    },
    async context(id, messageId, signal) {
      if (!validProfileId(messageId)) throw invalid()
      const { data } = await get('/' + encodeURIComponent(id) + '/messages/' + encodeURIComponent(messageId) + '/context', { signal })
      if (data?.target_id !== messageId || !Array.isArray(data.items) || data.items.length > 21) throw invalid()
      const items = data.items.map(validateMessage)
      if (new Set(items.map(row => row.message_id)).size !== items.length ||
        !items.some(row => row.message_id === messageId && !row.is_deleted && row.type !== 'SYSTEM')) throw invalid()
      return items
    },
    async edit(id, messageId, payload, signal) {
      const { data } = await get(`/${encodeURIComponent(id)}/messages/${encodeURIComponent(messageId)}`, { method: 'PATCH', body: payload, signal })
      validateMessage(data)
      if (data.conversation_id !== id || data.message_id !== messageId || data.type !== 'TEXT' || data.is_deleted ||
        data.content !== payload.content || ![payload.expected_version, payload.expected_version + 1].includes(data.edit_version)) throw invalid()
      return data
    },
    async states(id, ids, signal, versions) {
      const { data } = await get(`/${encodeURIComponent(id)}/messages/state`, { query: { message_ids: JSON.stringify(ids),
        ...(versions ? { versions: JSON.stringify(versions) } : {}) }, signal })
      if (!Array.isArray(data) || (!versions && data.length !== ids.length) || new Set(data.map(row => row?.message_id)).size !== data.length) throw invalid()
      return data.map(row => {
        validateMessage(row)
        const index = ids.indexOf(row.message_id)
        if (index < 0 || (versions && !row.is_deleted && (row.edit_version ?? 0) <= versions[index])) throw invalid()
        return row
      })
    },
    async recall(id, messageId, signal) {
      const { data } = await get(`/${encodeURIComponent(id)}/messages/${encodeURIComponent(messageId)}/recall`, { method: 'POST', signal })
      if (data?.conversation_id !== id || data.message_id !== messageId || data.is_deleted !== true) throw invalid()
      return data
    },
    async recalled(id, ids, signal) {
      const { data } = await get(`/${encodeURIComponent(id)}/messages/recalled`, { query: { message_ids: JSON.stringify(ids) }, signal })
      if (!Array.isArray(data) || new Set(data).size !== data.length || data.some(value => !ids.includes(value))) throw invalid()
      return data
    },
    async renameGroup(id, payload, signal) {
      const { data } = await get(`/${encodeURIComponent(id)}/group`, { method: 'PATCH', body: payload, signal })
      if (data?.conversation_id !== id || data.type !== 'GROUP' || data.name !== payload.name.trim().normalize('NFC')) throw invalid()
      return data
    },
    async leave(id, payload, signal) {
      const { data } = await get(`/${encodeURIComponent(id)}/leave`, { method: 'POST', body: payload, signal })
      if (data?.conversation_id !== id || data.left !== true) throw invalid()
      return data
    },
    async readStatus(id, ids, signal) {
      const { data } = await get(`/${encodeURIComponent(id)}/read-status`, { query: { message_ids: JSON.stringify(ids) }, signal })
      if (!Array.isArray(data) || data.length !== ids.length || new Set(data.map(row => row.message_id)).size !== ids.length) throw invalid()
      for (const row of data) {
        if (!ids.includes(row.message_id) || !Number.isSafeInteger(row.count) || row.count < 0 || !Array.isArray(row.readers) ||
          row.readers.length !== Math.min(row.count, 50) || new Set(row.readers.map(user => user.user_id)).size !== row.readers.length ||
          row.readers.some(user => !validProfileId(user.user_id) || typeof user.full_name !== 'string')) throw invalid()
      }
      return data
    },
    async attachment(id, attachmentId, signal) {
      if (!validProfileId(id) || !validProfileId(attachmentId)) throw invalid()
      return get(`/${encodeURIComponent(id)}/attachments/${encodeURIComponent(attachmentId)}`, { signal, responseType: 'blob' })
    },
    async newer(id, after, signal) {
      const result = await get(`/${encodeURIComponent(id)}/messages`, { query: { sync: '1', after, limit: 30 }, signal })
      if (!Array.isArray(result?.data) || typeof result.meta?.has_more !== 'boolean') throw invalid()
      const items = result.data.map(validateMessage), next = result.meta.next_after
      if ((items.length && next !== items.at(-1).message_id) || (result.meta.has_more && (!validProfileId(next) || next === after || !items.length))) throw invalid()
      if (!items.length && next !== (after || null)) throw invalid()
      return { items, after: next, more: result.meta.has_more }
    },
    async send(id, userId, pending, signal) {
      let body = { content: pending.content, client_message_id: pending.key }
      const media = Boolean(pending.files?.length)
      if (media) {
        body = new FormData()
        body.append('content', pending.content)
        body.append('client_message_id', pending.key)
        pending.files.forEach(file => body.append('files', file, file.name))
      }
      const { data } = await get(`/${encodeURIComponent(id)}/messages${media ? '/media' : ''}`, { method: 'POST', body, signal })
      return ownMessage(data, id, userId, pending)
    },
    async lookup(id, userId, pending, signal) {
      const { data } = await get(`/${encodeURIComponent(id)}/messages/by-client-id/${encodeURIComponent(pending.key)}`, { signal })
      return data === null ? null : ownMessage(data, id, userId, pending)
    },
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
    async unreadCount(signal) {
      const count = (await get('/unread-count', { signal }))?.data?.unread_count
      if (!Number.isSafeInteger(count) || count < 0) throw invalid()
      return count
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
