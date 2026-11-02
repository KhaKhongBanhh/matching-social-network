/** Drafts stay in memory during temporary session errors, never in browser storage.
 * Explicit logout, login to a new account, or expired session clears them all.
 */
export function createDraftRegistry() {
  const entries = new Map()
  function forUser(userId) {
    if (!entries.has(userId)) {
      let state = { content: '', visibility: 'PUBLIC', files: [] }
      const listeners = new Set()
      const set = changes => { state = { ...state, ...changes }; listeners.forEach(fn => fn()) }
      entries.set(userId, {
        getSnapshot: () => state,
        subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
        set, clear: () => set({ content: '', visibility: 'PUBLIC', files: [] }),
      })
    }
    return entries.get(userId)
  }
  return {
    forUser,
    observeSession: snapshot => {
      if (['guest', 'signing-out', 'authenticating'].includes(snapshot.status)) {
        entries.forEach(entry => entry.clear())
        entries.clear()
      }
    },
  }
}
