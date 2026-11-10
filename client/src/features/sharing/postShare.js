import { postPath } from '../../services/postPath.js'
import { validProfileId } from '../../services/userProfilePath.js'
import { createMessageDrafts } from '../messages/messageDrafts.js'
import { createMessageSender, textLength, validateText } from '../messages/messageSender.js'
import { createInboxReader } from '../messages/inboxReader.js'

export function postShareUrl(origin, postId) {
  const path = postPath(postId), base = new URL(origin)
  if (!path || !['http:', 'https:'].includes(base.protocol) || base.username || base.password) throw new Error('Liên kết bài viết không hợp lệ.')
  return new URL(path, base.origin).href
}
export function shareMessage(url, note = '') { return `${note.trim()}${note.trim() ? '\n\n' : ''}${url}` }
export function conversationIdentity(row, viewerId) {
  if (row.type === 'GROUP') return { name: row.name || 'Nhóm trò chuyện', url: row.avatar_url }
  const member = row.other_member || row.members?.find(user => user && user.user_id !== viewerId)
  return { name: member?.full_name || 'Hội thoại cá nhân', url: member?.avatar_url }
}
export const matchingConversations = (items, query, viewerId) => items.filter(row => conversationIdentity(row, viewerId).name
  .normalize('NFC').toLocaleLowerCase('vi').includes(query.trim().normalize('NFC').toLocaleLowerCase('vi')))

// Stores only a link, optional note and an immutable pending message; never a post preview.
export function createPostShareStore({ messages, posts, userId, postId, origin, makeKey }) {
  const url = postShareUrl(origin, postId)
  const draft = createMessageDrafts().forThread(userId, postId)
  draft.set({ note: '', selected: null, receipt: null, sourceStatus: 'idle', sourceError: null })
  const inbox = createInboxReader((page, signal) => messages.inbox(page ?? 1, signal), row => row.conversation_id)
  let active = true, sourceJob = null, sender = null
  const transport = { ...messages, send: async (...args) => {
    const signal = args[3]
    try { await posts.getPost(postId, { signal }) }
    catch (error) {
      if (active && !signal.aborted) draft.set({ sourceStatus: 'error', sourceError: error })
      throw error
    }
    if (signal.aborted) throw new DOMException('Đã đóng chia sẻ.', 'AbortError')
    return messages.send(...args)
  } }
  const locked = () => { const state = draft.getSnapshot(); return Boolean(state.pending || state.receipt || ['sending', 'checking'].includes(state.phase)) }
  async function readSource() {
    if (!active) return
    sourceJob?.abort()
    const job = new AbortController(); sourceJob = job
    draft.set({ sourceStatus: 'loading', sourceError: null })
    try {
      await posts.getPost(postId, { signal: job.signal })
      if (active && sourceJob === job && !job.signal.aborted) draft.set({ sourceStatus: 'ready' })
    } catch (error) {
      if (active && sourceJob === job && !job.signal.aborted) draft.set({ sourceStatus: 'error', sourceError: error })
    } finally { if (sourceJob === job) sourceJob = null }
  }
  async function run(check) {
    const state = draft.getSnapshot()
    if (!active || state.receipt || !state.selected || (!check && state.sourceStatus !== 'ready')) return null
    if (!state.pending && !check) {
      const content = shareMessage(url, state.note), error = validateText(content)
      if (error) { draft.set({ error }); return null }
      draft.set({ content })
    }
    sender ??= createMessageSender(transport, state.selected.id, userId, draft, makeKey)
    const message = await (check ? sender.check() : sender.send())
    if (active && message) draft.set({ receipt: { conversationId: state.selected.id, name: state.selected.name, messageId: message.message_id, recalled: message.is_deleted === true }, note: '' })
    return message
  }
  return {
    url, inbox, getSnapshot: draft.getSnapshot, subscribe: draft.subscribe,
    remaining: note => 5000 - textLength(shareMessage(url, note)),
    setNote(note) { if (!locked()) draft.set({ note, error: null }) },
    select(row) {
      if (locked() || !validProfileId(row?.conversation_id) || !['DIRECT', 'GROUP'].includes(row.type)) return
      sender?.dispose(); sender = null
      draft.set({ selected: { id: row.conversation_id, ...conversationIdentity(row, userId) }, error: null })
    },
    send: () => run(false), check: () => run(true), readSource,
    reset() {
      if (draft.getSnapshot().pending) return
      sender?.dispose(); sender = null
      draft.set({ selected: null, receipt: null, note: '', content: '', error: null, notice: null })
    },
    start() { active = true; sender?.activate(); void inbox.start(); void readSource() },
    dispose() { active = false; sourceJob?.abort(); sourceJob = null; inbox.dispose(); sender?.dispose() },
  }
}

export function createPostShareRegistry(options) {
  const stores = new Map()
  return {
    forPost(postId) {
      if (!stores.has(postId)) stores.set(postId, createPostShareStore({ ...options, postId }))
      return stores.get(postId)
    },
    dispose() { stores.forEach(store => store.dispose()) },
  }
}
