import { authSession, api } from '../../services/api.js'
import { createDraftRegistry } from './draftStore.js'
import { createPostService } from './postService.js'
import { createCommentService } from '../comments/commentService.js'
import { createCommentDrafts } from '../comments/commentDrafts.js'
import { createPostEditDrafts } from './postEditDrafts.js'

export const postService = createPostService(api)
export const feedDrafts = createDraftRegistry()
export const postEditDrafts = createPostEditDrafts()
export const commentService = createCommentService(api, postService)
export const commentDrafts = createCommentDrafts()
const unsubscribe = authSession.subscribe(() => {
  const session = authSession.getSnapshot()
  feedDrafts.observeSession(session)
  postEditDrafts.observeSession(session)
  commentDrafts.observeSession(session)
})
if (import.meta.hot) import.meta.hot.dispose(unsubscribe)
