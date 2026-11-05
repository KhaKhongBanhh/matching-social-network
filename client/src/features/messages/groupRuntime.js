import { authSession } from '../../services/api.js'
import { createGroupDraft } from './groupCreation.js'
const drafts = new Map()
export function groupDraftFor(userId) {
  if (!drafts.has(userId)) drafts.set(userId, createGroupDraft())
  return drafts.get(userId)
}
const unsubscribe = authSession.subscribe(() => {
  if (['guest', 'signing-out', 'authenticating'].includes(authSession.getSnapshot().status)) {
    drafts.forEach(draft => draft.clear()); drafts.clear()
  }
})
if (import.meta.hot) import.meta.hot.dispose(unsubscribe)
