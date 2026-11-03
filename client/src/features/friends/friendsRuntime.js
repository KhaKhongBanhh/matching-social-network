import { authSession } from '../../services/api.js'
import { createFriendsMemory } from './friendsMemory.js'

export const friendsMemory = createFriendsMemory()
const unsubscribe = authSession.subscribe(() => friendsMemory.observeSession(authSession.getSnapshot()))
if (import.meta.hot) import.meta.hot.dispose(unsubscribe)
