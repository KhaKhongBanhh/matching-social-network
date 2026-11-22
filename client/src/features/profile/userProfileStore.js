import { ApiError } from '../../services/apiClient.js'
import { createRelationshipStore, sameRelationship } from '../friends/relationshipStore.js'

export function visibleMember(profile, relation, pending) {
  if (!profile || ['BLOCKED', 'UNAVAILABLE'].includes(relation?.status)) return null
  if (!pending && sameRelationship(profile.relationship, relation)) return profile
  const { user_id, full_name, username, avatar_url } = profile
  return { user_id, full_name, username, avatar_url, relationship: relation, checkingAccess: true,
    visibility: { can_view_details: false, can_view_bio: false } }
}

export function createUserProfileStore(profileService, friendsService, memory, targetId) {
  const relationship = createRelationshipStore(friendsService, memory, ({ confirmed, observed, wrote }) => {
    const unresolved = Object.hasOwn(memory.getSnapshot(), targetId)
    if (confirmed || (!unresolved && (wrote || (observed && !sameRelationship(state.profile?.relationship, observed))))) void reload()
  })
  let state = { status: 'idle', profile: null, error: null, ...relationship.getSnapshot() }, active = true, read = null
  const listeners = new Set()
  const publish = changes => { if (active) { state = { ...state, ...changes }; listeners.forEach(fn => fn()) } }
  relationship.subscribe(() => publish(relationship.getSnapshot()))
  function reload() {
    if (!active || state.busy) return Promise.resolve()
    if (read) return read.promise
    const job = { controller: new AbortController() }; read = job
    publish({ status: 'loading', profile: null, error: null })
    job.promise = (async () => {
      try {
        const profile = await profileService.get(targetId, { signal: job.controller.signal })
        if (!active || read !== job || job.controller.signal.aborted) return
        relationship.setRelation(targetId, profile.relationship)
        publish({ status: 'ready', profile })
      } catch (error) {
        if (active && read === job && !job.controller.signal.aborted && error.name !== 'AbortError') {
          publish({ status: error.status === 404 ? 'unavailable' : 'error', profile: null, error })
        }
      } finally { if (read === job) read = null }
    })()
    return job.promise
  }
  function act(action, expected) {
    const profile = state.profile
    if (!active || !profile) return Promise.reject(new ApiError('Hãy tải hồ sơ trước khi thao tác.', { code: 'PROFILE_REQUIRED' }))
    const user = { user_id: targetId, full_name: profile.full_name }
    return action === 'check' ? relationship.check(user) : relationship.act(action, user, expected)
  }
  return {
    getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
    start: () => { active = true; relationship.start(); publish(relationship.getSnapshot()); return reload() }, reload, act,
    dispose: () => { active = false; read?.controller.abort(); read = null; relationship.dispose(); state = { ...state, status: 'idle', profile: null } },
  }
}
