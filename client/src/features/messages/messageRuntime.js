import { authSession } from '../../services/api.js'
import { createMessageDrafts } from './messageDrafts.js'

export const messageDrafts = createMessageDrafts()
const unsubscribe = authSession.subscribe(() => messageDrafts.observeSession(authSession.getSnapshot()))
if (import.meta.hot) import.meta.hot.dispose(unsubscribe)
