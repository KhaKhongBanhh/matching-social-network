import { authSession } from '../../services/api.js'
import { createManagementDraft } from './groupManagement.js'
const drafts = new Map()
export function managementDraftFor(userId, id) {
  const key = JSON.stringify([userId, id])
  if (!drafts.has(key)) drafts.set(key, createManagementDraft())
  return drafts.get(key)
}
const unsubscribe = authSession.subscribe(() => {
  if (['guest', 'signing-out', 'authenticating'].includes(authSession.getSnapshot().status)) {
    drafts.forEach(draft => draft.clear()); drafts.clear()
  }
})
if (import.meta.hot) import.meta.hot.dispose(unsubscribe)
