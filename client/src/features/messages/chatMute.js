import { useMemo, useSyncExternalStore } from 'react'
import { validProfileId } from '../../services/userProfilePath.js'

const change = 'gan:chat-mute'
const key = viewer => 'gan:muted-chats:' + viewer
function subscribe(listener) {
  window.addEventListener(change, listener)
  window.addEventListener('storage', listener)
  return () => {
    window.removeEventListener(change, listener)
    window.removeEventListener('storage', listener)
  }
}
function read(viewer) {
  try { return localStorage.getItem(key(viewer)) || '[]' } catch { return '[]' }
}
function parse(raw) {
  try { return new Set(JSON.parse(raw).filter(validProfileId)) } catch { return new Set() }
}
export function useMutedChats(viewer) {
  const raw = useSyncExternalStore(subscribe, () => read(viewer))
  return useMemo(() => parse(raw), [raw])
}
export function setMuted(viewer, id, mute) {
  const ids = parse(read(viewer))
  if (mute) ids.add(id)
  else ids.delete(id)
  localStorage.setItem(key(viewer), JSON.stringify([...ids]))
  window.dispatchEvent(new Event(change))
}

// The API total includes muted chats. Keep actual read receipts unchanged.
export async function visibleUnread(service, muted, signal) {
  const total = await service.unreadCount(signal)
  if (!total || !muted.size) return total
  const remaining = new Set(muted), seen = new Set()
  let page = 1, found = 0, hidden = 0
  while (page && remaining.size && found < total && !signal.aborted) {
    const { items, next } = await service.inbox(page, signal)
    const size = seen.size
    for (const row of items) {
      if (seen.has(row.conversation_id)) continue
      seen.add(row.conversation_id)
      found += row.unread_count
      if (remaining.delete(row.conversation_id)) hidden += row.unread_count
    }
    if (seen.size === size) break
    page = next
  }
  return Math.max(0, total - hidden)
}
