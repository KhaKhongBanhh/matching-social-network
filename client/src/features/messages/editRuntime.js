import { authSession } from '../../services/api.js'
import { createEditDraft } from './messageEdit.js'

const drafts = new Map()
export function editDraftFor(userId, id, messageId) {
  const key = JSON.stringify([userId, id, messageId])
  if (!drafts.has(key)) drafts.set(key, { userId, id, draft: createEditDraft() })
  return drafts.get(key).draft
}
export function clearEditsFor(userId, id) {
  for (const [key, entry] of drafts) if (entry.userId === userId && entry.id === id) { entry.draft.clear(); drafts.delete(key) }
}
const unsubscribe = authSession.subscribe(() => {
  if (['guest', 'signing-out', 'authenticating'].includes(authSession.getSnapshot().status)) {
    drafts.forEach(entry => entry.draft.clear()); drafts.clear()
  }
})
if (import.meta.hot) import.meta.hot.dispose(unsubscribe)
