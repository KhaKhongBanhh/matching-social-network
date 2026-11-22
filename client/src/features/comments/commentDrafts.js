/** One in-memory composer per user/post, retained across collapse/navigation.
 * No private comment text goes into browser storage. Session end clears it.
 */
export function createCommentDrafts() {
  const users = new Map()
  return {
    discardPost(userId, postId) {
      const posts = users.get(userId)
      posts?.get(postId)?.clear()
      posts?.delete(postId)
      if (posts?.size === 0) users.delete(userId)
    },
    forPost(userId, postId) {
      if (!users.has(userId)) users.set(userId, new Map())
      const posts = users.get(userId)
      if (!posts.has(postId)) {
        let state = { content: '', replyTo: null, edits: {} }
        const listeners = new Set()
        const set = changes => { state = { ...state, ...changes }; listeners.forEach(fn => fn()) }
        posts.set(postId, { getSnapshot: () => state,
          subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) },
          set, clear: () => set({ content: '', replyTo: null, edits: {} }),
          clearComposer: () => set({ content: '', replyTo: null }),
          startEdit: comment => {
            if (!Object.hasOwn(state.edits, comment.comment_id)) set({ edits: { ...state.edits, [comment.comment_id]: comment.content } })
          },
          edit: (id, content) => set({ edits: { ...state.edits, [id]: content } }),
          discardEdit: id => { const edits = { ...state.edits }; delete edits[id]; set({ edits }) },
        })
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
