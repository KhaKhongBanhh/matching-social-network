import { authSession } from '../../services/api.js'
import { createRecallDraft } from './messageRecall.js'
const drafts = new Map()
export function recallDraftFor(userId, id, messageId) {
  const key = JSON.stringify([userId, id, messageId])
  if (!drafts.has(key)) drafts.set(key, createRecallDraft())
  return drafts.get(key)
}
const unsubscribe = authSession.subscribe(() => {
  if (['guest', 'signing-out', 'authenticating'].includes(authSession.getSnapshot().status)) {
    drafts.forEach(draft => draft.clear()); drafts.clear()
  }
})
if (import.meta.hot) import.meta.hot.dispose(unsubscribe)
