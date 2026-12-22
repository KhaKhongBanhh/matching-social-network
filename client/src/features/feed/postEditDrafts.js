import { uncertainWrite } from './feedStore.js'

const blank = () => ({ content: '', visibility: 'PUBLIC', existingMedia: [], removedIds: [], files: [], music: null, needsCheck: false })
const fromPost = post => ({ ...blank(), content: post.content || '', visibility: post.visibility,
  existingMedia: [...(post.media || [])], music: post.music || null })

// The RAM draft outlives a feed unmount (navigation/temporary session check).
// Mark before sending so an aborted view cannot accidentally replay uploads.
export async function savePostEdit(draft, write) {
  draft.set({ needsCheck: true })
  try { return await write(draft.getSnapshot()) }
  catch (error) {
    if (error.name !== 'AbortError' && !uncertainWrite(error)) draft.set({ needsCheck: false })
    throw error
  }
}

/** Edit drafts are separate from the new-post composer; RAM only, by user/post. */
export function createPostEditDrafts() {
  const users = new Map()
  const discard = (userId, postId) => {
    const posts = users.get(userId)
    posts?.get(postId)?.clear()
    posts?.delete(postId)
    if (posts?.size === 0) users.delete(userId)
  }
  return {
    forPost(userId, post) {
      if (!users.has(userId)) users.set(userId, new Map())
      const posts = users.get(userId)
      if (!posts.has(post.post_id)) {
        let state = fromPost(post)
        const listeners = new Set()
        const set = changes => { state = { ...state, ...changes }; listeners.forEach(fn => fn()) }
        posts.set(post.post_id, { getSnapshot: () => state,
          subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn) }, set,
          reset: post => set(fromPost(post)), clear: () => set(blank()) })
      }
      return posts.get(post.post_id)
    },
    discard,
    reloadIfPresent: (userId, post) => users.get(userId)?.get(post.post_id)?.reset(post),
    observeSession({ status }) {
      if (['guest', 'signing-out', 'authenticating'].includes(status)) {
        users.forEach(posts => posts.forEach(draft => draft.clear()))
        users.clear()
      }
    },
  }
}
