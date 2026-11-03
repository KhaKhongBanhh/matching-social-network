const blank = () => ({ avatar: { file: null, needsCheck: false }, cover: { file: null, needsCheck: false } })
export function createProfileMediaDrafts() {
  const users = new Map()
  return {
    forUser(userId) {
      if (!users.has(userId)) {
        let state = blank()
        const listeners = new Set()
        const patch = (kind, changes) => { state = { ...state, [kind]: { ...state[kind], ...changes } }; listeners.forEach(fn => fn()) }
        users.set(userId, { getSnapshot: () => state,
          subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) }, patch,
          select: (kind, file) => patch(kind, { file }),
          cancel: kind => patch(kind, { file: null }), // An ambiguous write still requires GET.
          accept: kind => patch(kind, { file: null, needsCheck: false }),
          clear: () => { state = blank(); listeners.forEach(fn => fn()) },
        })
      }
      return users.get(userId)
    },
    observeSession({ status }) {
      if (['guest', 'signing-out', 'authenticating'].includes(status)) {
        users.forEach(draft => draft.clear()); users.clear()
      }
    },
  }
}
