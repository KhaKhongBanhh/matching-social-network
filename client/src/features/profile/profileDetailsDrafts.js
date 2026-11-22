import { detailValues } from './profileDetailsValidation.js'

export function createProfileDetailsDrafts() {
  const users = new Map()
  return {
    forUser(userId, profile) {
      if (!users.has(userId)) {
        const reset = profile => ({ values: detailValues(profile), baseline: detailValues(profile), interestInput: '' })
        let state = { ...reset(profile), editing: false, needsCheck: false }
        const listeners = new Set()
        const set = changes => { state = { ...state, ...changes }; listeners.forEach(fn => fn()) }
        users.set(userId, {
          getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) }, set,
          edit: (field, value) => set({ values: { ...state.values, [field]: value } }),
          begin: profile => set({ ...(!state.editing && !state.needsCheck ? reset(profile) : {}), editing: true }),
          cancel: profile => set({ ...reset(profile), editing: false }),
          accept: (profile, editing = false) => set({ ...reset(profile), editing, needsCheck: false }),
          observeProfile: profile => { if (!state.editing && !state.needsCheck) set(reset(profile)) },
          clear: () => set({ ...reset(null), editing: false, needsCheck: false }),
        })
      }
      return users.get(userId)
    },
    observeSession({ status }) {
      if (['guest', 'signing-out', 'authenticating'].includes(status)) { users.forEach(draft => draft.clear()); users.clear() }
    },
  }
}
