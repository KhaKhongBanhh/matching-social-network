import { profileValues } from './profileValidation.js'

/** RAM only; an unfinished edit survives navigation and temporary session errors. */
export function createProfileDrafts() {
  const users = new Map()
  return {
    forUser(user) {
      if (!users.has(user.user_id)) {
        let state = { values: profileValues(user), baseline: profileValues(user), editing: false, needsCheck: false }
        const listeners = new Set()
        const set = changes => { state = { ...state, ...changes }; listeners.forEach(fn => fn()) }
        const reset = user => ({ values: profileValues(user), baseline: profileValues(user) })
        users.set(user.user_id, {
          getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) }, set,
          edit: (field, value) => set({ values: { ...state.values, [field]: value } }),
          begin: user => set({ ...(!state.editing && !state.needsCheck ? reset(user) : {}), editing: true }),
          cancel: user => set({ ...reset(user), editing: false }), // Keep needsCheck after ambiguous writes.
          accept: (user, editing = false) => set({ ...reset(user), needsCheck: false, editing }),
          observeUser: user => { if (!state.editing && !state.needsCheck) set(reset(user)) },
          clear: () => set({ ...reset(null), editing: false, needsCheck: false }),
        })
      }
      return users.get(user.user_id)
    },
    observeSession({ status }) {
      if (['guest', 'signing-out', 'authenticating'].includes(status)) {
        users.forEach(draft => draft.clear()); users.clear()
      }
    },
  }
}
