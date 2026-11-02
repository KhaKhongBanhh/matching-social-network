/** One in-memory composer per user/post, retained across collapse/navigation.
 * No private comment text goes into browser storage. Session end clears it.
 */
export function createCommentDrafts() {
  const users = new Map()
  return {
    forPost(userId, postId) {
      if (!users.has(userId)) users.set(userId, new Map())
      const posts = users.get(userId)
      if (!posts.has(postId)) {
        let state = { content: '', replyTo: null }
        const listeners = new Set()
        const set = changes => { state = { ...state, ...changes }; listeners.forEach(fn => fn()) }
        posts.set(postId, { getSnapshot: () => state,
          subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
          set, clear: () => set({ content: '', replyTo: null }) })
      }
      return posts.get(postId)
    },
    observeSession({ status }) {
      if (['guest', 'signing-out', 'authenticating'].includes(status)) {
        users.forEach(posts => posts.forEach(draft => draft.clear()))
        users.clear()
      }
    },
  }
}
