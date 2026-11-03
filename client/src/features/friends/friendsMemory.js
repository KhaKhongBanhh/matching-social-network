// Only unresolved writes outlive a route. No list or private account cache is persisted.
export function createFriendsMemory() {
  const users = new Map()
  return {
    forUser(userId) {
      if (!users.has(userId)) {
        let state = {}
        const listeners = new Set(), publish = next => { state = next; listeners.forEach(fn => fn()) }
        users.set(userId, { getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
          mark: ({ user_id, full_name }, action) => publish({ ...state, [user_id]: { user: { user_id, full_name }, action } }),
          resolve: id => { const next = { ...state }; delete next[id]; publish(next) },
          clear: () => publish({}),
        })
      }
      return users.get(userId)
    },
    observeSession({ status }) {
      if (['guest', 'signing-out', 'authenticating'].includes(status)) { users.forEach(memory => memory.clear()); users.clear() }
    },
  }
}
