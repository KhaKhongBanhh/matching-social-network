import { authSession, api } from '../../services/api.js'
import { createDraftRegistry } from './draftStore.js'
import { createPostService } from './postService.js'

export const postService = createPostService(api)
export const feedDrafts = createDraftRegistry()
const unsubscribe = authSession.subscribe(() => feedDrafts.observeSession(authSession.getSnapshot()))
if (import.meta.hot) import.meta.hot.dispose(unsubscribe)
