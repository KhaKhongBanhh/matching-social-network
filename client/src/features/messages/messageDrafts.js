export function createMessageDrafts() {
  const users = new Map()
  return {
    forThread(userId, id) {
      if (!users.has(userId)) users.set(userId, new Map())
      const threads = users.get(userId)
      if (!threads.has(id)) {
        let state = { content: '', files: [], pending: null, phase: 'idle', error: null, notice: null }
        const listeners = new Set()
        const set = changes => { state = { ...state, ...changes }; listeners.forEach(fn => fn()) }
        threads.set(id, { getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) }, set,
          clear: () => set({ content: '', files: [], pending: null, phase: 'idle', error: null, notice: null }) })
      }
      return threads.get(id)
    },
    observeSession({ status }) {
      if (['guest', 'signing-out', 'authenticating'].includes(status)) {
        users.forEach(threads => threads.forEach(draft => draft.clear()))
        users.clear()
      }
    },
  }
}
